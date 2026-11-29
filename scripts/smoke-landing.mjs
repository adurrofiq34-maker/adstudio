import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const checkout = 'https://stackdevv.myscalev.com/p/studio-video-realistis';
const target = resolve(process.env.LANDING_PATH || 'dist/index.html');
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const page = await browser.newPage({ viewport });
    if (viewport.width === 1440) await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(target).href, { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `landing melebar di ${viewport.width}px`);
    assert.deepEqual(errors, [], `galat halaman di ${viewport.width}px`);

    // Galeri hasil video: 3 kartu 9:16 berlabel demo selama belum ada klip asli
    await page.locator('#galeri').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.vid img')].every(img => img.complete && img.naturalWidth > 0));
    const frames = await page.locator('.vid-frame').evaluateAll(els => els.map(el => el.clientWidth / el.clientHeight));
    assert.equal(frames.length, 3, 'tiga kartu galeri tersedia');
    assert.ok(frames.every(r => Math.abs(r - 9 / 16) < 0.02), 'bingkai galeri berasio 9:16');
    const labels = await page.locator('.vid-status').allTextContents();
    const realVideos = await page.locator('.vid video').count();
    assert.equal(labels.filter(t => t === 'Foto demo').length, 3 - realVideos, 'kartu tanpa video ditandai sebagai foto demo');

    // Satu tombol lime di hero
    assert.equal(await page.locator('.hero .btn-lime').count(), 1, 'hero hanya punya satu tombol lime');
    assert.equal(await page.locator('.top .btn-lime').count(), 0, 'header tidak memakai tombol lime');
    assert.equal(await page.locator('.hero a[href="./studio/"]').count() > 0, true, 'tautan coba gratis menuju aplikasi');
    if (viewport.width === 1440) assert.equal(await page.locator('.hero-copy').evaluate(el => getComputedStyle(el).animationName), 'none', 'reduced motion menonaktifkan animasi masuk');

    const links = await page.locator('[data-checkout]').evaluateAll(elements => elements.map(element => element.href));
    assert.ok(links.length > 0 && links.every(href => href === checkout), `tautan checkout di ${viewport.width}px`);
    assert.equal(await page.locator('.chip').count(), 18, '18 format konten tampil');
    assert.equal(await page.locator('.scene').count(), 4, 'empat lembar adegan contoh');

    if (viewport.width === 375) {
      // HP: satu adegan per layar lewat tombol 01 sampai 04
      for (let scene = 1; scene <= 4; scene++) {
        await page.locator(`[data-scene="${scene - 1}"]`).click();
        assert.equal(await page.locator(`[data-scene="${scene - 1}"]`).getAttribute('aria-pressed'), 'true', `adegan ${scene} aktif`);
        assert.equal(await page.locator('.scene:visible').count(), 1, 'hanya satu adegan tampil di HP');
        assert.equal(await page.locator(`#scene-${scene - 1}`).isVisible(), true, `adegan ${scene} tampil`);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => document.getElementById('sticky-cta').getAttribute('aria-hidden') === 'true');
      await page.evaluate(() => window.scrollTo(0, document.querySelector('.hero').getBoundingClientRect().bottom + window.scrollY + 100));
      await page.waitForFunction(() => document.getElementById('sticky-cta').classList.contains('is-visible'));
      await page.evaluate(() => document.getElementById('penutup').scrollIntoView());
      await page.waitForFunction(() => !document.getElementById('sticky-cta').classList.contains('is-visible'));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'CTA tidak menambah scroll horizontal');
      const small = await page.locator('a,button,summary').evaluateAll(els => els.filter(el => { const r = el.getBoundingClientRect(); return r.width && r.height < 44; }).length);
      assert.equal(small, 0, 'semua target sentuh minimal 44px');
    } else {
      assert.equal(await page.locator('.scene:visible').count(), 4, 'desktop menampilkan empat adegan');
      assert.equal(await page.locator('.scene-tabs').isHidden(), true, 'tombol adegan tersembunyi di desktop');
    }
    assert.deepEqual(errors, [], `tidak ada pageerror di ${viewport.width}px`);
    await page.close();
  }
  console.log('Landing smoke lulus: 375px dan 1440px tanpa scroll horizontal/pageerror, galeri 9:16, 18 format, adegan 01-04, CTA melayang, tautan checkout.');
} finally {
  await browser.close();
}
