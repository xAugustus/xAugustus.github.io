// Create wave wizard — STUB. Full flow ports from modules/menu.js (3-phase mint).

export function createView({ root }) {
  root.innerHTML = `
    <div class="view-header">
      <div>
        <h1>Create a wave</h1>
        <div class="view-sub">Mint a sentiment market for any URL</div>
      </div>
    </div>
    <div class="card">
      <p class="muted" style="margin-bottom: 16px">Wizard stub. Will implement:</p>
      <ol class="muted" style="margin-left: 20px; line-height: 1.8">
        <li>URL → title → ticker</li>
        <li>Seed XRP amount + creator share %</li>
        <li>Review costs (network fees + pool liquidity)</li>
        <li>Phase 1: <code>POST /api/waves/mint</code> (returns LP address)</li>
        <li>Phase 2: <code>POST /api/waves/mint/execute</code> (server funds issuer)</li>
        <li>Phase 2b (if creator share &gt; 0): client signs TrustSet</li>
        <li>Phase 3: <code>POST /api/waves/mint/complete</code></li>
        <li>Poll <code>getWaveById</code> until status = active</li>
      </ol>
    </div>
  `;
  return { unmount() {} };
}
