// Mengambil tangkapan layar aplikasi untuk PDF panduan pembeli.
// Jalankan setelah `npm run build`: node scripts/capture-guide-shots.mjs
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const TUJUAN = resolve('docs/panduan/shots');
mkdirSync(TUJUAN, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

async function buka(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof imageDb !== 'undefined' && imageDb && projects.length >= 1);
  await page.evaluate(() => document.fonts.ready);
  // Sembunyikan penanda yang tidak relevan untuk panduan.
  await page.addStyleTag({ content: '#toast-container,#backup-reminder{display:none!important}' });
  return page;
}

// sasaran (opsional): selector yang digulir ke tengah layar, misalnya kartu adegan.
async function potret(page, nama, siapkan, sasaran) {
  await page.evaluate(siapkan);
  await page.waitForTimeout(450);
  await page.evaluate(() => window.scrollTo(0, 0));
  if (sasaran) await page.evaluate(sel => document.querySelector(sel)?.scrollIntoView({ block: 'center' }), sasaran);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${TUJUAN}/${nama}.png` });
  console.log('ok', nama);
}

try {
  const desk = await buka({ width: 1280, height: 820 });
  await potret(desk, 'langkah-1', () => goToStep(1));
  await potret(desk, 'langkah-2', () => goToStep(2));
  await potret(desk, 'langkah-3', () => goToStep(3));
  await potret(desk, 'langkah-4', () => goToStep(5));
  await potret(desk, 'langkah-5', () => goToStep(6), '[data-engine-prompt-note="0"]');
  await potret(desk, 'langkah-6', () => goToStep(7));
  await potret(desk, 'pengaturan-api', () => { goToStep(1); openApiSettings(); });
  await desk.keyboard.press('Escape');
  await potret(desk, 'proyek-tersimpan', () => toggleProjectsDrawer());

  const hp = await buka({ width: 375, height: 760 });
  await potret(hp, 'hp-langkah-1', () => goToStep(1));
  await potret(hp, 'hp-langkah-5', () => goToStep(6));
  await potret(hp, 'hp-langkah-6', () => goToStep(7));
} finally {
  await browser.close();
}
