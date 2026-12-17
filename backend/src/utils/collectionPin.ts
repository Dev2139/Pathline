import { createCipheriv, createDecipheriv, createHmac, randomBytes, scryptSync } from 'node:crypto';
import { env } from '../config/env.js';

const ALGORITHM = 'aes-256-gcm';

function encryptionKey(): Buffer {
  return scryptSync(
    process.env.COLLECTION_PIN_ENCRYPTION_KEY || env.JWT_ACCESS_SECRET,
    'pathline-collection-pin-v1',
    32,
  );
}

export function generateCollectionPin(): string {
  return (randomBytes(2).readUInt16BE(0) % 10000)
    .toString()
    .padStart(4, '0');
}

export function encryptCollectionPin(pin: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(pin, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decryptCollectionPin(ciphertext: string): string {
  const [ivPart, tagPart, encryptedPart] = ciphertext.split('.');
  if (!ivPart || !tagPart || !encryptedPart) {
    throw new Error('Invalid collection PIN representation');
  }
  const decipher = createDecipheriv(
    ALGORITHM,
    encryptionKey(),
    Buffer.from(ivPart, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedPart, 'base64url')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function collectionPinVerifier(pin: string): string {
  return createHmac('sha256', encryptionKey())
    .update(`collection-pin:${pin}`)
    .digest('hex');
}
