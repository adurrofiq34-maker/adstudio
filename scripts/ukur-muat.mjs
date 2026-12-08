// Ukur waktu muat studio seperti di HP, dari mesin ini (simulasi, bukan HP sungguhan).
//
//   npm run build && npm run ukur-muat            5 kali tiap kondisi (bawaan)
//   node scripts/ukur-muat.mjs 3                  jumlah ulangan lain
//
// Cara kerja:
// - Server lokal menyajikan dist/ dengan brotli dan header yang meniru situs live
//   (dicek dengan curl 8 Des 2026): HTML studio "no-cache" tanpa ETag, jadi selalu diunduh
//   utuh; CSS dan fonta "max-age=14400" dengan ETag. /api/lisensi/status dijawab "aktif".
// - Chrome meniru HP: layar 375x812, CPU diperlambat 4x, jaringan 4G lambat dan 4G cepat.
// - Buka dingin: profil browser baru (cache dan data kosong, proyek contoh Scripta dibuat).
//   Buka ulang: profil yang sama setelah sekali dibuka (cache dan proyek sudah ada).
// - Siap pakai = data proyek sudah terbaca (imageDb dan projects terisi), patokan yang sama
//   dengan scripts/smoke.mjs.
// Hasil: docs/ukur-muat/hasil-<tanggal>.md dan .json. Tidak masuk npm test karena angka
// waktu naik turun antar-run.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { cpus, totalmem } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { brotliCompressSync, constants as zlib } from 'node:zlib';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const ULANGAN = Math.max(1, Number(process.argv[2]) || 5);
const DIST = resolve('dist');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const CPU_LAMBAT = 4;
// Profil jaringan: angka 4G lambat sama dengan profil HP bawaan Lighthouse.
const JARINGAN = [
  { nama: '4G lambat', rtt: 150, turunKbps: 1600, naikKbps: 750 },
  { nama: '4G cepat', rtt: 40, turunKbps: 9000, naikKbps: 1500 }
];
const UA_HP = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

if (!existsSync(join(DIST, 'studio/index.html'))) {
  console.error('dist/ belum ada. Jalankan npm run build dulu.');
  process.exit(1);
}

// ---- Server lokal ----------------------------------------------------------
const TIPE = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json'
};
const KOMPRES = new Set(['.html', '.css', '.js', '.svg', '.json']);
const CSP = readFileSync(join(DIST, '_headers'), 'utf8').match(/Content-Security-Policy: (.+)/)[1];
const tembolok = new Map();

function berkas(path) {
  if (!tembolok.has(path)) {
    const mentah = readFileSync(path);
    const ext = extname(path);
    const isi = KOMPRES.has(ext) ? brotliCompressSync(mentah, { params: { [zlib.BROTLI_PARAM_QUALITY]: 11 } }) : mentah;
    tembolok.set(path, { isi, ext, br: KOMPRES.has(ext), etag: `"${createHash('md5').update(mentah).digest('hex')}"` });
  }
  return tembolok.get(path);
}

const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://lokal');
  if (url.pathname === '/api/lisensi/status') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ status: 'aktif' }));
  }
  let path = normalize(join(DIST, decodeURIComponent(url.pathname)));
  if (!path.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
  if (!existsSync(path)) { res.writeHead(404); return res.end(); }
  const f = berkas(path);
  const html = f.ext === '.html';
  const kepala = { 'Content-Type': TIPE[f.ext] || 'application/octet-stream', 'Content-Security-Policy': CSP };
  if (html) kepala['Cache-Control'] = 'no-cache';
  else { kepala['Cache-Control'] = 'max-age=14400'; kepala.ETag = f.etag; }
  if (!html && req.headers['if-none-match'] === f.etag) { res.writeHead(304, kepala); return res.end(); }
  if (f.br) { kepala['Content-Encoding'] = 'br'; kepala.Vary = 'accept-encoding'; }
  res.writeHead(200, kepala);
  res.end(f.isi);
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const ALAMAT = `http://127.0.0.1:${server.address().port}/studio/`;

// ---- Pengukuran di halaman -------------------------------------------------
// Dipasang sebelum skrip studio jalan: catat long task dan LCP, lalu tandai saat data siap.
function pemantau() {
  window.__ukur = { longtask: [], lcp: 0, siap: 0 };
  try {
    new PerformanceObserver(list => { for (const e of list.getEntries()) window.__ukur.longtask.push(e.duration); }).observe({ type: 'longtask', buffered: true });
    new PerformanceObserver(list => { for (const e of list.getEntries()) window.__ukur.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
  const cek = () => {
    let siap = false;
    try { siap = !!(imageDb && projects.length); } catch {}
    if (siap) window.__ukur.siap = performance.now();
    else setTimeout(cek, 10);
  };
  cek();
}

async function sekaliBuka(context, jaringan) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: jaringan.rtt,
    downloadThroughput: jaringan.turunKbps * 1024 / 8,
    uploadThroughput: jaringan.naikKbps * 1024 / 8
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_LAMBAT });
  await cdp.send('Performance.enable');
  let byte = 0;
  cdp.on('Network.loadingFinished', e => { byte += e.encodedDataLength; });
  const galat = [];
  page.on('pageerror', e => galat.push(e.message));

  await page.goto(ALAMAT, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => window.__ukur.siap > 0, null, { timeout: 120000, polling: 50 });
  await page.waitForTimeout(300); // beri waktu LCP dan long task terakhir tercatat
  const hasil = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    const u = window.__ukur;
    return {
      ttfb: nav.responseStart,
      fcp: fcp ? fcp.startTime : 0,
      lcp: u.lcp,
      dcl: nav.domContentLoadedEventEnd,
      load: nav.loadEventEnd,
      siap: u.siap,
      longtaskTotal: u.longtask.reduce((a, b) => a + b, 0),
      blokir: u.longtask.reduce((a, b) => a + Math.max(0, b - 50), 0),
      longtaskTerlama: Math.max(0, ...u.longtask)
    };
  });
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = nama => (metrics.find(x => x.name === nama)?.value || 0) * 1000;
  await page.close();
  return { ...hasil, skrip: m('ScriptDuration'), tugas: m('TaskDuration'), byte, galat };
}

// ---- Jalankan ----------------------------------------------------------------
const browser = await chromium.launch({ headless: true, executablePath: CHROME });
const versiChrome = browser.version();
const opsiKonteks = { viewport: { width: 375, height: 812 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: UA_HP };
const semua = [];
try {
  for (const jaringan of JARINGAN) {
    for (const jenis of ['dingin', 'ulang']) {
      const putaran = [];
      for (let i = 0; i < ULANGAN; i++) {
        const context = await browser.newContext(opsiKonteks);
        await pasangLisensiUji(context);
        await context.addInitScript(pemantau);
        if (jenis === 'ulang') await sekaliBuka(context, jaringan); // isi cache dan proyek dulu
        putaran.push(await sekaliBuka(context, jaringan));
        await context.close();
        process.stdout.write('.');
      }
      semua.push({ jaringan: jaringan.nama, jenis, putaran });
    }
  }
} finally {
  await browser.close();
  server.close();
}
console.log();

// ---- Ringkas dan tulis -------------------------------------------------------
const median = xs => { const s = [...xs].sort((a, b) => a - b); const t = s.length >> 1; return s.length % 2 ? s[t] : (s[t - 1] + s[t]) / 2; };
const ms = x => `${Math.round(x).toLocaleString('id-ID')} ms`;
const kb = x => `${Math.round(x / 1024).toLocaleString('id-ID')} KB`;
const KOLOM = [
  ['Siap pakai', 'siap', ms], ['FCP', 'fcp', ms], ['LCP', 'lcp', ms], ['TTFB', 'ttfb', ms],
  ['DOMContentLoaded', 'dcl', ms], ['Load', 'load', ms], ['Waktu blokir (long task di atas 50 ms)', 'blokir', ms],
  ['Long task terlama', 'longtaskTerlama', ms], ['Waktu skrip', 'skrip', ms], ['Total kerja CPU (parsing, gaya, gambar, skrip)', 'tugas', ms], ['Byte terkirim', 'byte', kb]
];
const galatSemua = semua.flatMap(g => g.putaran.flatMap(p => p.galat));
const tanggal = new Date().toISOString().slice(0, 10);
const ukuranHtml = statSync(join(DIST, 'studio/index.html')).size;
const ukuranHtmlBr = berkas(join(DIST, 'studio/index.html')).isi.length;

let md = `# Hasil ukur waktu muat studio, ${tanggal}

Simulasi HP di mesin ini dengan \`npm run ukur-muat\` (\`scripts/ukur-muat.mjs\`), bukan HP
sungguhan. Angka HP sungguhan dicatat lewat stopwatch di \`docs/uji-hp-api-asli.md\` bagian 10.

## Kondisi

- Versi studio: ${JSON.parse(readFileSync('package.json', 'utf8')).version}, commit \`${(() => { try { return execFileSync('git', ['rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return '?'; } })()}\`
- Mesin: ${cpus()[0]?.model.trim()}, ${cpus().length} thread, RAM ${Math.round(totalmem() / 2 ** 30)} GB
- Chrome ${versiChrome} headless, layar 375x812 (DPR 3), CPU diperlambat ${CPU_LAMBAT}x
- Jaringan: ${JARINGAN.map(j => `${j.nama} (RTT ${j.rtt} ms, turun ${j.turunKbps / 1000} Mbps)`).join(', ')}
- Server lokal meniru header live: HTML studio no-cache tanpa ETag, CSS dan fonta max-age=14400 dengan ETag, brotli
- Ukuran \`studio/index.html\`: ${kb(ukuranHtml)} mentah, ${kb(ukuranHtmlBr)} setelah brotli
- ${ULANGAN} kali buka per kondisi. Buka dingin = profil browser baru; buka ulang = profil yang sudah sekali membuka studio
- Siap pakai = data proyek sudah terbaca (imageDb dan projects terisi)

## Median (terburuk dalam kurung)

| Ukuran | ${semua.map(g => `${g.jaringan}, buka ${g.jenis}`).join(' | ')} |
|---|${semua.map(() => '---').join('|')}|
${KOLOM.map(([label, kunci, f]) => `| ${label} | ${semua.map(g => {
  const xs = g.putaran.map(p => p[kunci]);
  return `${f(median(xs))} (${f(Math.max(...xs))})`;
}).join(' | ')} |`).join('\n')}

Galat halaman selama pengukuran: ${galatSemua.length ? galatSemua.length + ' (lihat JSON)' : 'tidak ada'}.

## Catatan pembacaan

- **Siap pakai** paling dekat dengan yang dirasakan pembeli: proyek di Langkah 1 sudah bisa disentuh.
- **Waktu blokir** adalah lama halaman tidak menanggapi ketukan selama dimuat. Di bawah 300 ms tergolong baik, 300 sampai 600 ms sedang, di atas 600 ms terasa macet.
- Angka simulasi bisa berbeda dengan HP sungguhan. CPU 4x lebih lambat dari mesin ini kira-kira setara HP Android kelas menengah.
`;
mkdirSync('docs/ukur-muat', { recursive: true });
writeFileSync(`docs/ukur-muat/hasil-${tanggal}.md`, md);
writeFileSync(`docs/ukur-muat/hasil-${tanggal}.json`, JSON.stringify({ tanggal, ulangan: ULANGAN, cpuLambat: CPU_LAMBAT, jaringan: JARINGAN, chrome: versiChrome, ukuranHtml, ukuranHtmlBr, hasil: semua }, null, 2));
console.log(md);
console.log(`Tersimpan di docs/ukur-muat/hasil-${tanggal}.md dan .json`);
