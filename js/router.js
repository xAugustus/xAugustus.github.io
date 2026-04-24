// Hash-based router. GitHub Pages friendly (no server rewrites needed).
// Routes are registered as { pattern, handler } where pattern is "/path/:param".

const routes = [];
let currentMount = null;

export function register(pattern, handler) {
  routes.push({ pattern, handler });
}

function parseHash() {
  let h = location.hash.replace(/^#/, '') || '/';
  if (!h.startsWith('/')) h = '/' + h;
  const [path, queryStr = ''] = h.split('?');
  const query = Object.fromEntries(new URLSearchParams(queryStr));
  return { path, query };
}

function match(routePattern, path) {
  const rParts = routePattern.split('/').filter(Boolean);
  const pParts = path.split('/').filter(Boolean);
  if (rParts.length !== pParts.length) return null;
  const params = {};
  for (let i = 0; i < rParts.length; i++) {
    if (rParts[i].startsWith(':')) {
      params[rParts[i].slice(1)] = decodeURIComponent(pParts[i]);
    } else if (rParts[i] !== pParts[i]) {
      return null;
    }
  }
  return params;
}

function highlightNav(path) {
  document.querySelectorAll('.nav-item').forEach(a => {
    const route = a.dataset.route;
    if (!route) return;
    const isActive = route === '/' ? path === '/' : path.startsWith(route);
    a.classList.toggle('active', isActive);
  });
}

async function dispatch() {
  const root = document.getElementById('view-root');
  if (!root) return;
  const { path, query } = parseHash();
  highlightNav(path);

  // Cleanup previous view
  if (currentMount && typeof currentMount.unmount === 'function') {
    try { currentMount.unmount(); } catch (e) { console.error(e); }
  }
  currentMount = null;
  root.innerHTML = '';

  // Match
  for (const { pattern, handler } of routes) {
    const params = match(pattern, path);
    if (params) {
      try {
        const ctx = { root, params, query, path, navigate };
        const res = await handler(ctx);
        currentMount = res || null;
      } catch (e) {
        console.error(`[router] ${path} failed:`, e);
        root.innerHTML = `<div class="error">View failed to load: ${e.message}</div>`;
      }
      return;
    }
  }

  root.innerHTML = `<div class="empty">No route for <code>${path}</code></div>`;
}

export function navigate(path) {
  if (!path.startsWith('#')) path = '#' + path;
  if (location.hash === path) dispatch();
  else location.hash = path;
}

export function start() {
  window.addEventListener('hashchange', dispatch);
  if (!location.hash) location.hash = '#/';
  else dispatch();
}
