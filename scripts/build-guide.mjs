// Merender docs/panduan-pembeli.md menjadi PDF A4 bergaya editorial.
// Jalankan: npm run guide
import { readFileSync, mkdirSync, existsSync, cpSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { chromium } from 'playwright-core';

const SUMBER = 'docs/panduan-pembeli.md';
const KELUARAN = 'dist-guide/panduan-studio-video-realistis.pdf';

function escapeHtml(teks) {
  return String(teks).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function inline(teks) {
  return escapeHtml(teks)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2">$1</a>');
}

// Parser markdown sederhana: judul, paragraf, daftar, penekanan, dan kode sebaris.
function keHtml(markdown) {
  const baris = markdown.replace(/\r\n/g, '\n').split('\n');
  const keluaran = [];
  let daftar = null;
  let paragraf = [];

  const tutupParagraf = () => {
    if (paragraf.length) {
      keluaran.push(`<p>${inline(paragraf.join(' '))}</p>`);
      paragraf = [];
    }
  };
  const tutupDaftar = () => {
    if (daftar) {
      keluaran.push(`</${daftar}>`);
      daftar = null;
    }
  };

  for (const mentah of baris) {
    const teks = mentah.trim();
    if (!teks) {
      tutupParagraf();
      tutupDaftar();
      continue;
    }
    const judul = /^(#{1,3})\s+(.*)$/.exec(teks);
    if (judul) {
      tutupParagraf();
      tutupDaftar();
      const level = judul[1].length;
      keluaran.push(`<h${level}>${inline(judul[2])}</h${level}>`);
      continue;
    }
    if (teks === '---') {
      tutupParagraf();
      tutupDaftar();
      keluaran.push('<hr>');
      continue;
    }
    const butir = /^[-*]\s+(.*)$/.exec(teks);
    const nomor = /^\d+[.)]\s+(.*)$/.exec(teks);
    if (butir || nomor) {
      tutupParagraf();
      const jenis = butir ? 'ul' : 'ol';
      if (daftar !== jenis) {
        tutupDaftar();
        keluaran.push(`<${jenis}>`);
        daftar = jenis;
      }
      keluaran.push(`<li>${inline((butir || nomor)[1])}</li>`);
      continue;
    }
    if (daftar) tutupDaftar();
    paragraf.push(teks);
  }
  tutupParagraf();
  tutupDaftar();
  return keluaran.join('\n');
}

function gaya() {
  return `
    @font-face { font-family: Fraunces; font-style: normal; font-weight: 500 700; font-display: swap; src: url('./fonts/fraunces-latin.woff2') format('woff2'); }
    @font-face { font-family: 'Plus Jakarta Sans'; font-style: normal; font-weight: 400 700; font-display: swap; src: url('./fonts/plus-jakarta-sans-latin.woff2') format('woff2'); }
    @page { size: A4; margin: 20mm 18mm 18mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; }
    body {
      background: #F7F5EE;
      color: #181815;
      font-family: "Plus Jakarta Sans", system-ui, sans-serif;
      font-size: 10.5pt;
      line-height: 1.62;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .halaman { max-width: 100%; }
    h1, h2, h3 { font-family: Fraunces, Georgia, serif; font-weight: 700; letter-spacing: -0.03em; margin: 0; }
    h1 { font-size: 30pt; line-height: 1.1; }
    h2 { font-size: 16.5pt; line-height: 1.25; margin: 20pt 0 7pt; padding-top: 9pt; border-top: 1.5pt solid #D3F94F; break-after: avoid; }
    h3 { font-size: 13pt; margin: 14pt 0 5pt; break-after: avoid; }
    p { margin: 0 0 8pt; }
    strong { font-weight: 700; }
    code {
      font-family: "SFMono-Regular", Consolas, monospace;
      font-size: 9.5pt;
      background: #ECE8DC;
      border-radius: 3pt;
      padding: 0.5pt 2.5pt;
      margin: 0 -1pt;
    }
    ol, ul { margin: 0 0 9pt; padding-left: 16pt; }
    li { margin-bottom: 3.5pt; }
    a { color: #181815; text-decoration: underline; text-underline-offset: 2pt; }
    hr { border: 0; border-top: 0.8pt solid #D9D4C6; margin: 12pt 0; }

    .sampul { height: 245mm; display: flex; flex-direction: column; justify-content: space-between; break-after: page; }
    .sampul-atas { display: flex; align-items: center; gap: 8pt; font-size: 9.5pt; color: #4A4A44; }
    .sampul-tanda { width: 22pt; height: 22pt; border-radius: 6pt; background: #D3F94F; border: 1.2pt solid #181815; display: grid; place-items: center; font-family: Fraunces, serif; font-weight: 700; font-size: 12pt; }
    .sampul-tengah h1 { max-width: 135mm; }
    .sampul-intro { margin-top: 12pt; max-width: 120mm; font-size: 11pt; color: #3A3A35; }
    .sampul-kaki { border-top: 0.8pt solid #D9D4C6; padding-top: 8pt; font-size: 9pt; color: #4A4A44; display: flex; justify-content: space-between; gap: 12pt; }
    .versi { font-weight: 700; }
  `;
}

const markdown = readFileSync(resolve(SUMBER), 'utf8');
const potongan = markdown.replace(/\r\n/g, '\n').split(/\n(?=## )/);
const kepala = potongan.shift();
const sisa = potongan.join('\n');

const judul = (/^#\s+(.*)$/m.exec(kepala) || [null, 'Panduan pembeli'])[1].trim();
const versi = (/^Versi\s+([^\n,]+)/m.exec(kepala) || [null, ''])[1].trim();

const versiAplikasi = JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version;
if (versi !== versiAplikasi) {
  throw new Error(`Versi di ${SUMBER} (${versi || 'kosong'}) tidak sama dengan package.json (${versiAplikasi}). Samakan dulu supaya pembeli tidak membaca versi yang salah.`);
}
const introKepala = kepala.replace(/^#\s+.*$/m, '').replace(/^Versi[^\n]*$/m, '').trim();

const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>${escapeHtml(judul)}</title>
<style>${gaya()}</style>
</head>
<body>
<div class="halaman">
  <section class="sampul">
    <div class="sampul-atas">
      <span class="sampul-tanda">ad</span>
      <span>adstudio, meja kerja iklan video</span>
    </div>
    <div class="sampul-tengah">
      <h1>${escapeHtml(judul)}</h1>
      <div class="sampul-intro">${keHtml(introKepala)}</div>
    </div>
    <div class="sampul-kaki">
      <span class="versi">Versi ${escapeHtml(versi)}</span>
      <span>contact@stackdevv.com</span>
    </div>
  </section>
  ${keHtml(sisa)}
</div>
</body>
</html>`;

const tujuanHtml = resolve('dist-guide/panduan-studio-video-realistis.html');
mkdirSync(dirname(tujuanHtml), { recursive: true });
cpSync(resolve('static/fonts'), resolve('dist-guide/fonts'), { recursive: true });
const { writeFileSync } = await import('node:fs');
writeFileSync(tujuanHtml, html, 'utf8');

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  const page = await browser.newPage();
  const galat = [];
  page.on('pageerror', e => galat.push(e.message));
  await page.goto(`file://${tujuanHtml.replace(/\\/g, '/')}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  const hurufSiap = await page.evaluate(() => ({
    fraunces: [...document.fonts].some(font => font.family === 'Fraunces' && font.status === 'loaded'),
    jakarta: [...document.fonts].some(font => font.family === 'Plus Jakarta Sans' && font.status === 'loaded')
  }));
  if (!hurufSiap.fraunces || !hurufSiap.jakarta) {
    throw new Error(`Fonta lokal tidak termuat (Fraunces: ${hurufSiap.fraunces}, Plus Jakarta Sans: ${hurufSiap.jakarta}).`);
  }
  if (galat.length) throw new Error('Galat di halaman panduan: ' + galat.join('; '));

  mkdirSync(dirname(resolve(KELUARAN)), { recursive: true });
  await page.pdf({
    path: resolve(KELUARAN),
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<div></div>',
    footerTemplate: `<div style="width:100%;padding:0 18mm;font-family:'Plus Jakarta Sans',sans-serif;font-size:8pt;color:#6B6B63;display:flex;justify-content:space-between;">
      <span>Studio Video Realistis, panduan pembeli</span>
      <span>Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></span>
    </div>`,
    margin: { top: '20mm', bottom: '18mm', left: '18mm', right: '18mm' }
  });

  if (!existsSync(resolve(KELUARAN))) throw new Error('PDF tidak terbentuk.');
  const { statSync } = await import('node:fs');
  console.log(`Panduan siap: ${KELUARAN} (${statSync(resolve(KELUARAN)).size} byte)`);
} finally {
  await browser.close();
}
