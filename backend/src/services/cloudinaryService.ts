import crypto from 'node:crypto';
import { env } from '../config/env.js';

export type MediaVisibility = 'public' | 'protected';
export type MediaCategory =
  | 'branding'
  | 'hero'
  | 'banners'
  | 'categories'
  | 'tests'
  | 'packages'
  | 'laboratories'
  | 'customers'
  | 'prescriptions'
  | 'reports'
  | 'phlebotomists'
  | 'kyc'
  | 'laboratory-documents'
  | 'sample-evidence'
  | 'signatures'
  | 'support'
  | 'agreements';

export interface CloudinaryUploadResult {
  cloudinaryAssetId: string;
  cloudinaryPublicId: string;
  secureUrl: string;
  resourceType: 'image' | 'raw';
  deliveryType: 'upload' | 'authenticated';
  format: string;
  bytes: number;
  width?: number;
  height?: number;
  pages?: number;
  version: number;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_ENABLED &&
      env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_SECRET,
  );
}

export function buildMediaFolder(visibility: MediaVisibility, category: MediaCategory): string {
  const root = env.CLOUDINARY_ROOT_FOLDER || 'pathline';
  const stage = env.CLOUDINARY_ENVIRONMENT || 'production';
  return `${root}/${stage}/${visibility}/${category}`;
}

export function signCloudinaryParams(params: Record<string, string | number>): string {
  const sorted = Object.keys(params)
    .sort()
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto
    .createHash('sha1')
    .update(`${sorted}${env.CLOUDINARY_API_SECRET}`)
    .digest('hex');
}

export async function uploadDataUrlToCloudinary(input: {
  dataUrl: string;
  visibility: MediaVisibility;
  category: MediaCategory;
  isPdf: boolean;
  preserveLossless?: boolean;
}): Promise<CloudinaryUploadResult> {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary media storage is not configured in this environment.');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const opaqueId = crypto.randomUUID().replace(/-/g, '');
  const folder = buildMediaFolder(input.visibility, input.category);
  const resourceType: 'image' | 'raw' = input.isPdf ? 'raw' : 'image';
  const deliveryType: 'upload' | 'authenticated' =
    input.visibility === 'protected' ? 'authenticated' : 'upload';

  const signable: Record<string, string | number> = {
    folder,
    public_id: opaqueId,
    timestamp,
    type: deliveryType,
  };
  if (!input.isPdf) {
    signable.format = 'webp';
  }

  const signature = signCloudinaryParams(signable);
  const form = new FormData();
  form.append('file', input.dataUrl);
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('timestamp', String(timestamp));
  form.append('signature', signature);
  form.append('folder', folder);
  form.append('public_id', opaqueId);
  form.append('type', deliveryType);
  if (!input.isPdf) {
    form.append('format', 'webp');
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/${resourceType}/upload`;
  const res = await fetch(endpoint, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(25_000),
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const errObj = json.error as { message?: string } | undefined;
    throw new Error(errObj?.message || `Cloudinary upload failed (${res.status}).`);
  }

  return {
    cloudinaryAssetId: String(json.asset_id ?? ''),
    cloudinaryPublicId: String(json.public_id ?? `${folder}/${opaqueId}`),
    secureUrl: String(json.secure_url ?? ''),
    resourceType,
    deliveryType,
    format: String(json.format ?? (input.isPdf ? 'pdf' : 'webp')),
    bytes: Number(json.bytes ?? 0),
    width: typeof json.width === 'number' ? json.width : undefined,
    height: typeof json.height === 'number' ? json.height : undefined,
    pages: typeof json.pages === 'number' ? json.pages : undefined,
    version: Number(json.version ?? 1),
  };
}

export function generateSignedAssetUrl(input: {
  publicId: string;
  resourceType: 'image' | 'raw';
  format?: string;
  ttlSeconds?: number;
}): string {
  if (!isCloudinaryConfigured()) return '';
  const expiresAt =
    Math.floor(Date.now() / 1000) + (input.ttlSeconds ?? env.MEDIA_SIGNED_URL_TTL_SECONDS);
  const toSign = `s--${crypto
    .createHash('sha1')
    .update(`authenticated/${input.publicId}${expiresAt}${env.CLOUDINARY_API_SECRET}`)
    .digest('base64url')
    .slice(0, 8)}--`;
  const ext = input.format ? `.${input.format}` : '';
  return `https://res.cloudinary.com/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/${input.resourceType}/authenticated/${toSign}/${input.publicId}${ext}?expires_at=${expiresAt}`;
}
