// AES-GCM helpers for bring-your-own keys. Call these from actions only:
// encryption needs real randomness for the IV.

function b64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function unb64(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getKey(): Promise<CryptoKey> {
  const secret = process.env.KEY_ENCRYPTION_SECRET;
  if (!secret) throw new Error('KEY_ENCRYPTION_SECRET is not set on this deployment');
  const raw = unb64(secret);
  if (raw.length !== 32) throw new Error('KEY_ENCRYPTION_SECRET must be 32 bytes, base64 encoded');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function encryptSecret(plain: string): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getKey(), new TextEncoder().encode(plain));
  return { ciphertext: b64(new Uint8Array(data)), iv: b64(iv) };
}

export async function decryptSecret(ciphertext: string, iv: string): Promise<string> {
  const data = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await getKey(), unb64(ciphertext));
  return new TextDecoder().decode(data);
}
