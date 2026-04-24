// Wallet view — create / unlock / deposit / withdraw / holdings.
// Minimal: focuses on create + unlock so the rest of the app can authenticate.
// Deposit QR, withdraw flow, holdings list to be ported from modules/deposit-ui.js.

import * as session from '../lib/session.js';
import { escapeHtml } from '../lib/format.js';

function lockedScreen(root, hasWallet) {
  root.innerHTML = `
    <div class="view-header">
      <h1>Wallet</h1>
    </div>
    <div class="card" style="max-width: 420px">
      ${hasWallet ? `
        <h2 style="margin-bottom: 12px">Unlock</h2>
        <p class="muted" style="margin-bottom: 16px">Enter your password to access your wallet for this session.</p>
        <input class="input" type="password" id="pw" placeholder="Password" autofocus>
        <div class="error" id="err" style="display:none; padding: 8px 0 0"></div>
        <button class="btn btn-primary" id="go" style="width: 100%; margin-top: 12px">Unlock</button>
      ` : `
        <h2 style="margin-bottom: 12px">Create wallet</h2>
        <p class="muted" style="margin-bottom: 16px">A new XRPL Testnet wallet will be generated and encrypted with your password. Keep the seed safe — it's the only way to recover.</p>
        <input class="input" type="password" id="pw" placeholder="New password (8+ chars)" autofocus>
        <input class="input" type="password" id="pw2" placeholder="Confirm password" style="margin-top: 8px">
        <div class="error" id="err" style="display:none; padding: 8px 0 0"></div>
        <button class="btn btn-primary" id="go" style="width: 100%; margin-top: 12px">Create wallet</button>
      `}
    </div>
  `;

  const err = root.querySelector('#err');
  const showErr = msg => { err.textContent = msg; err.style.display = 'block'; };

  root.querySelector('#go').addEventListener('click', async () => {
    err.style.display = 'none';
    const pw = root.querySelector('#pw').value;
    if (hasWallet) {
      try { await session.unlock(pw); render(); } catch (e) { showErr('Wrong password'); }
    } else {
      const pw2 = root.querySelector('#pw2').value;
      if (pw.length < 8)        return showErr('Password must be 8+ characters');
      if (pw !== pw2)           return showErr('Passwords do not match');
      try {
        const { address, seed } = await session.createWallet(pw);
        showSeed(root, address, seed);
      } catch (e) { showErr(e.message); }
    }
  });
}

function showSeed(root, address, seed) {
  root.innerHTML = `
    <div class="view-header"><h1>Save your seed</h1></div>
    <div class="card" style="max-width: 520px">
      <p class="muted" style="margin-bottom: 12px">Address</p>
      <div class="mono" style="background: var(--bg); padding: 8px 12px; border-radius: 8px; word-break: break-all; margin-bottom: 16px">${escapeHtml(address)}</div>
      <p class="muted" style="margin-bottom: 12px">Recovery seed (write this down — it won't be shown again)</p>
      <div class="mono" style="background: var(--bg); padding: 8px 12px; border-radius: 8px; word-break: break-all; margin-bottom: 16px">${escapeHtml(seed)}</div>
      <button class="btn btn-primary" id="ack" style="width: 100%">I've saved it</button>
    </div>
  `;
  root.querySelector('#ack').addEventListener('click', render);
}

function unlockedScreen(root) {
  const addr = session.getAddress();
  root.innerHTML = `
    <div class="view-header">
      <div>
        <h1>Wallet</h1>
        <div class="view-sub mono">${escapeHtml(addr || '')}</div>
      </div>
      <button class="btn btn-ghost" id="lock-btn">Lock</button>
    </div>
    <div class="wallet-balance">
      <div class="wallet-balance-label">Balance</div>
      <div class="wallet-balance-amount" id="balance-amount">— XRP</div>
    </div>
    <div class="wallet-actions">
      <button class="btn" id="deposit-btn">Deposit</button>
      <button class="btn" id="withdraw-btn">Withdraw</button>
    </div>
    <div class="card">
      <p class="muted">Holdings, deposit QR, and withdraw flow port next from <code>modules/deposit-ui.js</code>.</p>
    </div>
  `;

  root.querySelector('#lock-btn').addEventListener('click', () => { session.lock(); render(); });

  // Fetch XRP balance from XRPL
  (async () => {
    try {
      const client = await session.getXrplClient();
      const r = await client.request({ command: 'account_info', account: addr, ledger_index: 'validated' });
      const drops = r.result.account_data.Balance;
      const x = window.xrpl;
      root.querySelector('#balance-amount').textContent = `${parseFloat(x.dropsToXrp(drops)).toFixed(4)} XRP`;
    } catch (e) {
      const msg = e?.data?.error === 'actNotFound' ? '0 XRP (not activated)' : 'Unable to fetch balance';
      root.querySelector('#balance-amount').textContent = msg;
    }
  })();
}

let renderFn = null;
function render() { if (renderFn) renderFn(); }

export function walletView({ root }) {
  renderFn = () => {
    if (session.isUnlocked()) unlockedScreen(root);
    else                      lockedScreen(root, session.hasWallet());
  };
  renderFn();
  const off = session.onSessionChange(() => renderFn());
  return { unmount() { off(); renderFn = null; } };
}
