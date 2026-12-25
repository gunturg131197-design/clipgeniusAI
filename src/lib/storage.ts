import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { appConfig } from "@/lib/config";

export type StorageArea = "uploads" | "renders" | "thumbs" | "brand" | "audio";

export function storageRoot(): string {
  const root = path.isAbsolute(appConfig.storageDir)
    ? appConfig.storageDir
    : path.join(process.cwd(), appConfig.storageDir);
  fs.mkdirSync(root, { recursive: true });
  return root;
}

export function resolveStoragePath(relative: string): string {
  const root = path.resolve(storageRoot());
  const normalized = relative.replace(/\\/g, "/").replace(/^\/+/, "");
  const target = path.resolve(root, normalized);
  if (!target.startsWith(root + path.sep) && target !== root) {
    throw new Error("invalid_storage_path");
  }
  return target;
}

export function buildStorageKey(area: StorageArea, userId: string, filename: string): string {
  const safe = filename
    .normalize("NFKD")
    .replace(/[^\w.\-]+/g, "_")
    .replace(/_+/g, "_")
    .slice(-120);
  return `${area}/${userId}/${Date.now()}-${safe}`;
}

class LimitStream extends Transform {
  written = 0;
  constructor(private maxBytes?: number) {
    super();
  }
  _transform(chunk: Buffer, _enc: BufferEncoding, callback: (error?: Error | null) => void) {
    this.written += chunk.length;
    if (this.maxBytes && this.written > this.maxBytes) {
      callback(new Error("file_too_large"));
      return;
    }
    this.push(chunk);
    callback();
  }
}

export async function saveUploadStream(
  relativePath: string,
  stream: ReadableStream<Uint8Array> | Readable,
  maxBytes?: number,
): Promise<number> {
  const target = resolveStoragePath(relativePath);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  const source = stream instanceof Readable ? stream : Readable.fromWeb(stream as never);
  const limiter = new LimitStream(maxBytes);
  await pipeline(source, limiter, fs.createWriteStream(target));
  return limiter.written;
}

export async function saveBuffer(
  relativePath: string,
  data: Buffer | Uint8Array,
): Promise<void> {
  const target = resolveStoragePath(relativePath);
  await fsp.mkdir(path.dirname(target), { recursive: true });
  await fsp.writeFile(target, data);
}

export async function readFileBuffer(relativePath: string): Promise<Buffer> {
  return fsp.readFile(resolveStoragePath(relativePath));
}

export function storageExists(relativePath: string): boolean {
  try {
    return fs.existsSync(resolveStoragePath(relativePath));
  } catch {
    return false;
  }
}

export async function statStorage(relativePath: string) {
  return fsp.stat(resolveStoragePath(relativePath));
}

export async function deleteStorage(relativePath: string): Promise<void> {
  try {
    await fsp.rm(resolveStoragePath(relativePath), { force: true });
  } catch {
    // best effort
  }
}

export async function deleteStorageDir(relativePath: string): Promise<void> {
  try {
    await fsp.rm(resolveStoragePath(relativePath), { recursive: true, force: true });
  } catch {
    // best effort
  }
}

const USER_AREAS: StorageArea[] = ["uploads", "renders", "thumbs", "brand", "audio"];

/** Removes every stored file that belongs to a user (account deletion). */
export async function deleteUserStorage(userId: string): Promise<void> {
  await Promise.all(USER_AREAS.map((area) => deleteStorageDir(`${area}/${userId}`)));
}

export function storageUrl(relativePath: string | null | undefined): string | null {
  if (!relativePath) return null;
  if (/^https?:\/\//.test(relativePath)) return relativePath;
  return `/api/media/${relativePath.split("/").map(encodeURIComponent).join("/")}`;
}

export function absoluteStoragePath(relativePath: string): string {
  return resolveStoragePath(relativePath);
}
