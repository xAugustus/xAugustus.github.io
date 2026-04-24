// Server REST client. Direct fetch — no background proxy.
// Auth header attached automatically when ensureAuth() returns a token.

import { DEWDROP_SERVER, TOTAL_SUPPLY } from './constants.js';
import { ensureAuth, clearAuth } from './session.js';

// Creator share pricing — Magnetic's formula (XRP = 0.0736·P² + 0.944·P + 0.44)
export const CREATOR_SHARE_CONFIG = { MAX_PCT: 72, MIN_PCT: 0, COEF_A: 0.0736, COEF_B: 0.944, COEF_C: 0.44 };

export function calculateCreatorShareCost(pct) {
  const P = Math.max(0, Math.min(72, pct));
  if (P === 0) return 0;
  return CREATOR_SHARE_CONFIG.COEF_A * (P ** 2) + CREATOR_SHARE_CONFIG.COEF_B * P + CREATOR_SHARE_CONFIG.COEF_C;
}
export function calculateCreatorShareTokens(pct) {
  const P = Math.max(0, Math.min(72, pct));
  return Math.floor(TOTAL_SUPPLY * (P / 100));
}
export function calculatePoolTokens(pct) { return TOTAL_SUPPLY - calculateCreatorShareTokens(pct); }

let _xrpUsd = 0;
export function getCachedXrpPrice() { return _xrpUsd; }
function _absorbXrpPrice(resp) {
  if (resp?.xrp_usd && resp.xrp_usd > 0) _xrpUsd = resp.xrp_usd;
}

// Core fetch — adds auth header if available, retries once on 401 with fresh auth.
async function request(path, { method = 'GET', body, requireAuth = false, timeoutMs = 15_000 } = {}) {
  const url = path.startsWith('http') ? path : `${DEWDROP_SERVER}${path}`;

  async function once() {
    const headers = body ? { 'Content-Type': 'application/json' } : {};
    const token = await ensureAuth();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (requireAuth && !token) throw new Error('AUTH_REQUIRED');

    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
        signal: ac.signal,
      });
      const data = await resp.json().catch(() => null);
      return { status: resp.status, ok: resp.ok, data };
    } finally {
      clearTimeout(t);
    }
  }

  let result = await once();
  if (result.status === 401) {
    clearAuth();
    result = await once();
  }
  if (!result.ok) {
    const err = new Error(result.data?.error || `HTTP ${result.status}`);
    err.status = result.status;
    err.data = result.data;
    throw err;
  }
  _absorbXrpPrice(result.data);
  return result.data;
}

// Convenience: returns null on failure instead of throwing
async function tryRequest(path, opts) {
  try { return await request(path, opts); } catch (e) { console.warn('[api]', path, e.message); return null; }
}

// ===== Public API =====

export async function getXrpPrice() {
  if (_xrpUsd > 0) return _xrpUsd;
  await tryRequest('/api/waves?limit=1');
  return _xrpUsd;
}

export async function calculateMcapUsd(priceInXrp, totalSupply = TOTAL_SUPPLY) {
  const xrpPrice = await getXrpPrice();
  if (!xrpPrice) return null;
  return priceInXrp * totalSupply * xrpPrice;
}

// Trending — public, no auth needed
export function getTrending(limit = 20)        { return tryRequest(`/api/trending?limit=${limit}`); }

// Waves
export function getWaves()                     { return tryRequest('/api/waves'); }
export function getWave(ammAccount)            { return tryRequest(`/api/waves/${ammAccount}`); }
export function getWaveById(waveId)            { return tryRequest(`/api/waves/${waveId}`); }
export function checkWaveByUrl(urlHash, platform, fingerprint) {
  let q = `/api/waves/check?url_hash=${urlHash}&platform=${platform}`;
  if (fingerprint) q += `&canonical_fingerprint=${encodeURIComponent(fingerprint)}`;
  return tryRequest(q);
}

// URL resolve (opaque shorteners)
export function resolveUrl(url) {
  return tryRequest('/api/resolve', { method: 'POST', body: { url } }).then(d => d?.url || url);
}

// Trades
export function getTradeStats(ammAccount) { return tryRequest(`/api/trades/${ammAccount}/stats`); }
export function recordWaveTrade({ ammAccount, traderAddress, side, bitsAmount, xrpAmount, price, txHash }) {
  return tryRequest('/api/trades', {
    method: 'POST',
    body: {
      amm_account: ammAccount,
      trader_address: traderAddress,
      side,
      bits_amount: String(bitsAmount),
      xrp_amount: String(xrpAmount),
      price: String(price),
      tx_hash: txHash,
      chain: 'xrpl',
    },
  });
}

// Mint pipeline (3 phases)
export function mintWave(payload)              { return request('/api/waves/mint',          { method: 'POST', body: payload, timeoutMs: 15_000 }); }
export function executeMint(payload)           { return request('/api/waves/mint/execute',  { method: 'POST', body: payload, timeoutMs: 30_000 }); }
export function completeMint(payload)          { return request('/api/waves/mint/complete', { method: 'POST', body: payload, timeoutMs: 10_000 }); }
export function getMintCost(seedXrp = 0.4)     { return tryRequest(`/api/waves/mint-cost?seed=${seedXrp}`); }

// Users
export function getUserHoldings(address)       { return tryRequest(`/api/users/${address}/holdings`); }
export function getUserByAddress(address)      { return tryRequest(`/api/users/by-address/${address}`); }
export function checkUsername(name)            { return tryRequest(`/api/users/check/${encodeURIComponent(name)}`); }
export function registerUser(payload)          { return request('/api/users', { method: 'POST', body: payload }); }

// Leaderboard
export function getLeaderboard(type = 'volume', period = 'all', limit = 50) {
  return tryRequest(`/api/leaderboard?type=${type}&period=${period}&limit=${limit}`);
}
