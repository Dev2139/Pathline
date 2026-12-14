import { createHmac } from 'node:crypto';
import { UserModel } from '../../src/models/User.js';

const TEST_SECRET = 'JBSWY3DPEHPK3PXP';

function decodeBase32(secret: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const character of secret) {
    value = (value << 5) | alphabet.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function currentTestMfaCode(): string {
  const counter = Math.floor(Date.now() / 30_000);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac('sha1', decodeBase32(TEST_SECRET)).update(message).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const binary =
    ((digest[offset]! & 0x7f) << 24) |
    ((digest[offset + 1]! & 0xff) << 16) |
    ((digest[offset + 2]! & 0xff) << 8) |
    (digest[offset + 3]! & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export async function configureTestMfa(emails: string[]): Promise<() => Promise<void>> {
  const users = await UserModel.find({ email: { $in: emails } })
    .select('email mfaSecret')
    .lean();
  await UserModel.updateMany({ email: { $in: emails } }, { $set: { mfaSecret: TEST_SECRET } });
  return async () => {
    await Promise.all(
      users.map((user) =>
        UserModel.updateOne(
          { email: user.email },
          user.mfaSecret ? { $set: { mfaSecret: user.mfaSecret } } : { $unset: { mfaSecret: '' } },
        ),
      ),
    );
  };
}
