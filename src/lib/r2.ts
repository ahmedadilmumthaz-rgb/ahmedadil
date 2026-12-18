// Server-only r2storage (S3/R2-compatible) client & helpers.
// Never import this module from client components or browser bundles.
import crypto from "crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

interface R2Config {
  endpoint: string;
  publicUrl: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

const ALLOWED_FOLDERS = new Set([
  "uploads",
  "characters",
  "gallery",
  "projects",
  "brand",
]);

function readR2Config(): R2Config | null {
  const endpoint = (process.env.R2_ENDPOINT || "").trim().replace(/\/+$/, "");
  const publicBase = (process.env.R2_PUBLIC_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const region = (process.env.R2_REGION || "us-east-1").trim() || "us-east-1";
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucket = (process.env.R2_BUCKET || "").trim();

  if (!endpoint || !publicBase || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  return {
    endpoint,
    publicUrl: publicBase,
    region,
    accessKeyId,
    secretAccessKey,
    bucket,
  };
}

let cachedClient: S3Client | null = null;
let cachedSignature = "";

export function isR2Configured(): boolean {
  return readR2Config() !== null;
}

export function getR2StorageStatus(): {
  storage: "r2" | "local";
  configured: boolean;
  bucket: string | null;
  publicHost: string | null;
} {
  const cfg = readR2Config();
  if (!cfg) {
    return {
      storage: "local",
      configured: false,
      bucket: null,
      publicHost: null,
    };
  }
  let publicHost: string | null = cfg.publicUrl;
  try {
    publicHost = new URL(cfg.publicUrl).host;
  } catch {
    // Keep raw value if non-standard
  }
  return {
    storage: "r2",
    configured: true,
    bucket: cfg.bucket,
    publicHost,
  };
}

function requireR2(): { client: S3Client; config: R2Config } {
  const config = readR2Config();
  if (!config) {
    throw new Error(
      "r2storage is not configured. Set R2_ENDPOINT, R2_PUBLIC_URL, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET."
    );
  }

  const sig = `${config.endpoint}|${config.region}|${config.accessKeyId}|${config.bucket}`;
  if (!cachedClient || cachedSignature !== sig) {
    cachedClient = new S3Client({
      region: config.region,
      endpoint: config.endpoint, // e.g. https://cdn.example.com/s3
      forcePathStyle: true, // REQUIRED for r2storage
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    cachedSignature = sig;
  }

  return { client: cachedClient, config };
}

export function buildUploadKey(folder: string | undefined, ext: string): string {
  const cleanFolder =
    folder && ALLOWED_FOLDERS.has(folder.toLowerCase())
      ? folder.toLowerCase()
      : "uploads";
  const prefix = cleanFolder === "uploads" ? "uploads" : `uploads/${cleanFolder}`;
  const cleanExt = ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  return `${prefix}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}${cleanExt}`;
}

export async function uploadObject(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string
): Promise<string> {
  const { client, config } = requireR2();
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  return key;
}

export async function deleteObject(key: string): Promise<void> {
  const { client, config } = requireR2();
  await client.send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    })
  );
}

export async function presignGet(
  key: string,
  expiresIn = 3600
): Promise<string> {
  const { client, config } = requireR2();
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: config.bucket, Key: key }),
    { expiresIn }
  );
}

export async function presignPut(
  key: string,
  contentType: string,
  expiresIn = 900
): Promise<string> {
  const { client, config } = requireR2();
  return getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn }
  );
}

/** Public object URL (requires the bucket to be marked Public in r2storage). */
export function publicUrl(key: string): string {
  const { config } = requireR2();
  return `${config.publicUrl}/s3/${config.bucket}/${key.replace(/^\/+/, "")}`;
}

/**
 * If the given URL points to an object inside the configured r2storage bucket,
 * returns its object key so it can be deleted cleanly when removed in the CMS.
 */
export function extractR2KeyFromUrl(url: string): string | null {
  const config = readR2Config();
  if (!config || !url) return null;
  const prefix = `${config.publicUrl}/s3/${config.bucket}/`;
  if (!url.startsWith(prefix)) return null;
  const key = url.slice(prefix.length).split("?")[0].trim();
  return key || null;
}

export function formatR2Error(err: unknown): string {
  const e = err as
    | { name?: string; Code?: string; message?: string; $metadata?: { httpStatusCode?: number } }
    | undefined;
  const code = e?.Code || e?.name || "";
  const status = e?.$metadata?.httpStatusCode;

  if (code === "InvalidAccessKeyId" || code === "SignatureDoesNotMatch") {
    return "r2storage authentication failed — verify R2_ENDPOINT (ending in /s3), R2_REGION=us-east-1, and access keys.";
  }
  if (code === "NoSuchBucket" || status === 404) {
    return "r2storage bucket not found — verify R2_BUCKET exists in your r2storage panel.";
  }
  if (status === 403 || code === "AccessDenied") {
    return "r2storage denied access — ensure the Access Key has write permission for this bucket.";
  }
  if (status === 507) {
    return "r2storage storage quota exceeded (507 Insufficient Storage).";
  }
  return "Failed to upload image to r2storage. Check server logs and R2_* environment settings.";
}
