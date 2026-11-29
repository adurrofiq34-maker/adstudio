import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const checkout = 'https://stackdevv.myscalev.com/p/studio-video-realistis';
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const page = await browser.newPage({ viewport });
    if (viewport.width === 1440) await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(resolve('dist/index.html')).href, { waitUntil: 'domcontentloaded' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `landing melebar di ${viewport.width}px`);
    assert.deepEqual(errors, [], `galat halaman di ${viewport.width}px`);
    await page.locator('#galeri').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.gallery img')].every(img => img.complete && img.naturalWidth > 0));
    const posters = await page.locator('.gallery img').evaluateAll(images => images.map(img => ({ width: img.clientWidth, height: img.clientHeight })));
    assert.equal(posters.length, 3, 'tiga thumbnail demo tersedia');
    assert.ok(posters.every(img => Math.abs(img.width / img.height - 0.8) < 0.01), 'thumbnail mempertahankan rasio 4:5');
    assert.equal(await page.locator('.demo-label').count(), 3, 'setiap thumbnail ditandai sebagai demo');
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    if (viewport.width === 375) await page.waitForFunction(() => document.getElementById('sticky-cta').getAttribute('aria-hidden') === 'true');
    assert.equal(await page.locator('.hero-demo').getAttribute('href'), './studio/', 'tautan contoh menuju aplikasi');
    if (viewport.width === 1440) assert.equal(await page.locator('.hero-copy').evaluate(el => getComputedStyle(el).animationName), 'none', 'reduced motion menonaktifkan animasi masuk');
    const links = await page.locator('[data-checkout]').evaluateAll(elements => elements.map(element => element.href));
    assert.ok(links.length > 0 && links.every(href => href === checkout), `tautan checkout di ${viewport.width}px`);
    for (let scene = 1; scene <= 4; scene++) {
      await page.locator(`[data-scene="${scene - 1}"]`).click();
      await page.waitForFunction(expected => document.getElementById('scene-num').textContent === expected, String(scene).padStart(2, '0'));
      assert.equal(await page.locator(`[data-scene="${scene - 1}"]`).getAttribute('aria-pressed'), 'true', `adegan ${scene} aktif`);
    }
    const video = page.locator('#example-video');
    assert.equal(await video.getAttribute('preload'), 'none', 'video tidak dimuat otomatis seluruhnya');
    assert.equal(await video.getAttribute('muted'), '', 'video tanpa suara');
    assert.equal(await video.getAttribute('playsinline'), '', 'video tetap di bingkai HP');
    assert.equal(await video.getAttribute('loop'), '', 'video berulang');
    assert.equal(await video.getAttribute('autoplay'), null, 'tidak ada atribut autoplay');
    if (!existsSync(resolve('landing-page/media/contoh-1.mp4'))) {
      assert.equal(await page.locator('#phone-screen').evaluate(element => element.classList.contains('has-video')), false, 'storyboard tampil saat video belum tersedia');
      assert.equal(await page.locator('#scene-tabs').isVisible(), true, 'tombol adegan tetap tampil');
    }
    if (viewport.width === 375) {
      await page.evaluate(() => window.scrollTo(0, document.querySelector('.hero').getBoundingClientRect().bottom + window.scrollY + 100));
      await page.waitForFunction(() => document.getElementById('sticky-cta').classList.contains('is-visible'));
      assert.equal(await page.locator('#sticky-cta').getAttribute('aria-hidden'), 'false', 'CTA melayang tampil setelah hero');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'CTA tidak menambah scroll horizontal');
    }
    if (viewport.width === 1440) {
      await page.evaluate(() => {
        window.videoPlayAttempted = false;
        document.getElementById('example-video').play = () => { window.videoPlayAttempted = true; return Promise.resolve(); };
        document.getElementById('example-video').dispatchEvent(new Event('loadedmetadata'));
      });
      assert.equal(await page.locator('#phone-screen').evaluate(element => element.classList.contains('has-video')), true, 'video mengambil tempat storyboard bila siap');
      assert.equal(await page.locator('#scene-tabs').isHidden(), true, 'tombol adegan tersembunyi saat video tampil');
      assert.equal(await page.evaluate(() => window.videoPlayAttempted), false, 'reduced motion tidak memutar video otomatis');
    }
    assert.deepEqual(errors, [], `tidak ada pageerror di ${viewport.width}px`);
    await page.close();
  }
  console.log('Landing smoke lulus: 375px dan 1440px tanpa scroll horizontal/pageerror, adegan 01-04, CTA melayang, tautan checkout.');
} finally {
  await browser.close();
}
