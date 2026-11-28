// Console audit (docs/AUDIT-CHECKLIST.md): every console message at every level, page error, failed request, HTTP error, Chromium
// deprecation/intervention/violation report and DevTools issue during boot and about two minutes of scripted live play
// (idle, walk, sprint, drive, steer, shoot, grenade, night + storm, menus, save, a far jump across regions).
// The game runs on its own requestAnimationFrame loop (not frozen), so real frames are drawn.
// Usage: GAME_DIR=... node tests/tools/console-audit.cjs   (writes tests/results/console-audit.json; prints a one-line summary by kind)
const path = require('path');
const fs = require('fs');
const { pw, GL_ARGS, NO_LOCK, gameUrl, TIMEOUT, GAME } = require('../lib.cjs');

(async () => {
  const out = process.env.OUT || path.join(__dirname, '..', 'results', 'console-audit.json');
  const browser = await pw.chromium.launch({ args: GL_ARGS });
  const page = await browser.newPage({ viewport: { width: 480, height: 360 } });
  const log = new Map();
  let phase = 'boot';
  const add = (kind, text, extra = '') => {
    const t = String(text).replace(/\s+/g, ' ').slice(0, 500), k = kind + '|' + t;
    const r = log.get(k) || { kind, text: t, extra, n: 0, phases: [] };
    r.n++; if (!r.phases.includes(phase)) r.phases.push(phase); log.set(k, r);
  };
  await page.addInitScript(NO_LOCK);
  page.on('console', (m) => { const l = m.location() || {}; add('console.' + m.type(), m.text(), l.url ? l.url.replace(/^.*\//, '') + ':' + l.lineNumber : ''); });
  page.on('pageerror', (e) => add('pageerror', String(e.stack || e.message)));
  page.on('requestfailed', (r) => add('requestfailed', r.url().replace(/^https?:\/\/[^/]+/, '') + ' ' + (r.failure() ? r.failure().errorText : '')));
  page.on('response', (r) => { if (r.status() >= 400) add('http' + r.status(), r.url().replace(/^https?:\/\/[^/]+/, '')); });
  page.on('crash', () => add('crash', 'renderer crashed'));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Log.enable');
  await cdp.send('Audits.enable');
  await cdp.send('Log.startViolationsReport', { config: [
    { name: 'longTask', threshold: 1000 }, { name: 'blockedEvent', threshold: 200 }, { name: 'handler', threshold: 300 },
    { name: 'recurringHandler', threshold: 100 }, { name: 'discouragedAPIUse', threshold: -1 }, { name: 'longLayout', threshold: 300 }] });
  cdp.on('Log.entryAdded', ({ entry }) => add('log.' + entry.source + '.' + entry.level, entry.text, (entry.url || '').replace(/^.*\//, '') + (entry.lineNumber != null ? ':' + entry.lineNumber : '')));
  cdp.on('Audits.issueAdded', ({ issue }) => add('issue.' + issue.code, JSON.stringify(issue.details).slice(0, 500)));

  const t0 = Date.now();
  await page.goto((await gameUrl(GAME)) + '?q=1');
  await page.waitForSelector('#go.rdy', { timeout: TIMEOUT.boot });
  const bootMs = Date.now() - t0;
  phase = 'start';
  await page.keyboard.press('KeyJ');
  await page.waitForFunction(() => window.__game && window.__game.running, null, { timeout: TIMEOUT.running });
  const wait = (ms) => page.waitForTimeout(ms);
  const frames = () => page.evaluate(() => window.__game.frameNo ?? window.__game.frames ?? null).catch(() => null);
  const ev = (fn, arg) => page.evaluate(fn, arg).catch((e) => { add('probe-error', phase + ': ' + String(e.message || e)); return null; });
  const steps = [];
  const mark = async (name) => { steps.push({ phase: name, at: Date.now() - t0, m: await ev(() => window.__test.measure()) }); phase = name; };

  await mark('idle'); await wait(8000);
  await mark('walk'); await ev(() => window.__game.input.keys.add('KeyW')); await wait(8000);
  await mark('sprint'); await ev(() => window.__game.input.keys.add('ShiftLeft')); await wait(6000);
  await ev(() => { const k = window.__game.input.keys; k.delete('KeyW'); k.delete('ShiftLeft'); });
  await mark('drive');
  await ev(() => {
    const g = window.__game, pl = g.player, T = window.__test, h = g.cam ? g.cam.yaw || 0 : 0;
    const v = T.spawn('sport', pl.x + 4 * Math.cos(h), pl.z + 4 * Math.sin(h), 0, 'drive', 0x334455); T.step(10); g.enterVehicle(v); g.input.keys.add('KeyW');
  });
  await wait(12000);
  await mark('steer'); await ev(() => window.__game.input.keys.add('KeyA')); await wait(4000);
  await ev(() => { const k = window.__game.input.keys; k.delete('KeyA'); k.delete('KeyW'); k.add('KeyS'); }); await wait(3000);
  await ev(() => { const g = window.__game; g.input.keys.delete('KeyS'); if (g.vehicle && g.exitVehicle) g.exitVehicle(true); });
  await mark('shoot');
  await ev(() => { const g = window.__game, pl = g.player; pl.cur = 1; pl.owned[1] = true; if (pl.ammo && pl.ammo[1]) pl.ammo[1].clip = 30; g.input.fire = true; });
  await wait(5000);
  await ev(() => { window.__game.input.fire = false; window.__game.input.edges.nade++; }); await wait(4000);
  await mark('night-storm'); await ev(() => { window.__test.time(22.5); window.__test.weather('storm'); }); await wait(8000);
  await mark('menus');
  for (const k of ['KeyM', 'KeyM', 'ArrowUp', 'Escape', 'Tab', 'Tab', 'F1', 'Escape', 'Escape', 'Escape']) { await page.keyboard.press(k).catch(() => {}); await wait(900); }
  await mark('save'); await ev(() => ({ saved: window.__game.save() })); await wait(1500);
  await mark('far-jump');
  const far = await ev(async () => {
    const RG = window.__region, g = window.__game, pl = g.player; if (!RG || !RG.regionRoads) return { noRegion: true };
    let best = null; for (const r of RG.regionRoads()) { const i = r.x.length >> 1, d = Math.hypot(r.x[i] - pl.x, r.z[i] - pl.z); if (!best || d > best.d) best = { x: r.x[i], z: r.z[i], d }; }
    if (!best) return { noRoads: true };
    const t = performance.now(); await window.__test.arrive(best.x, best.z); return { km: +(best.d / 1000).toFixed(1), arriveMs: Math.round(performance.now() - t) };
  });
  await wait(10000);
  await mark('end');
  const errorsRing = await ev(() => (window.__game.errors || []).map((e) => ({ stage: e.stage, msg: String(e.msg).slice(0, 300), n: e.n })));
  const info = await ev(() => { const R = window.__game.eng.renderer; return { programs: R.info.programs ? R.info.programs.length : null, geometries: R.info.memory.geometries, textures: R.info.memory.textures, calls: R.info.render.calls, tris: R.info.render.triangles }; });
  const res = { bootMs, far, steps, errorsRing, info, frames: await frames(), messages: [...log.values()].sort((a, b) => a.kind.localeCompare(b.kind) || b.n - a.n) };
  fs.writeFileSync(out, JSON.stringify(res, null, 1));
  const byKind = {}; for (const r of res.messages) byKind[r.kind] = (byKind[r.kind] || 0) + r.n;
  console.log(JSON.stringify({ bootMs, far, byKind, unique: res.messages.length, errorsRing: errorsRing && errorsRing.length, info }));
  await browser.close();
})().catch((e) => { console.error('PROBE FAILED', e); process.exit(1); });
