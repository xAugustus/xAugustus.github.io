// Wave detail view — trading panel + chat + holders for one wave.
// STUB: shows wave metadata. Trading + chat to be ported from extension.

import { getWave } from '../lib/api.js';
import { formatMcap, formatChange, escapeHtml, truncUrl } from '../lib/format.js';

export async function waveView({ root, params }) {
  const ammAccount = params.id;
  root.innerHTML = `
    <div class="view-header">
      <div>
        <a href="#/" class="btn btn-ghost" style="margin-bottom: 12px">← Back</a>
        <h1 id="wave-title">Loading…</h1>
        <div class="view-sub mono" id="wave-url"></div>
      </div>
    </div>
    <div class="wave-detail-stats" id="wave-stats"></div>
    <div class="wave-detail-grid">
      <div class="card" id="wave-trading">
        <h2 style="margin-bottom: 12px">Trade</h2>
        <div class="muted">Trading UI — stub. Will port modules/trading-ui.js + trading-wave.js (AMM swap math, XRPL Payment txns, slippage).</div>
      </div>
      <div class="card" id="wave-chat">
        <h2 style="margin-bottom: 12px">Chat</h2>
        <div class="muted">Chat — stub. Will port modules/chat.js + supabase.js (threaded messages, reactions, votes).</div>
      </div>
    </div>
  `;

  const data = await getWave(ammAccount);
  const wave = data?.wave || data;

  if (!wave) {
    root.querySelector('#wave-title').textContent = 'Wave not found';
    return { unmount() {} };
  }

  root.querySelector('#wave-title').textContent = wave.title || wave.ticker || 'Untitled wave';
  root.querySelector('#wave-url').textContent   = truncUrl(wave.raw_url || '', 80);

  const change = wave.price_change_24h ?? 0;
  root.querySelector('#wave-stats').innerHTML = `
    <div class="stat-tile">
      <div class="stat-label">Market cap</div>
      <div class="stat-value">${formatMcap(wave.mcap_usd || 0)}</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">24h change</div>
      <div class="stat-value ${change >= 0 ? 'positive' : 'negative'}">${formatChange(change)}</div>
    </div>
    <div class="stat-tile">
      <div class="stat-label">Holders</div>
      <div class="stat-value">${wave.holders ?? '—'}</div>
    </div>
  `;

  return { unmount() {} };
}
