import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const checkout = 'https://stackdevv.myscalev.com/p/studio-video-realistis';
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(resolve('landing-page/index.html')).href, { waitUntil: 'domcontentloaded' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `landing melebar di ${viewport.width}px`);
    assert.deepEqual(errors, [], `galat halaman di ${viewport.width}px`);
    const links = await page.locator('[data-checkout]').evaluateAll(elements => elements.map(element => element.href));
    assert.ok(links.length > 0 && links.every(href => href === checkout), `tautan checkout di ${viewport.width}px`);
    for (let scene = 1; scene <= 4; scene++) {
      await page.locator(`[data-scene="${scene - 1}"]`).click();
      await page.waitForFunction(expected => document.getElementById('scene-num').textContent === expected, String(scene).padStart(2, '0'));
      assert.equal(await page.locator(`[data-scene="${scene - 1}"]`).getAttribute('aria-pressed'), 'true', `adegan ${scene} aktif`);
    }
    if (viewport.width === 375) {
      await page.evaluate(() => window.scrollTo(0, document.querySelector('.hero').getBoundingClientRect().bottom + window.scrollY + 100));
      await page.waitForFunction(() => document.getElementById('sticky-cta').classList.contains('is-visible'));
      assert.equal(await page.locator('#sticky-cta').getAttribute('aria-hidden'), 'false', 'CTA melayang tampil setelah hero');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'CTA tidak menambah scroll horizontal');
    }
    assert.deepEqual(errors, [], `tidak ada pageerror di ${viewport.width}px`);
    await page.close();
  }
  console.log('Landing smoke lulus: 375px dan 1440px tanpa scroll horizontal/pageerror, adegan 01-04, CTA melayang, tautan checkout.');
} finally {
  await browser.close();
}
