import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env';

const useS3 = Boolean(env.S3_ENDPOINT && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
const s3 = useS3
  ? new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID!,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
      },
    })
  : null;

const LOCAL_DIR = path.resolve(process.cwd(), 'uploads');

export const ALLOWED_RESUME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

/** Keys are namespaced by tenant: colleges/<collegeId>/resumes/<studentId>/<random>.<ext> */
export function makeKey(parts: string[], originalName: string) {
  const ext = path.extname(originalName).toLowerCase().replace(/[^.a-z0-9]/g, '');
  return [...parts, `${crypto.randomUUID()}${ext}`].join('/');
}

let bucketEnsured = false;
async function ensureBucket() {
  if (!s3 || bucketEnsured) return;
  try {
    await s3.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    bucketEnsured = true;
  } catch {
    try {
      await s3.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
      console.log(`[Storage] Bucket '${env.S3_BUCKET}' ensured.`);
      bucketEnsured = true;
    } catch {
      bucketEnsured = true;
    }
  }
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  if (s3) {
    try {
      await ensureBucket();
      await s3.send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: key,
          Body: body,
          ContentType: contentType,
        })
      );
      return;
    } catch (err) {
      console.warn('[Storage] S3 putObject failed, falling back to local filesystem:', err);
    }
  }
  const full = path.join(LOCAL_DIR, key);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, body);
}

export async function getObject(key: string): Promise<Buffer> {
  if (s3) {
    try {
      const out = await s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      return Buffer.from(await out.Body!.transformToByteArray());
    } catch (err) {
      console.warn('[Storage] S3 getObject failed, trying local disk:', err);
    }
  }
  return fs.readFile(path.join(LOCAL_DIR, key));
}

export async function deleteObject(key: string) {
  if (s3) {
    try {
      await s3.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
      return;
    } catch (err) {
      console.warn('[Storage] S3 deleteObject failed, trying local disk:', err);
    }
  }
  await fs.rm(path.join(LOCAL_DIR, key), { force: true });
}
