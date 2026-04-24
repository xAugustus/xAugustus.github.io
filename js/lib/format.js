// Display formatters. No deps.

export function formatMcap(usd) {
  if (!usd || usd <= 0) return '--';
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(2)}M`;
  if (usd >= 1_000)     return `$${(usd / 1_000).toFixed(1)}K`;
  return `$${Math.round(usd)}`;
}

export function formatChange(pct) {
  if (pct == null || isNaN(pct)) return '--';
  const sign = pct >= 0 ? '+' : '';
  return `${sign}${pct.toFixed(1)}%`;
}

export function truncAddr(addr) {
  if (!addr) return '';
  return addr.length <= 12 ? addr : addr.slice(0, 6) + '…' + addr.slice(-4);
}

export function truncUrl(rawUrl, max = 40) {
  try {
    const u = new URL(rawUrl);
    const out = u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/$/, '');
    return out.length > max ? out.slice(0, max) + '…' : out;
  } catch {
    return rawUrl;
  }
}

export function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function faviconFor(domain) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}
