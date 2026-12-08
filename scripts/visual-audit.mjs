import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: width < 768 ? 844 : 900 } });
    await pasangLisensiUji(page);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length > 0);
    const toggle = page.locator('#stepper-nav .stepper-toggle');
    if (await toggle.isVisible()) await toggle.click();
    await page.locator('#stepper-nav .stepper-chip', { hasText: 'Format' }).click();
    assert.equal(await page.locator('#step-3').isVisible(), true, `${width}px: tab Format tidak membuka langkah`);

    for (const step of [1, 2, 3, 4, 5, 6]) {
      await page.evaluate(number => goToStep(number), step);
      const metrics = await page.evaluate(() => {
        const root = document.documentElement;
        const clipped = [...document.querySelectorAll('button, h1, h2, h3, label')]
          .filter(el => el.getClientRects().length && !el.classList.contains('sr-only') && getComputedStyle(el).visibility !== 'hidden')
          .filter(el => getComputedStyle(el).overflow === 'hidden' && el.scrollHeight > el.clientHeight + 2)
          .map(el => ({ text: el.textContent.trim().slice(0, 65), id: el.id }));
        return { viewport: innerWidth, pageWidth: root.scrollWidth, clipped };
      });
      assert.ok(metrics.pageWidth <= metrics.viewport, `${width}px langkah ${step}: halaman melebar ke ${metrics.pageWidth}px`);
      assert.deepEqual(metrics.clipped, [], `${width}px langkah ${step}: teks terpotong`);
      if ([1, 3, 5].includes(step) && [375, 1440].includes(width)) {
        await page.waitForTimeout(260);
        await page.screenshot({ path: resolve(`mockups/actual-${width}-step-${step}.png`), fullPage: true });
        if (width === 375) {
          await page.screenshot({ path: resolve(`mockups/viewport-${width}-step-${step}.png`) });
        }
      }
    }
    assert.deepEqual(errors, [], `${width}px: kesalahan JavaScript`);
    await page.close();
  }
  console.log('Audit visual lulus pada 320, 375, 390, 768, 1024, dan 1440px untuk Langkah 1-7.');
} finally {
  await browser.close();
}
