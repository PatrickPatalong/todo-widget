#!/usr/bin/env node
// Deck-Capture: rendert jede Slide-HTML in exakt 1280x720 und schießt
// pro Step ein sauberes PNG (clip auf #cap), ohne Weißraum.
//
// Aufruf: node capture_deck.mjs <slide.html> [--out dir] [--maxstep N]
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

function parseArgs(argv) {
  const args = { out: 'screenshots', maxstep: null };
  const pos = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i];
    else if (a === '--maxstep') args.maxstep = Number(argv[++i]);
    else pos.push(a);
  }
  args.file = pos[0];
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const absFile = path.resolve(args.file);
  if (!existsSync(absFile)) { console.error('Nicht gefunden: ' + absFile); process.exit(1); }
  const url = pathToFileURL(absFile).href;
  const base = path.basename(absFile).replace(/\.html?$/i, '');
  await mkdir(args.out, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });

  // maxStep aus DOM ableiten, falls nicht übergeben
  let maxStep = args.maxstep;
  if (maxStep == null) {
    maxStep = await page.evaluate(() => {
      let m = 0;
      document.querySelectorAll('[data-step]').forEach(function (el) {
        m = Math.max(m, Number(el.getAttribute('data-step')) || 0);
      });
      return m;
    });
  }

  const results = [];
  for (let n = 0; n <= maxStep; n++) {
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(function (step) {
      if (window.__show) window.__show(step);
      // Falls die Slide eigene Szenen mit evals definiert (z.B. Track-Fill),
      // die zum Step passende Szene ausführen.
      if (Array.isArray(window.__dashboardScenes)) {
        var sc = window.__dashboardScenes.find(function (s) { return s.name === 'step' + step; });
        if (sc && sc.actions) {
          sc.actions.forEach(function (a) {
            if (a.eval) { try { eval(a.eval); } catch (e) {} }
          });
        }
      }
    }, n);
    await page.waitForTimeout(200);
    const cap = await page.$('#cap');
    const outPath = path.join(args.out, `${base}--step${n}.png`);
    if (cap) {
      await cap.screenshot({ path: outPath });
    } else {
      await page.screenshot({ path: outPath, clip: { x: 0, y: 0, width: 1280, height: 720 } });
    }
    results.push(outPath);
    console.log('✓ step' + n + ' → ' + outPath);
  }

  await browser.close();
  console.log('\n' + results.length + ' PNG(s) in ' + path.resolve(args.out));
}

main().catch(function (err) { console.error(err); process.exit(1); });
