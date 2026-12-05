import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const checkout = 'https://stackdevv.myscalev.com/p/studio-video-realistis';
const target = resolve(process.env.LANDING_PATH || 'dist/index.html');

// Setiap file media harus di bawah batas 25 MB per file Cloudflare Pages
const video = resolve(dirname(target), 'media/video-hasil-1.mp4');
assert.ok(existsSync(video), 'video hasil tersedia');
assert.ok(statSync(video).size < 25 * 1024 * 1024, 'video hasil di bawah 25 MB');
const preview = resolve(dirname(target), 'media/video-hasil-1-pratinjau.mp4');
assert.ok(existsSync(preview), 'pratinjau montase tersedia');
assert.ok(statSync(preview).size < 3 * 1024 * 1024, 'pratinjau montase di bawah 3 MB');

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

    // Istilah karakter, bukan pemeran
    assert.equal(await page.evaluate(() => /pemeran/i.test(document.body.innerText)), false, 'tidak ada istilah pemeran');

    // Hero: satu tombol lime, header tanpa lime
    assert.equal(await page.locator('.hero .btn-lime').count(), 1, 'hero hanya punya satu tombol lime');
    assert.equal(await page.locator('.top .btn-lime').count(), 0, 'header tidak memakai tombol lime');
    if (viewport.width === 1440) assert.equal(await page.locator('.hero-copy').evaluate(el => getComputedStyle(el).animationName), 'none', 'reduced motion menonaktifkan animasi masuk');

    // Galeri bukti: 4 bingkai 9:16, 1 video asli, 3 foto demo berlabel
    await page.locator('#contoh').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.clip img')].every(img => img.complete && img.naturalWidth > 0));
    const ratios = await page.locator('.clip-frame').evaluateAll(els => els.map(el => el.clientWidth / el.clientHeight));
    assert.equal(ratios.length, 4, 'empat bingkai galeri');
    assert.ok(ratios.every(r => Math.abs(r - 9 / 16) < 0.02), 'bingkai galeri berasio 9:16');
    const labels = await page.locator('.tag-status').allTextContents();
    assert.equal(labels.filter(t => t === 'Video asli').length, 1, 'satu klip berlabel video asli');
    assert.equal(labels.filter(t => t === 'Foto demo').length, 3, 'tiga foto demo berlabel');
    // Pratinjau tanpa suara: berputar saat terlihat, tidak dimuat bila "kurangi gerakan"
    const pv = page.locator('.clip.real video.preview');
    assert.equal(await pv.evaluate(v => v.muted && v.loop && v.playsInline), true, 'pratinjau tanpa suara dan berulang');
    if (viewport.width === 375) {
      await page.waitForFunction(() => { const v = document.querySelector('.clip.real video.preview'); return v && v.src.endsWith('video-hasil-1-pratinjau.mp4'); });
    } else {
      await page.waitForTimeout(300);
      assert.equal(await pv.getAttribute('src'), null, 'reduced motion tidak memuat pratinjau');
    }
    assert.ok((await page.locator('.clip.real .hint').textContent()).includes('suara'), 'ada petunjuk ketuk untuk suara');
    await page.locator('.clip.real .play').click();
    assert.equal(await page.locator('.clip.real video.preview').count(), 0, 'pratinjau diganti video lengkap');
    const src = await page.locator('.clip.real video').getAttribute('src');
    assert.equal(src, './media/video-hasil-1.mp4', 'tombol putar memasang video asli');

    const links = await page.locator('[data-checkout]').evaluateAll(elements => elements.map(element => element.href));
    assert.ok(links.length > 0 && links.every(href => href === checkout), `tautan checkout di ${viewport.width}px`);
    assert.equal(await page.locator('.fmts li').count(), 24, '24 format konten tampil');
    assert.equal(await page.locator('.faq details').count(), 12, 'dua belas pertanyaan FAQ');
    assert.ok((await page.locator('.faq summary').allTextContents()).some(t => t.includes('Berapa panjang video')), 'FAQ durasi tersedia');

    if (viewport.width === 375) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => document.getElementById('sticky-cta').getAttribute('aria-hidden') === 'true');
      await page.evaluate(() => window.scrollTo(0, document.querySelector('.hero').getBoundingClientRect().bottom + window.scrollY + 100));
      await page.waitForFunction(() => document.getElementById('sticky-cta').classList.contains('is-visible'));
      await page.evaluate(() => document.getElementById('penutup').scrollIntoView());
      await page.waitForFunction(() => !document.getElementById('sticky-cta').classList.contains('is-visible'));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'bilah harga tidak menambah scroll horizontal');
      const small = await page.locator('a,button,summary').evaluateAll(els => els.filter(el => { const r = el.getBoundingClientRect(); return r.width && r.height < 44 && !el.closest('.footer-note,.facts'); }).map(el => el.textContent.trim()));
      assert.deepEqual(small, [], 'semua target sentuh minimal 44px');
    }
    assert.deepEqual(errors, [], `tidak ada pageerror di ${viewport.width}px`);
    await page.close();
  }
  console.log('Landing smoke lulus: 375px dan 1440px tanpa scroll horizontal/pageerror, istilah karakter, galeri 9:16 dengan video asli, 24 format, 12 FAQ, bilah harga, tautan checkout.');
} finally {
  await browser.close();
}
