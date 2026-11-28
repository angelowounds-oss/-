// Menu frames (docs/AUDIT-CHECKLIST.md): how long each menu key's handler and the two frames after it take, which menu each key left
// open, and where the player stands 15 s after a jump to the farthest compiled road (the world map's per-frame cost showed up here first).
// Usage: GAME_DIR=... node tests/tools/menu-frames.cjs   (prints JSON; the rAF wrapper times every requestAnimationFrame callback)
const { pw, GL_ARGS, NO_LOCK, gameUrl, TIMEOUT, GAME } = require('../lib.cjs');
const RAF = `(() => { const R = window.requestAnimationFrame.bind(window); window.__rafDur = []; window.requestAnimationFrame = (cb) => R((t) => { const a = performance.now(); try { cb(t); } finally { window.__rafDur.push(performance.now() - a); } }); })();`;
(async () => {
  const browser = await pw.chromium.launch({ args: GL_ARGS });
  const page = await browser.newPage({ viewport: { width: 480, height: 360 } });
  await page.addInitScript(NO_LOCK); await page.addInitScript(RAF);
  const errs = []; page.on('pageerror', (e) => errs.push(String(e.message).slice(0, 300)));
  await page.goto((await gameUrl(GAME)) + '?q=1');
  await page.waitForSelector('#go.rdy', { timeout: TIMEOUT.boot });
  await page.keyboard.press('KeyJ');
  await page.waitForFunction(() => window.__game && window.__game.running, null, { timeout: TIMEOUT.running });
  await page.waitForTimeout(3000);
  const state = () => page.evaluate(() => { const g = window.__game, vis = (id) => { const e = document.getElementById(id); return !!(e && e.offsetParent !== null); };
    return { paused: g.paused, uiModal: !!g.uiModal, map: !!(g.worldmapui && g.worldmapui.open), visible: ['pause', 'phone', 'inv', 'help', 'settings', 'wmap', 'worldmap'].filter(vis) }; });
  const rows = [];
  for (const k of ['KeyM', 'KeyM', 'ArrowUp', 'Escape', 'Tab', 'Tab', 'F1', 'Escape', 'Escape', 'Escape']) {
    await page.evaluate(() => { window.__rafDur.length = 0; });
    const t = Date.now(); await page.keyboard.press(k); const pressMs = Date.now() - t;
    await page.waitForFunction(() => window.__rafDur.length >= 2, null, { timeout: 120000 }).catch(() => {});
    const d = await page.evaluate(() => window.__rafDur.slice(0, 3).map((x) => Math.round(x)));
    rows.push({ key: k, pressMs, rafMs: d, ...(await state()) });
  }
  // make sure the game runs, then the far jump
  await page.evaluate(() => { const g = window.__game; if (g.paused) g.setPaused(false); });
  const far = await page.evaluate(async () => {
    const RG = window.__region, g = window.__game, pl = g.player; if (!RG || !RG.regionRoads) return { noRegion: true };
    let best = null; for (const r of RG.regionRoads()) { const i = r.x.length >> 1, d = Math.hypot(r.x[i] - pl.x, r.z[i] - pl.z); if (!best || d > best.d) best = { x: r.x[i], z: r.z[i], y: r.y ? r.y[i] : null, d, id: r.id, hw: r.hw }; }
    const t = performance.now(); const a = await window.__test.arrive(best.x, best.z); const ms = performance.now() - t;
    return { road: best, arrive: a, arriveMs: Math.round(ms), ground: g.groundY(best.x, best.z), weight: RG.regionWeight ? RG.regionWeight(best.x, best.z) : null };
  });
  await page.waitForTimeout(15000);
  far.after15s = await page.evaluate(() => { const p = window.__game.player; return { x: p.x, y: p.y, z: p.z, vy: p.vy, dead: p.dead, t: window.__game.time, ground: window.__game.groundY(p.x, p.z) }; });
  console.log(JSON.stringify({ rows, far, errs }, null, 1));
  await browser.close();
})().catch((e) => { console.error('PROBE FAILED', e); process.exit(1); });
