import { randomBytes, scrypt, timingSafeEqual, createHash, type ScryptOptions } from 'node:crypto';

// OWASP-recommended scrypt cost (N=2^17, r=8, p=1). Used for both passwords and school passkeys.
const SCRYPT_COST = 2 ** 17;
const SCRYPT_BLOCK_SIZE = 8;
const SCRYPT_PARALLELISM = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const SCRYPT_MAX_MEMORY = 256 * 1024 * 1024;

function deriveKey(secret: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(secret, salt, KEY_LENGTH, { ...options, maxmem: SCRYPT_MAX_MEMORY }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** Returns a self-describing hash: scrypt$N$r$p$salt$key (base64). */
export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const options = { N: SCRYPT_COST, r: SCRYPT_BLOCK_SIZE, p: SCRYPT_PARALLELISM };
  const key = await deriveKey(secret, salt, options);
  return [
    'scrypt',
    options.N,
    options.r,
    options.p,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

export async function verifySecret(secret: string, storedHash: string): Promise<boolean> {
  const [algorithm, cost, blockSize, parallelism, salt, key] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !salt || !key) {
    throw new Error('Stored secret hash has an unrecognised format');
  }
  const expectedKey = Buffer.from(key, 'base64');
  const options = { N: Number(cost), r: Number(blockSize), p: Number(parallelism) };
  const actualKey = await deriveKey(secret, Buffer.from(salt, 'base64'), options);
  return timingSafeEqual(actualKey, expectedKey);
}

/** Constant-time comparison for a plaintext secret held in configuration. */
export function secretsMatch(provided: string, expected: string): boolean {
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(provided), digest(expected));
}

// Verifying against this when a username does not exist keeps response timing the same,
// so attackers cannot discover which usernames are registered.
export const DUMMY_HASH_PROMISE = hashSecret('timing-equaliser-not-a-real-secret');
