// Portfolio view — user's holdings + trade history. STUB.

import { getAddress, isUnlocked } from '../lib/session.js';
import { getUserHoldings } from '../lib/api.js';
import { formatMcap, escapeHtml, truncUrl, faviconFor } from '../lib/format.js';

export async function portfolioView({ root, params }) {
  const address = params.address || getAddress();

  root.innerHTML = `
    <div class="view-header">
      <div>
        <h1>Portfolio</h1>
        <div class="view-sub mono">${address ? escapeHtml(address) : 'No wallet'}</div>
      </div>
    </div>
    <div id="holdings-container">
      ${address ? '<div class="loading">Loading holdings…</div>' : '<div class="empty">Create or unlock a wallet to see your portfolio.</div>'}
    </div>
  `;

  if (!address) return { unmount() {} };

  const data = await getUserHoldings(address);
  const holdings = data?.holdings || [];
  const container = root.querySelector('#holdings-container');

  if (!holdings.length) {
    container.innerHTML = '<div class="empty">No holdings yet.</div>';
    return { unmount() {} };
  }

  container.innerHTML = `
    <div class="trending-list">
      ${holdings.map(h => {
        let domain = '';
        try { domain = new URL(h.raw_url).hostname.replace(/^www\./, ''); } catch {}
        return `
          <a class="wave-row" href="#/wave/${encodeURIComponent(h.amm_account || '')}">
            <span class="wave-rank"></span>
            <img class="wave-favicon" src="${domain ? faviconFor(domain) : ''}">
            <div class="wave-info">
              <div class="wave-title">${escapeHtml(h.title || h.ticker || '')}</div>
              <div class="wave-url">${escapeHtml(truncUrl(h.raw_url || '', 50))}</div>
            </div>
            <div class="wave-mcap">${(h.bits || 0).toLocaleString()} bits</div>
            <div class="wave-change muted">${h.value_usd ? formatMcap(h.value_usd) : ''}</div>
          </a>
        `;
      }).join('')}
    </div>
  `;

  return { unmount() {} };
}
