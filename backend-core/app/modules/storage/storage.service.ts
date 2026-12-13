import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { config } from "../../config/config";

export function signLocalStorageKey(key: string): string {
  return crypto
    .createHmac("sha256", config.HMAC_SECRET)
    .update(`local-storage:${key}`)
    .digest("hex");
}

export function verifyLocalStorageKey(key: string, sig: string): boolean {
  const expected = signLocalStorageKey(key);
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export interface UploadFileInput {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  collegeId: string;
  userId: string;
  folder?: string;
}

export interface UploadedFileResult {
  storageProvider: "local" | "gcs";
  key: string;
  uri: string;
  localPath?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

let cachedGcsClient: S3Client | null = null;

function getGcsS3Client(): S3Client {
  if (!cachedGcsClient) {
    cachedGcsClient = new S3Client({
      region: config.GCS_REGION,
      endpoint: config.GCS_ENDPOINT,
      credentials:
        config.GCS_ACCESS_KEY_ID && config.GCS_SECRET_ACCESS_KEY
          ? {
              accessKeyId: config.GCS_ACCESS_KEY_ID,
              secretAccessKey: config.GCS_SECRET_ACCESS_KEY,
            }
          : undefined,
    });
  }
  return cachedGcsClient;
}

function sanitizeFileName(name: string): string {
  const base = path.basename(name || "file");
  return base.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function sanitizeFolder(folder: string): string {
  return folder.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/^\/+|\/+$/g, "") || "general";
}

export async function uploadFileToStorage(
  input: UploadFileInput
): Promise<UploadedFileResult> {
  const safeName = sanitizeFileName(input.originalName);
  const folder = sanitizeFolder(input.folder || "general");
  const key = `${input.collegeId}/${folder}/${input.userId}/${crypto.randomUUID()}-${safeName}`;

  // Use local filesystem when APP_ENV=local (or when GCS_BUCKET is not configured)
  if (config.APP_ENV === "local" || !config.GCS_BUCKET) {
    const absPath = path.resolve(config.LOCAL_UPLOAD_DIR, key);
    await fs.mkdir(path.dirname(absPath), { recursive: true });
    await fs.writeFile(absPath, input.buffer);

    const sig = signLocalStorageKey(key);
    const uri = `http://127.0.0.1:${config.PORT}/storage/local/${sig}/${key}`;

    return {
      storageProvider: "local",
      key,
      uri,
      localPath: absPath,
      fileName: safeName,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.length,
    };
  }

  // Upload to GCP Cloud Storage (S3-compatible HMAC endpoint)
  const client = getGcsS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: config.GCS_BUCKET,
      Key: key,
      Body: input.buffer,
      ContentType: input.mimeType,
    })
  );

  return {
    storageProvider: "gcs",
    key,
    uri: `gs://${config.GCS_BUCKET}/${key}`,
    fileName: safeName,
    mimeType: input.mimeType,
    sizeBytes: input.buffer.length,
  };
}
