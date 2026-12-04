import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(resolve('branding/social-card.html')).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve('static/og-image.png') });

  const svg = await readFile(resolve('branding/adstudio-app-icon.svg'), 'utf8');
  await page.setViewportSize({ width: 180, height: 180 });
  await page.setContent(`<style>html,body{width:180px;height:180px;margin:0}img{width:180px;height:180px;display:block}</style><img alt="" src="data:image/svg+xml,${encodeURIComponent(svg)}">`);
  await page.screenshot({ path: resolve('static/apple-touch-icon.png'), omitBackground: true });
} finally {
  await browser.close();
}
