import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

export interface MediaStore {
  /** Uloží soubor pod klíčem (idempotentně), vrátí storage key. */
  put(localPath: string, key: string, contentType: string): Promise<string>;
}

export class FsMediaStore implements MediaStore {
  constructor(private root: string) {}
  async put(localPath: string, key: string) {
    const dest = join(this.root, key);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(localPath, dest);
    return key;
  }
}

export class S3MediaStore implements MediaStore {
  constructor(private bucket: string) {}
  async put(localPath: string, key: string, contentType: string) {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    const client = new S3Client({
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION ?? "us-east-1",
      forcePathStyle: true,
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? "", secretAccessKey: process.env.S3_SECRET_KEY ?? "" },
    });
    await client.send(new PutObjectCommand({ Bucket: this.bucket, Key: key, Body: readFileSync(localPath), ContentType: contentType }));
    return key;
  }
}

export function mediaStoreFromEnv(): MediaStore | null {
  if (process.env.MEDIA_DIR) return new FsMediaStore(process.env.MEDIA_DIR);
  if (process.env.S3_BUCKET) return new S3MediaStore(process.env.S3_BUCKET);
  return null;
}
