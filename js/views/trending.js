// Trending view — list of active waves by market cap.
// Mirrors extension/modules/trending.js but uses direct fetch + plain DOM.

import { getTrending } from '../lib/api.js';
import { formatMcap, formatChange, escapeHtml, faviconFor, truncUrl } from '../lib/format.js';

const GLOBE_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='1.5'%3E%3Ccircle cx='12' cy='12' r='10'/%3E%3Cellipse cx='12' cy='12' rx='4' ry='10'/%3E%3Cpath d='M2 12h20'/%3E%3Cpath d='M12 2v20'/%3E%3C/svg%3E";

function rowHtml(item, rank) {
  let domain = '';
  let urlText = '';
  try {
    if (item.raw_url) {
      const u = new URL(item.raw_url);
      domain = u.hostname.replace(/^www\./, '');
      urlText = truncUrl(item.raw_url, 50);
    }
  } catch {}

  const ticker  = (item.ticker || 'unknown').toUpperCase();
  const display = item.title || ticker;
  const mcap    = formatMcap(item.mcap_usd || 0);
  const change  = item.price_change_24h ?? 0;
  const changeC = change >= 0 ? 'positive' : 'negative';

  return `
    <a class="wave-row" href="#/wave/${encodeURIComponent(item.amm_account || item.contract_address || '')}"
       data-amm="${escapeHtml(item.amm_account || '')}"
       data-ticker="${escapeHtml(item.ticker || '')}">
      <span class="wave-rank">${rank}</span>
      <img class="wave-favicon" alt="" src="${domain ? faviconFor(domain) : GLOBE_FALLBACK}" data-fb="${GLOBE_FALLBACK}">
      <div class="wave-info">
        <div class="wave-title">${escapeHtml(display)}</div>
        <div class="wave-url">${escapeHtml(urlText)}</div>
      </div>
      <div class="wave-mcap">${mcap}</div>
      <div class="wave-change ${changeC}">${formatChange(change)}</div>
    </a>
  `;
}

export function trendingView({ root }) {
  root.innerHTML = `
    <div class="view-header">
      <div>
        <h1>Trending</h1>
        <div class="view-sub">Active sentiment markets, ranked by market cap</div>
      </div>
      <button class="btn btn-ghost" id="trending-refresh" title="Refresh">↻</button>
    </div>
    <div id="trending-list" class="trending-list">
      <div class="loading">Loading…</div>
    </div>
  `;

  const list = root.querySelector('#trending-list');
  const refreshBtn = root.querySelector('#trending-refresh');

  let cancelled = false;

  async function load() {
    list.innerHTML = '<div class="loading">Loading…</div>';
    const resp = await getTrending(20);
    if (cancelled) return;

    const items = resp?.items || [];
    if (!items.length) {
      list.innerHTML = '<div class="empty">No active markets yet.</div>';
      return;
    }

    list.innerHTML = items.map((item, i) => rowHtml(item, i + 1)).join('');

    // Favicon fallback on error
    list.querySelectorAll('.wave-favicon').forEach(img => {
      img.addEventListener('error', () => { img.src = img.dataset.fb; }, { once: true });
    });
  }

  refreshBtn.addEventListener('click', load);
  load();

  return {
    unmount() { cancelled = true; },
  };
}
