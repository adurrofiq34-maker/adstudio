// Merender docs/panduan-lisensi/panduan-lisensi.html (desain v3 gaya stiker) menjadi PDF A4
// dist-guide/panduan-kode-lisensi-adstudio.pdf. Turunan dari build-guide-v2.mjs.
// Jalankan: node scripts/build-guide-lisensi.mjs  (tangkapan layar: npm run build && node scripts/capture-license-shots.mjs)
// Tambahkan --preview <folder> untuk menyimpan PNG tiap halaman.
import { readFileSync, writeFileSync, mkdirSync, cpSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const SUMBER = resolve('docs/panduan-lisensi/panduan-lisensi.html');
const FOLDER = resolve('dist-guide');
const HTML = resolve(FOLDER, 'panduan-kode-lisensi-adstudio.html');
const PDF = resolve(FOLDER, 'panduan-kode-lisensi-adstudio.pdf');

const versiPanduan = (/data-versi="([^"]+)"/.exec(readFileSync(SUMBER, 'utf8')) || [])[1];
const versiAplikasi = JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version;
if (versiPanduan !== versiAplikasi) {
  throw new Error(`Versi panduan (${versiPanduan || 'kosong'}) tidak sama dengan package.json (${versiAplikasi}).`);
}

mkdirSync(FOLDER, { recursive: true });
writeFileSync(HTML, readFileSync(SUMBER, 'utf8').replaceAll('./shots/', './shots-lisensi/'));
cpSync(resolve('docs/panduan-lisensi/shots'), resolve(FOLDER, 'shots-lisensi'), { recursive: true });
cpSync(resolve('static/fonts'), resolve(FOLDER, 'fonts'), { recursive: true });

const iPreview = process.argv.indexOf('--preview');
const folderPreview = iPreview > -1 ? resolve(process.argv[iPreview + 1]) : null;

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  const page = await browser.newPage();
  const galat = [];
  page.on('pageerror', e => galat.push(e.message));
  page.on('requestfailed', r => galat.push('gagal memuat ' + r.url()));
  await page.goto(pathToFileURL(HTML).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const cek = await page.evaluate(() => ({
    fraunces: [...document.fonts].some(f => f.family === 'Fraunces' && f.status === 'loaded'),
    jakarta: [...document.fonts].some(f => f.family === 'Plus Jakarta Sans' && f.status === 'loaded'),
    luber: [...document.querySelectorAll('.page')].map((p, i) => {
      const kaki = p.querySelector('.foot, .cover-foot');
      const isi = [...p.children].filter(c => c !== kaki);
      const bawah = Math.max(...isi.map(c => c.getBoundingClientRect().bottom));
      return bawah > kaki.getBoundingClientRect().top + 1 ? i + 1 : null;
    }).filter(Boolean),
    teksTerlarang: /\u2014/.test(document.body.innerText)
  }));
  if (!cek.fraunces || !cek.jakarta) throw new Error('Fonta lokal tidak termuat.');
  if (galat.length) throw new Error(galat.join('; '));
  if (cek.teksTerlarang) throw new Error('Ada em dash di panduan.');
  if (cek.luber.length) console.warn('Peringatan: isi menabrak kaki halaman di halaman', cek.luber.join(', '));

  await page.pdf({ path: PDF, preferCSSPageSize: true, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
  console.log(`Panduan siap: ${PDF} (${Math.round(statSync(PDF).size / 1024)} KB)`);

  if (folderPreview) {
    mkdirSync(folderPreview, { recursive: true });
    const halaman = await page.$$('.page');
    for (let i = 0; i < halaman.length; i++) {
      await halaman[i].screenshot({ path: resolve(folderPreview, `hal-${String(i + 1).padStart(2, '0')}.png`) });
    }
    console.log(`${halaman.length} pratinjau di ${folderPreview}`);
  }
} finally {
  await browser.close();
}
