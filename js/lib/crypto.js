// PBKDF2 + AES-GCM. Same shape as extension/crypto.js so existing encrypted blobs
// would round-trip if a user ever migrates them. Web Crypto only — no deps.

const ITERATIONS = 600_000;
const KEY_LENGTH = 256;
const SALT_LENGTH = 16;
const IV_LENGTH   = 12;

function bufferToBase64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBuffer(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function deriveKey(password, salt, iterations) {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encrypt(data, password) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv   = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key  = await deriveKey(password, salt, ITERATIONS);
  const enc  = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(data))
  );
  return {
    encrypted: bufferToBase64(enc),
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
    iterations: ITERATIONS,
  };
}

export async function decrypt(blob, password) {
  const iter = blob.iterations || 100_000;
  const key  = await deriveKey(password, base64ToBuffer(blob.salt), iter);
  const dec  = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: base64ToBuffer(blob.iv) },
    key,
    base64ToBuffer(blob.encrypted)
  );
  return JSON.parse(new TextDecoder().decode(dec));
}
