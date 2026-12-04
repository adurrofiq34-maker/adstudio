// Membuat foto produk untuk Scalev dari docs/produk/foto-produk.html.
// Jalankan: node scripts/build-product-photos.mjs  ->  dist-produk/foto-0N.jpg (1200x1200)
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const ASET = resolve('docs/produk/aset');
const KELUAR = resolve('dist-produk');
mkdirSync(ASET, { recursive: true });
mkdirSync(KELUAR, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  const page = await browser.newPage({ viewport: { width: 1300, height: 1300 } });

  // Ambil 4 cuplikan dari video hasil asli bila belum ada.
  const waktu = [1.5, 9.5, 17.5, 26];
  if (waktu.some((_, i) => !existsSync(resolve(ASET, `adegan-${i + 1}.jpg`)))) {
    // Kanvas dari file:// selalu "tainted", jadi ambil cuplikan dengan screenshot elemen video.
    const vp = await browser.newPage({ viewport: { width: 720, height: 1280 } });
    await vp.goto(pathToFileURL(resolve('landing-page/media/video-hasil-1.mp4')).href);
    await vp.waitForFunction(() => document.querySelector('video')?.readyState >= 2, null, { timeout: 15000 });
    await vp.addStyleTag({ content: 'body{margin:0;background:#000}video{width:720px!important;height:1280px!important;max-width:none!important;max-height:none!important;position:fixed;inset:0}' });
    for (let i = 0; i < waktu.length; i++) {
      await vp.evaluate(t => new Promise(ok => {
        const v = document.querySelector('video');
        v.pause(); v.controls = false;
        v.addEventListener('seeked', () => requestAnimationFrame(() => requestAnimationFrame(ok)), { once: true });
        v.currentTime = t;
      }), waktu[i]);
      await vp.locator('video').screenshot({ path: resolve(ASET, `adegan-${i + 1}.jpg`), type: 'jpeg', quality: 90 });
    }
    await vp.close();
  }

  const galat = [];
  page.on('requestfailed', r => galat.push('gagal memuat ' + r.url()));
  await page.goto(pathToFileURL(resolve('docs/produk/foto-produk.html')).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  if (galat.length) throw new Error(galat.join('; '));
  if (await page.evaluate(() => /\u2014/.test(document.body.innerText))) throw new Error('Ada em dash.');
  // Jumlah halaman yang disebut di foto harus sama dengan PDF panduan terakhir (npm run guide).
  const pdf = resolve('dist-guide/panduan-adstudio.pdf');
  if (existsSync(pdf)) {
    const halamanPdf = (readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
    const disebut = Number((await page.evaluate(() => document.body.innerText)).match(/Panduan PDF (\d+) halaman/)?.[1]);
    if (disebut !== halamanPdf) throw new Error(`Foto menyebut panduan ${disebut} halaman, padahal PDF ${halamanPdf} halaman.`);
  }

  const foto = await page.$$('.photo');
  for (let i = 0; i < foto.length; i++) {
    const jalur = resolve(KELUAR, `foto-0${i + 1}.jpg`);
    await foto[i].screenshot({ path: jalur, type: 'jpeg', quality: 90 });
    console.log(jalur, Math.round(statSync(jalur).size / 1024) + ' KB');
  }
} finally {
  await browser.close();
}
