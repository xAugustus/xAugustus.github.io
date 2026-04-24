// Wallet session — in-memory vault with PBKDF2+AES-GCM unlock per browser tab.
//
// Persistence policy (mirrors extension's threat model, adapted for web):
//   localStorage   → encrypted wallet blob, public address, refresh token (long-lived but server-issued)
//   sessionStorage → access token (short-lived, dies with tab)
//   in-memory only → decrypted wallet { mnemonic, xrpl: { address, privateKey, publicKey } }
//
// On tab close, the decrypted wallet is gone. On reload, user must re-unlock with password.

import { encrypt, decrypt } from './crypto.js';
import { DEWDROP_SERVER, XRPL_WSS } from './constants.js';

const LS_ENCRYPTED  = 'dewdrop_wallet_encrypted';
const LS_ADDRESS    = 'dewdrop_wallet_address';
const LS_REFRESH    = 'dewdrop_refresh_token';
const SS_ACCESS     = 'dewdrop_access_token';
const SS_ACCESS_EXP = 'dewdrop_access_expiry';

let _wallet = null;        // decrypted, in-memory only
let _xrplClient = null;
let _authPromise = null;   // mutex — single auth attempt at a time
const _listeners = new Set();

function emit(event) {
  _listeners.forEach(fn => { try { fn(event); } catch (e) { console.error(e); } });
}

export function onSessionChange(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}

// ===== Wallet state =====

export function hasWallet() {
  return !!localStorage.getItem(LS_ENCRYPTED);
}

export function isUnlocked() {
  return _wallet !== null;
}

export function getAddress() {
  return _wallet?.xrpl?.address || localStorage.getItem(LS_ADDRESS) || null;
}

// ===== Create / unlock / lock =====

// xrpl is the global from the CDN script.
async function _xrpl() {
  if (typeof xrpl === 'undefined') throw new Error('xrpl.js not loaded');
  return xrpl;
}

export async function createWallet(password) {
  if (!password || password.length < 8) throw new Error('Password must be 8+ characters');
  const x = await _xrpl();
  const seed = x.Wallet.generate();      // testnet-friendly: random secp256k1 wallet
  const wallet = {
    mnemonic: null,                       // xrpl@4 generates from seed; mnemonic only via fromMnemonic
    seed: seed.seed,
    xrpl: {
      address: seed.address,
      privateKey: seed.privateKey,
      publicKey: seed.publicKey,
    },
  };
  const blob = await encrypt(wallet, password);
  localStorage.setItem(LS_ENCRYPTED, JSON.stringify(blob));
  localStorage.setItem(LS_ADDRESS, wallet.xrpl.address);
  _wallet = wallet;
  emit({ type: 'unlocked', address: wallet.xrpl.address });
  return { address: wallet.xrpl.address, seed: wallet.seed };
}

export async function unlock(password) {
  const raw = localStorage.getItem(LS_ENCRYPTED);
  if (!raw) throw new Error('No wallet found');
  const blob = JSON.parse(raw);
  const wallet = await decrypt(blob, password);
  _wallet = wallet;
  emit({ type: 'unlocked', address: wallet.xrpl.address });
  return wallet.xrpl.address;
}

export function lock() {
  _wallet = null;
  sessionStorage.removeItem(SS_ACCESS);
  sessionStorage.removeItem(SS_ACCESS_EXP);
  emit({ type: 'locked' });
}

export async function clearWallet() {
  lock();
  localStorage.removeItem(LS_ENCRYPTED);
  localStorage.removeItem(LS_ADDRESS);
  localStorage.removeItem(LS_REFRESH);
  emit({ type: 'cleared' });
}

// ===== XRPL client (read-only allowed without unlock) =====

export async function getXrplClient() {
  const x = await _xrpl();
  if (_xrplClient && _xrplClient.isConnected()) return _xrplClient;
  _xrplClient = new x.Client(XRPL_WSS);
  await _xrplClient.connect();
  return _xrplClient;
}

// ===== Signing — requires unlocked wallet =====

export async function signXrplTransaction(preparedTx) {
  if (!_wallet) throw new Error('Wallet locked');
  const x = await _xrpl();
  const w = new x.Wallet(_wallet.xrpl.publicKey, _wallet.xrpl.privateKey);
  const params = JSON.parse(JSON.stringify(preparedTx));
  return w.sign(params);
}

// ===== Auth — challenge / verify / refresh =====
//
// _ensureAuth returns a JWT or null. Mutex-guarded so a burst of API calls
// triggers one auth flow, not N.

async function _silentAuth() {
  if (!_wallet) return null;
  const address    = _wallet.xrpl.address;
  const privateKey = _wallet.xrpl.privateKey;
  const publicKey  = _wallet.xrpl.publicKey;

  const ch = await fetch(`${DEWDROP_SERVER}/api/auth/challenge?address=${encodeURIComponent(address)}`);
  if (!ch.ok) throw new Error(`challenge HTTP ${ch.status}`);
  const { nonce } = await ch.json();
  if (!nonce) throw new Error('no nonce');

  const message = `Dewdrop Auth\nAddress: ${address}\nNonce: ${nonce}\nTimestamp: ${new Date().toISOString()}`;
  const messageHex = Array.from(new TextEncoder().encode(message))
    .map(b => b.toString(16).padStart(2, '0')).join('');

  // xrpl@3+ re-exports ripple-keypairs as top-level `sign`. Older bundles may not.
  // If the build doesn't expose it, the page can drop a separate ripple-keypairs.js
  // and assign window.RippleKeypairs.
  const x = await _xrpl();
  const signFn = x.sign || (typeof RippleKeypairs !== 'undefined' && RippleKeypairs.sign);
  if (!signFn) throw new Error('No message signer available (need xrpl.sign or RippleKeypairs.sign)');
  const signature = signFn(messageHex, privateKey);

  const verify = await fetch(`${DEWDROP_SERVER}/api/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, signature, publicKey, address }),
  });
  const data = await verify.json();
  if (!data.success || !data.accessToken) throw new Error(data.error || 'auth failed');

  sessionStorage.setItem(SS_ACCESS, data.accessToken);
  sessionStorage.setItem(SS_ACCESS_EXP, String(Date.now() + (data.expiresIn * 1000)));
  if (data.refreshToken) localStorage.setItem(LS_REFRESH, data.refreshToken);
  return data.accessToken;
}

async function _refresh() {
  const token = localStorage.getItem(LS_REFRESH);
  if (!token) return null;
  const r = await fetch(`${DEWDROP_SERVER}/api/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: token }),
  });
  if (!r.ok) return null;
  const data = await r.json();
  if (!data.success || !data.accessToken) return null;
  sessionStorage.setItem(SS_ACCESS, data.accessToken);
  sessionStorage.setItem(SS_ACCESS_EXP, String(Date.now() + (data.expiresIn * 1000)));
  if (data.refreshToken) localStorage.setItem(LS_REFRESH, data.refreshToken);
  return data.accessToken;
}

export async function ensureAuth() {
  // 1. cached + unexpired (60s grace)
  const cached = sessionStorage.getItem(SS_ACCESS);
  const exp    = parseInt(sessionStorage.getItem(SS_ACCESS_EXP) || '0', 10);
  if (cached && exp > Date.now() + 60_000) return cached;

  // 2. refresh token path
  const r = await _refresh().catch(() => null);
  if (r) return r;

  // 3. silent auth — needs unlocked wallet
  if (!_wallet) return null;
  if (_authPromise) return _authPromise;
  _authPromise = _silentAuth().finally(() => { _authPromise = null; });
  return _authPromise.catch(() => null);
}

export function clearAuth() {
  sessionStorage.removeItem(SS_ACCESS);
  sessionStorage.removeItem(SS_ACCESS_EXP);
  _authPromise = null;
}
