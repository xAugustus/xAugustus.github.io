// Entry point. Registers routes, sets up theme + session pill, kicks off router.

import * as router from './router.js';
import * as session from './lib/session.js';

import { trendingView }    from './views/trending.js';
import { waveView }        from './views/wave.js';
import { createView }      from './views/create.js';
import { portfolioView }   from './views/portfolio.js';
import { leaderboardView } from './views/leaderboard.js';
import { walletView }      from './views/wallet.js';

// Routes
router.register('/',                trendingView);
router.register('/wave/:id',        waveView);
router.register('/create',          createView);
router.register('/portfolio',       portfolioView);
router.register('/portfolio/:address', portfolioView);
router.register('/leaderboard',     leaderboardView);
router.register('/wallet',          walletView);

// Theme toggle
const THEME_KEY = 'dewdrop_theme';
function applyTheme(t) {
  document.body.dataset.theme = t;
  localStorage.setItem(THEME_KEY, t);
}
applyTheme(localStorage.getItem(THEME_KEY) || 'light');
document.getElementById('theme-toggle')?.addEventListener('click', () => {
  applyTheme(document.body.dataset.theme === 'dark' ? 'light' : 'dark');
});

// Session pill — reflect lock state
function updatePill() {
  const pill = document.getElementById('session-pill');
  if (!pill) return;
  const unlocked = session.isUnlocked();
  pill.classList.toggle('unlocked', unlocked);
  pill.querySelector('.session-text').textContent = unlocked ? 'Unlocked' : (session.hasWallet() ? 'Locked' : 'No wallet');
}
session.onSessionChange(updatePill);
updatePill();

router.start();
