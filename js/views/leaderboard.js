// Leaderboard view — traders ranked by volume / holdings / trades.
// Ports modules/leaderboard.js.

import { getLeaderboard } from '../lib/api.js';
import { getAddress } from '../lib/session.js';
import { escapeHtml, truncAddr } from '../lib/format.js';

const TYPES   = [['volume', 'Volume'], ['holdings', 'Holdings'], ['trades', 'Trades']];
const PERIODS = [['24h', '24H'], ['7d', '7D'], ['30d', '30D'], ['all', 'All']];

function valueFmt(value, type) {
  if (type === 'volume')   return value >= 1000 ? `${(value/1000).toFixed(1)}K ◊` : `${value.toFixed(1)} ◊`;
  if (type === 'holdings') return value >= 1000 ? `${(value/1000).toFixed(1)}K bits` : `${Math.round(value)} bits`;
  return `${value} trades`;
}

export function leaderboardView({ root }) {
  root.innerHTML = `
    <div class="view-header">
      <div>
        <h1>Leaderboard</h1>
        <div class="view-sub">Top traders by volume, holdings, and trade count</div>
      </div>
    </div>
    <div class="trending-filters" id="lb-types">
      ${TYPES.map(([v, l], i) => `<button class="filter-btn ${i === 0 ? 'active' : ''}" data-type="${v}">${l}</button>`).join('')}
    </div>
    <div class="trending-filters" id="lb-periods">
      ${PERIODS.map(([v, l]) => `<button class="filter-btn ${v === 'all' ? 'active' : ''}" data-period="${v}">${l}</button>`).join('')}
    </div>
    <div id="lb-list" class="trending-list">
      <div class="loading">Loading…</div>
    </div>
  `;

  let type   = 'volume';
  let period = 'all';
  const myAddr = getAddress();

  async function load() {
    const list = root.querySelector('#lb-list');
    list.innerHTML = '<div class="loading">Loading…</div>';
    const data = await getLeaderboard(type, period, 50);
    const entries = data?.leaderboard || [];
    if (!entries.length) {
      list.innerHTML = '<div class="empty">No activity yet.</div>';
      return;
    }
    list.innerHTML = entries.map(e => {
      const isMe = e.address === myAddr;
      const name = e.display_name || truncAddr(e.address);
      return `
        <div class="wave-row" style="cursor: default; ${isMe ? 'background: var(--bg-elev)' : ''}">
          <span class="wave-rank">${e.rank}</span>
          <div class="wave-favicon" style="display:flex;align-items:center;justify-content:center;font-weight:600;">${escapeHtml((name[0] || '?').toUpperCase())}</div>
          <div class="wave-info">
            <div class="wave-title">${escapeHtml(name)}${isMe ? ' <span class="muted">(you)</span>' : ''}</div>
            <div class="wave-url">${escapeHtml(truncAddr(e.address))}</div>
          </div>
          <div class="wave-mcap">${valueFmt(e.value, type)}</div>
          <div class="wave-change"></div>
        </div>
      `;
    }).join('');
  }

  root.querySelector('#lb-types').addEventListener('click', e => {
    const btn = e.target.closest('[data-type]');
    if (!btn) return;
    type = btn.dataset.type;
    root.querySelectorAll('#lb-types .filter-btn').forEach(b => b.classList.toggle('active', b === btn));
    load();
  });

  root.querySelector('#lb-periods').addEventListener('click', e => {
    const btn = e.target.closest('[data-period]');
    if (!btn) return;
    period = btn.dataset.period;
    root.querySelectorAll('#lb-periods .filter-btn').forEach(b => b.classList.toggle('active', b === btn));
    load();
  });

  load();
  return { unmount() {} };
}
