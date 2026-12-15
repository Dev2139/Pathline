import crypto from 'node:crypto';
import type { Request } from 'express';
import {
  KYC_DOCUMENT_SIDES,
  KYC_DOCUMENT_TYPES,
  MAX_KYC_DOCUMENT_BYTES,
  type KycDocumentSide,
  type KycDocumentType,
} from '@pathline/validation';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

export interface ParsedMultipartFile {
  fields: Record<string, string>;
  file: {
    fieldName: string;
    originalName: string;
    mimeType: string;
    buffer: Buffer;
  };
}

interface AllowedRule {
  extensions: readonly string[];
  mimeTypes: readonly string[];
}

const DOC_RULES: Record<KycDocumentType, AllowedRule> = {
  PASSPORT_PHOTO: {
    extensions: ['.jpg', '.jpeg', '.png'],
    mimeTypes: ['image/jpeg', 'image/jpg', 'image/png'],
  },
  RESUME_CV: {
    extensions: ['.pdf', '.doc', '.docx'],
    mimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream',
    ],
  },
  AADHAAR_CARD: {
    extensions: ['.pdf', '.jpg', '.jpeg', '.png'],
    mimeTypes: ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'],
  },
  EDUCATION_PROOF: {
    extensions: ['.pdf', '.jpg', '.jpeg', '.png'],
    mimeTypes: ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'],
  },
  DRIVING_LICENSE: {
    extensions: ['.pdf', '.jpg', '.jpeg', '.png'],
    mimeTypes: ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'],
  },
};

function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx).toLowerCase() : '';
}

function matchesMagicBytes(buffer: Buffer, ext: string): { ok: boolean; canonicalMime?: string } {
  if (buffer.length < 4) return { ok: false };

  if (ext === '.jpg' || ext === '.jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
      ? { ok: true, canonicalMime: 'image/jpeg' }
      : { ok: false };
  }

  if (ext === '.png') {
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (buffer.length < 8) return { ok: false };
    const matched = pngSig.every((byte, idx) => buffer[idx] === byte);
    return matched ? { ok: true, canonicalMime: 'image/png' } : { ok: false };
  }

  if (ext === '.pdf') {
    const header = buffer.subarray(0, 5).toString('ascii');
    return header === '%PDF-' ? { ok: true, canonicalMime: 'application/pdf' } : { ok: false };
  }

  if (ext === '.doc') {
    // OLE2 Compound Document: D0 CF 11 E0 A1 B1 1A E1
    const oleSig = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
    if (buffer.length < 8) return { ok: false };
    const matched = oleSig.every((byte, idx) => buffer[idx] === byte);
    return matched ? { ok: true, canonicalMime: 'application/msword' } : { ok: false };
  }

  if (ext === '.docx') {
    // OOXML ZIP container: PK\x03\x04
    const matched =
      buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    return matched
      ? {
          ok: true,
          canonicalMime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }
      : { ok: false };
  }

  return { ok: false };
}

function containsSuspiciousScriptPayload(buffer: Buffer, ext: string): boolean {
  if (ext === '.jpg' || ext === '.jpeg' || ext === '.png') {
    const head = buffer.subarray(0, Math.min(buffer.length, 512)).toString('utf8').toLowerCase();
    return head.includes('<script') || head.includes('<?php') || head.includes('<!doctype html');
  }
  return false;
}

export function validateKycDocumentPayload(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  documentType: KycDocumentType;
  side: KycDocumentSide;
  maxBytes?: number;
}): {
  extension: string;
  canonicalMime: string;
  sanitizedName: string;
  sha256: string;
} {
  const maxBytes = params.maxBytes ?? MAX_KYC_DOCUMENT_BYTES;
  if (!KYC_DOCUMENT_TYPES.includes(params.documentType)) {
    throw new AppError('Unsupported KYC document category.', 400, 'INVALID_DOCUMENT_TYPE');
  }
  if (!KYC_DOCUMENT_SIDES.includes(params.side)) {
    throw new AppError('Invalid document side indicator.', 400, 'INVALID_DOCUMENT_SIDE');
  }
  if (params.buffer.length === 0) {
    throw new AppError('Uploaded file is empty.', 400, 'EMPTY_FILE');
  }
  if (params.buffer.length > maxBytes) {
    throw new AppError(
      `File exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      413,
      'FILE_TOO_LARGE',
    );
  }

  const rule = DOC_RULES[params.documentType];
  const ext = getExtension(params.originalName);
  if (!rule.extensions.includes(ext)) {
    throw new AppError(
      `Unsupported file format (${ext || 'unknown'}). Allowed: ${rule.extensions.join(', ').toUpperCase()}.`,
      400,
      'UNSUPPORTED_FILE_FORMAT',
    );
  }

  const normalizedMime = params.mimeType.toLowerCase().split(';')[0]?.trim() || 'application/octet-stream';
  if (!rule.mimeTypes.includes(normalizedMime) && normalizedMime !== 'application/octet-stream') {
    throw new AppError('File MIME type does not match the allowed document formats.', 400, 'INVALID_MIME');
  }

  const magic = matchesMagicBytes(params.buffer, ext);
  if (!magic.ok || !magic.canonicalMime) {
    throw new AppError(
      'File contents do not match the selected document format or the file appears corrupted.',
      400,
      'CORRUPTED_OR_SPOOFED_FILE',
    );
  }

  if (containsSuspiciousScriptPayload(params.buffer, ext)) {
    throw new AppError('Rejected potentially unsafe file contents.', 400, 'UNSAFE_FILE_CONTENT');
  }

  const baseName = params.originalName
    .replace(/[/\\]/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-80);

  return {
    extension: ext,
    canonicalMime: magic.canonicalMime,
    sanitizedName: baseName || `document${ext}`,
    sha256: crypto.createHash('sha256').update(params.buffer).digest('hex'),
  };
}

function getEncryptionKey(): Buffer {
  const rawSecret = process.env.COLLECTION_DOC_ENCRYPTION_KEY || env.JWT_ACCESS_SECRET;
  return crypto.createHash('sha256').update(rawSecret).digest();
}

export function encryptDocumentBuffer(plain: Buffer): string {
  const iv = crypto.randomBytes(12);
  const key = getEncryptionKey();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString('base64');
}

export function decryptDocumentBuffer(encoded: string): Buffer {
  const raw = Buffer.from(encoded, 'base64');
  if (raw.length < 29) {
    throw new AppError('Stored document payload is corrupted.', 500, 'DOCUMENT_DECRYPT_FAILED');
  }
  const iv = raw.subarray(0, 12);
  const authTag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

export async function parseMultipartSingleFile(
  req: Request,
  maxBytes: number = MAX_KYC_DOCUMENT_BYTES,
): Promise<ParsedMultipartFile> {
  const contentType = req.header('content-type') || '';
  const match = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(contentType);
  if (!contentType.toLowerCase().startsWith('multipart/form-data') || !match) {
    throw new AppError('Expected multipart/form-data upload request.', 400, 'INVALID_MULTIPART');
  }

  const boundaryStr = match[1] || match[2] || '';
  const hardOverheadLimit = maxBytes + 256 * 1024;

  const body = await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      total += chunk.length;
      if (total > hardOverheadLimit) {
        settled = true;
        reject(
          new AppError(
            `File exceeds the maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`,
            413,
            'FILE_TOO_LARGE',
          ),
        );
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks));
      }
    });

    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });

  const boundaryBuf = Buffer.from(`--${boundaryStr}`);
  const headerSeparator = Buffer.from('\r\n\r\n');
  const fields: Record<string, string> = {};
  let uploadedFile: ParsedMultipartFile['file'] | null = null;

  let cursor = body.indexOf(boundaryBuf);
  while (cursor !== -1) {
    const partStart = cursor + boundaryBuf.length;
    if (body.subarray(partStart, partStart + 2).equals(Buffer.from('--'))) {
      break;
    }

    const contentOffset = body.subarray(partStart, partStart + 2).equals(Buffer.from('\r\n'))
      ? partStart + 2
      : partStart;
    const nextBoundary = body.indexOf(boundaryBuf, contentOffset);
    if (nextBoundary === -1) break;

    // Strip trailing \r\n before the next boundary marker
    let partEnd = nextBoundary;
    if (partEnd >= 2 && body[partEnd - 2] === 0x0d && body[partEnd - 1] === 0x0a) {
      partEnd -= 2;
    }

    const rawPart = body.subarray(contentOffset, partEnd);
    const sepIdx = rawPart.indexOf(headerSeparator);
    if (sepIdx !== -1) {
      const headersText = rawPart.subarray(0, sepIdx).toString('utf8');
      const payloadBuf = rawPart.subarray(sepIdx + headerSeparator.length);
      const dispMatch = /name="([^"]+)"(?:;\s*filename="([^"]*)")?/i.exec(headersText);
      const mimeMatch = /Content-Type:\s*([^\r\n]+)/i.exec(headersText);
      const fieldName = dispMatch?.[1];
      const filename = dispMatch?.[2];

      if (fieldName && filename !== undefined) {
        uploadedFile = {
          fieldName,
          originalName: filename,
          mimeType: mimeMatch?.[1]?.trim() || 'application/octet-stream',
          buffer: payloadBuf,
        };
      } else if (fieldName) {
        fields[fieldName] = payloadBuf.toString('utf8').trim();
      }
    }

    cursor = nextBoundary;
  }

  if (!uploadedFile) {
    throw new AppError('No document file was attached.', 400, 'FILE_REQUIRED');
  }

  return { fields, file: uploadedFile };
}

export function maskIdentifier(value?: string | null): string {
  if (!value) return '—';
  const trimmed = value.trim();
  if (trimmed.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}
