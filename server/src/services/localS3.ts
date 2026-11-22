import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

/**
 * Lightweight local S3-compatible server for development.
 * Emulates S3 endpoints (PutObject, GetObject, DeleteObject, HeadObject, CreateBucket)
 * and persists files under `uploads/<bucket>/<key>`.
 */
export function startLocalS3(port: number = 9000, storageDir?: string): Promise<http.Server | null> {
  const baseDir = storageDir || path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(baseDir, { recursive: true });

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);
    const segments = pathname.replace(/^\/+/, '').split('/').filter(Boolean);

    // Standard CORS for dev tools & clients
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, POST, DELETE, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Expose-Headers', 'ETag, Content-Length, Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }

    // Root request / ListAllMyBuckets
    if (segments.length === 0) {
      if (req.method === 'GET' || req.method === 'HEAD') {
        const xml = `<?xml version="1.0" encoding="UTF-8"?><ListAllMyBucketsResult><Buckets><Bucket><Name>careeros-files</Name><CreationDate>${new Date().toISOString()}</CreationDate></Bucket></Buckets></ListAllMyBucketsResult>`;
        res.writeHead(200, { 'Content-Type': 'application/xml', 'Content-Length': Buffer.byteLength(xml) });
        res.end(req.method === 'HEAD' ? undefined : xml);
        return;
      }
    }

    const bucket = segments[0];
    const key = segments.slice(1).join('/');
    const bucketPath = path.join(baseDir, bucket);

    // Bucket-level operations
    if (!key) {
      if (req.method === 'HEAD') {
        res.writeHead(200);
        res.end();
        return;
      }
      if (req.method === 'PUT') {
        fs.mkdirSync(bucketPath, { recursive: true });
        res.writeHead(200);
        res.end();
        return;
      }
      if (req.method === 'GET') {
        const xml = `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult><Name>${bucket}</Name><Prefix></Prefix><Marker></Marker><MaxKeys>1000</MaxKeys><IsTruncated>false</IsTruncated></ListBucketResult>`;
        res.writeHead(200, { 'Content-Type': 'application/xml' });
        res.end(xml);
        return;
      }
    }

    // Object operations: /:bucket/:key...
    const filePath = path.join(bucketPath, key);

    if (req.method === 'PUT') {
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(chunk));
      req.on('end', () => {
        try {
          const buffer = Buffer.concat(chunks);
          fs.mkdirSync(path.dirname(filePath), { recursive: true });
          fs.writeFileSync(filePath, buffer);
          const etag = `"${crypto.createHash('md5').update(buffer).digest('hex')}"`;
          res.writeHead(200, {
            'ETag': etag,
            'Content-Length': '0',
          });
          res.end();
        } catch (err: any) {
          res.writeHead(500);
          res.end(err.message);
        }
      });
      return;
    }

    if (req.method === 'GET') {
      if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'application/xml' });
        res.end(`<?xml version="1.0" encoding="UTF-8"?><Error><Code>NoSuchKey</Code><Message>The specified key does not exist.</Message></Error>`);
        return;
      }
      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': 'application/octet-stream',
        'Last-Modified': stat.mtime.toUTCString(),
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    if (req.method === 'HEAD') {
      if (!fs.existsSync(filePath)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': 'application/octet-stream',
        'Last-Modified': stat.mtime.toUTCString(),
      });
      res.end();
      return;
    }

    if (req.method === 'DELETE') {
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch { /* ignore */ }
      }
      res.writeHead(204);
      res.end();
      return;
    }

    res.writeHead(405);
    res.end();
  });

  return new Promise((resolve) => {
    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`[Local S3] Port ${port} is in use (e.g. MinIO running). Using active S3 service.`);
        resolve(null);
      } else {
        console.error('[Local S3] Server error:', err);
        resolve(null);
      }
    });

    server.listen(port, '127.0.0.1', () => {
      console.log(`[Local S3] Local S3 service listening on http://127.0.0.1:${port} (Storage: ${baseDir})`);
      resolve(server);
    });
  });
}
