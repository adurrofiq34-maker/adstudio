// Uji hardening 1.8.1: usul fitur dan laporan kendala.
// functions/api/masukan.js (publik), functions/admin/masukan.js (admin), formulir di /studio/
// dan bagian Masukan pembeli di /admin/. KV diganti tiruan di memori, tanpa Cloudflare.
// Butuh: npm run build, dan .secrets/lisensi-private.pem (untuk lisensi uji studio).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { buatKode, STORAGE_KEY_LICENSE } from './lisensi.mjs';

const muat = async file => import(`data:text/javascript,${encodeURIComponent(readFileSync(file, 'utf8'))}`);
const publik = await muat('functions/api/masukan.js');
const admin = await muat('functions/admin/masukan.js');
const ORIGIN = 'https://adstudio.test';
// ID lisensi asli tidak memakai huruf I, L, O, U, jadi ID uji studio (UJI00000) tidak dipakai di sini.
const ID = 'VMN7HK60';

function kvTiruan() {
  const data = new Map();
  return {
    data,
    async get(key) { return data.has(key) ? data.get(key).value : null; },
    async put(key, value, options = {}) { data.set(key, { value, metadata: options.metadata, ttl: options.expirationTtl }); },
    async delete(key) { data.delete(key); },
    async list({ prefix = '' } = {}) {
      return { keys: [...data].filter(([key]) => key.startsWith(prefix)).map(([name, { metadata }]) => ({ name, metadata })), list_complete: true };
    }
  };
}

const kirim = (body, { env, origin = ORIGIN, type = 'application/json' } = {}) => publik.onRequestPost({
  request: new Request(`${ORIGIN}/api/masukan`, { method: 'POST', headers: { 'Content-Type': type, Origin: origin }, body: typeof body === 'string' ? body : JSON.stringify(body) }),
  env
});
const hasil = async response => ({ http: response.status, body: await response.json() });

// ===== Endpoint publik =====
const kvUnit = kvTiruan();
const envUnit = { LISENSI_KV: kvUnit };
const sah = { id: ID, jenis: 'usul', pesan: 'Tolong tambah pilihan 3 adegan untuk iklan 20 detik.', nama: 'Uji Otomatis', info: { versi: '1.8.1', perangkat: 'Chrome 140 di Android', langkah: 'Langkah 5', penyedia: 'Gemini', apiKey: 'AIza-bocor' } };
assert.equal((await kirim({ ...sah, id: 'salah' }, { env: envUnit })).status, 400, 'ID tidak sah ditolak');
assert.equal((await kirim({ ...sah, jenis: 'spam' }, { env: envUnit })).status, 400, 'jenis di luar pilihan ditolak');
const pendek = await hasil(await kirim({ ...sah, pesan: 'halo' }, { env: envUnit }));
assert.equal(pendek.http, 400, 'pesan terlalu pendek ditolak');
assert.ok(pendek.body.pesan.includes('minimal 10'), 'pesan pendek dijelaskan dalam Bahasa Indonesia');
assert.equal((await kirim({ ...sah, pesan: 'a'.repeat(1001) }, { env: envUnit })).status, 400, 'pesan di atas 1.000 huruf ditolak');
assert.equal((await kirim('x'.repeat(4001), { env: envUnit })).status, 413, 'kiriman raksasa ditolak');
assert.equal((await kirim('{rusak', { env: envUnit })).status, 400, 'JSON rusak ditolak');
assert.equal((await kirim(sah, { env: envUnit, origin: 'https://situs-lain.test' })).status, 403, 'kiriman dari situs lain ditolak');
assert.equal((await kirim(sah, { env: envUnit, type: 'text/plain' })).status, 415, 'format selain JSON ditolak');
const tanpaKv = await hasil(await kirim(sah, { env: {} }));
assert.equal(tanpaKv.http, 503, 'tanpa KV tidak pura-pura berhasil');
assert.ok(tanpaKv.body.pesan.includes('email bantuan'), 'tanpa KV: arahkan ke email');

const pertama = await hasil(await kirim(sah, { env: envUnit }));
assert.equal(pertama.http, 200, 'masukan sah diterima');
assert.equal(pertama.body.sisaHariIni, 4, 'sisa kiriman hari ini');
const tersimpan = [...kvUnit.data].filter(([key]) => key.startsWith('masukan:'));
assert.equal(tersimpan.length, 1, 'satu masukan tersimpan');
const catatan = JSON.parse(tersimpan[0][1].value);
assert.equal(catatan.status, 'baru', 'status awal baru');
assert.deepEqual(Object.keys(catatan.info).sort(), ['langkah', 'penyedia', 'perangkat', 'versi'], 'info teknis hanya kolom yang dikenal');
assert.ok(!JSON.stringify(catatan).includes('AIza'), 'API Key tidak pernah tersimpan');
const batas = [...kvUnit.data].find(([key]) => key.startsWith(`batas-masukan:${ID}:`));
assert.ok(batas && batas[1].ttl > 0, 'penghitung harian punya masa kedaluwarsa');
for (let i = 0; i < 4; i++) assert.equal((await kirim({ ...sah, jenis: 'kendala', pesan: `Laporan kendala nomor ${i + 2} di Langkah 5.` }, { env: envUnit })).status, 200);
const keenam = await hasil(await kirim(sah, { env: envUnit }));
assert.equal(keenam.http, 429, 'kiriman keenam dalam sehari ditahan');
assert.ok(keenam.body.pesan.includes('besok'), 'batas harian dijelaskan');
kvUnit.data.set('cabut:CABXT123', { value: '{}' });
const dicabut = await hasil(await kirim({ ...sah, id: 'CABXT123' }, { env: envUnit }));
assert.equal(dicabut.http, 403, 'lisensi dicabut tidak bisa mengirim masukan');

// ===== Endpoint admin =====
const daftar = await admin.daftarMasukan(envUnit);
assert.equal(daftar.total, 5, 'daftar membaca semua masukan, tanpa kunci batas atau cabut');
assert.ok(daftar.masukan.every((item, i, arr) => i === 0 || arr[i - 1].kunci >= item.kunci), 'terbaru di atas');
const adminPost = (body, origin = ORIGIN) => admin.onRequestPost({
  request: new Request(`${ORIGIN}/admin/masukan`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) }),
  env: envUnit,
  data: { adminEmail: 'admin@example.com' }
});
const target = daftar.masukan[0];
assert.equal((await adminPost({ kunci: 'cabut:CABXT123', aksi: 'hapus' })).status, 400, 'admin tidak bisa menghapus kunci selain masukan');
assert.equal((await adminPost({ kunci: target.kunci, aksi: 'ubah' })).status, 400, 'aksi tidak dikenal ditolak');
assert.equal((await adminPost({ kunci: target.kunci, aksi: 'selesai' }, 'https://situs-lain.test')).status, 403, 'admin dari situs lain ditolak');
const selesai = await hasil(await adminPost({ kunci: target.kunci, aksi: 'selesai' }));
assert.equal(selesai.body.status, 'selesai', 'ditandai selesai');
assert.equal(selesai.body.diubahOleh, 'admin@example.com', 'pengubah tercatat');
assert.equal((await hasil(await adminPost({ kunci: target.kunci, aksi: 'buka' }))).body.status, 'baru', 'dibuka lagi');
assert.equal((await adminPost({ kunci: target.kunci, aksi: 'hapus' })).status, 200, 'dihapus');
assert.equal((await adminPost({ kunci: target.kunci, aksi: 'selesai' })).status, 404, 'masukan terhapus tidak ditemukan');
assert.ok(kvUnit.data.has('cabut:CABXT123'), 'data pencabutan tidak tersentuh');
assert.equal((await admin.onRequestGet({ env: {} })).status, 503, 'admin tanpa KV memberi pesan pemasangan');

// ===== Browser: studio mengirim, admin membaca =====
const kv = kvTiruan();
const envServer = { LISENSI_KV: kv };
let mode = 'ok';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const teruskan = async (route, handler) => {
  const req = route.request();
  const response = await handler({
    request: new Request(req.url(), { method: req.method(), headers: await req.allHeaders(), body: req.method() === 'GET' ? undefined : req.postData() }),
    env: envServer,
    data: { adminEmail: 'admin@example.com' }
  });
  return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
};
async function layani(route) {
  const req = route.request();
  const url = new URL(req.url());
  if (url.pathname === '/admin/me') return route.fulfill({ json: { email: 'admin@example.com' } });
  if (url.pathname === '/admin/revoke') return route.fulfill({ json: { dicabut: [] } });
  if (url.pathname === '/admin/masukan') return teruskan(route, req.method() === 'POST' ? admin.onRequestPost : admin.onRequestGet);
  if (url.pathname === '/api/lisensi/status') return route.fulfill({ json: { id: ID, status: 'aktif' } });
  if (url.pathname === '/api/masukan') {
    if (mode === 'putus') return route.abort('internetdisconnected');
    return teruskan(route, publik.onRequestPost);
  }
  let file = join(resolve('dist'), decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) file = join(file, 'index.html');
  if (!existsSync(file)) return route.fulfill({ status: 404, body: 'tidak ada' });
  return route.fulfill({ status: 200, headers: { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }, body: readFileSync(file) });
}

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const { kode } = buatKode('Uji Masukan', { id: ID, tanggal: '2026-12-08' });
  await ctx.addInitScript(([key, value]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, value); }, [STORAGE_KEY_LICENSE, kode]);
  await ctx.route(`${ORIGIN}/**`, layani);
  const page = await ctx.newPage();
  page.on('pageerror', error => errors.push(error.message));
  const requests = [];
  page.on('request', req => { if (req.url().includes('/api/masukan')) requests.push(req.postData()); });
  await page.goto(`${ORIGIN}/studio/`, { waitUntil: 'load' });
  await page.waitForFunction(() => imageDb && projects.length === 1 && licenseInfo?.id);
  await page.evaluate(() => { apiSettings = { deepseek: 'sk-rahasia-uji', gemini: '', textProvider: 'deepseek' }; goToStep(3); });

  // Buka dari menu HP.
  await page.locator('#app-menu-btn, [aria-controls="app-menu"]').first().click();
  await page.getByRole('button', { name: 'Usul fitur atau laporkan kendala' }).last().click();
  const modal = page.locator('#feedback-modal');
  assert.equal(await modal.isVisible(), true, 'formulir masukan terbuka dari menu HP');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'feedback-text', 'fokus di kotak cerita');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tanpa scroll horizontal di 375px');
  const tinggi = await modal.locator('button, textarea, input, a:not(.hidden)').evaluateAll(els => els.filter(el => el.offsetParent).map(el => [el.id || el.textContent.trim(), el.getBoundingClientRect().height]));
  tinggi.forEach(([nama, h]) => { if (!['feedback-info'].includes(nama)) assert.ok(h >= 44, `${nama}: target sentuh minimal 44px (${h})`); });

  // Terlalu pendek: ditahan di browser, tanpa kiriman.
  await page.locator('#feedback-text').fill('bagus');
  await page.locator('#feedback-submit').click();
  assert.ok((await page.textContent('#feedback-status')).includes('minimal 10'), 'pesan pendek ditahan');
  assert.equal(requests.length, 0, 'tanpa kiriman saat terlalu pendek');

  // Kendala dengan info teknis.
  await page.locator('[data-feedback-kind="kendala"]').click();
  assert.equal(await page.locator('[data-feedback-kind="kendala"]').getAttribute('aria-pressed'), 'true', 'jenis kendala terpilih');
  const CERITA = 'Tombol Salin prompt di Langkah 5 tidak bereaksi di HP saya.';
  await page.locator('#feedback-text').fill(CERITA);
  assert.ok((await page.textContent('#feedback-count')).startsWith(String(CERITA.length)), 'hitungan huruf');
  await page.locator('#feedback-submit').click();
  await page.waitForFunction(() => document.getElementById('feedback-status').textContent.includes('Terima kasih'));
  assert.equal(await page.inputValue('#feedback-text'), '', 'kotak dikosongkan setelah terkirim');
  const dikirim = JSON.parse(requests[0]);
  assert.equal(dikirim.id, ID, 'ID lisensi ikut');
  assert.equal(dikirim.jenis, 'kendala');
  assert.ok(dikirim.info.langkah.startsWith('Langkah 3'), 'langkah aktif tercatat');
  assert.equal(dikirim.info.penyedia, 'DeepSeek', 'nama penyedia ikut');
  assert.ok(!requests[0].includes('sk-rahasia-uji'), 'API Key tidak ikut terkirim');

  // Usul tanpa info teknis.
  await page.locator('[data-feedback-kind="usul"]').click();
  await page.locator('#feedback-info').uncheck();
  await page.locator('#feedback-text').fill('Tolong tambah pilihan 3 adegan untuk iklan 20 detik.');
  await page.locator('#feedback-submit').click();
  await page.waitForFunction(() => document.getElementById('feedback-status').textContent.includes('Terima kasih'));
  assert.equal(JSON.parse(requests[1]).info, null, 'info teknis tidak ikut saat centang dilepas');

  // Jaringan putus: tulisan tetap ada, tombol email muncul.
  mode = 'putus';
  await page.locator('#feedback-text').fill('Masukan ketiga saat internet putus sebentar.');
  await page.locator('#feedback-submit').click();
  await page.waitForFunction(() => document.getElementById('feedback-status').textContent.includes('Koneksi internet'));
  assert.equal(await page.inputValue('#feedback-text'), 'Masukan ketiga saat internet putus sebentar.', 'tulisan tidak hilang');
  assert.equal(await page.locator('#feedback-mail').isVisible(), true, 'tombol Kirim lewat email muncul');
  const mailto = await page.evaluate(() => feedbackMailto());
  assert.ok(mailto.startsWith('mailto:contact@stackdevv.com?subject=Usul%20fitur'), 'email cadangan ke bantuan');
  assert.ok(decodeURIComponent(mailto).includes('Masukan ketiga') && !mailto.includes('sk-rahasia'), 'email berisi tulisan, tanpa API Key');
  mode = 'ok';
  await page.keyboard.press('Escape');
  assert.equal(await modal.isHidden(), true, 'Escape menutup formulir');

  // Footer desktop juga membuka formulir.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.locator('#feedback-link').click();
  assert.equal(await modal.isVisible(), true, 'formulir terbuka dari footer');
  await page.locator('#feedback-modal [aria-label="Tutup formulir masukan"]').click();

  // Admin: dua masukan tampil, saring, tandai selesai, hapus, CSV.
  const adminPage = await ctx.newPage();
  adminPage.on('pageerror', error => errors.push(error.message));
  await adminPage.setViewportSize({ width: 375, height: 812 });
  await adminPage.goto(`${ORIGIN}/admin/`, { waitUntil: 'load' });
  await adminPage.waitForSelector('#content:not([hidden])');
  await adminPage.waitForFunction(() => document.querySelectorAll('#feedback-list li').length === 2);
  assert.ok((await adminPage.textContent('#feedback-count')).startsWith('2 masukan, 2 belum'), 'ringkasan jumlah');
  const pertamaAdmin = adminPage.locator('#feedback-list li').first();
  assert.ok((await pertamaAdmin.textContent()).includes('Tolong tambah pilihan 3 adegan'), 'terbaru di atas');
  assert.ok((await adminPage.locator('#feedback-list li').nth(1).textContent()).includes('Langkah 3'), 'info teknis tampil');
  await adminPage.locator('label:has(input[name="fb-jenis"][value="kendala"])').click();
  assert.equal(await adminPage.locator('#feedback-list li').count(), 1, 'saring kendala');
  await adminPage.locator('#feedback-list li').first().getByRole('button', { name: 'Tandai selesai' }).click();
  await adminPage.waitForFunction(() => document.querySelectorAll('#feedback-list li').length === 0);
  await adminPage.locator('label:has(input[name="fb-status"][value="selesai"])').click();
  assert.equal(await adminPage.locator('#feedback-list li').count(), 1, 'masukan selesai di saringan Sudah ditindaklanjuti');
  await adminPage.locator('label:has(input[name="fb-jenis"][value="semua"])').click();
  await adminPage.locator('label:has(input[name="fb-status"][value="semua"])').click();
  const [unduhan] = await Promise.all([adminPage.waitForEvent('download'), adminPage.locator('#feedback-csv').click()]);
  const csv = readFileSync(await unduhan.path(), 'utf8');
  assert.ok(csv.includes('Laporan kendala') && csv.includes('Usul fitur') && csv.includes(ID), 'CSV berisi semua masukan');
  const hapus = adminPage.locator('#feedback-list li').first().getByRole('button', { name: 'Hapus' });
  await hapus.click();
  assert.equal(await adminPage.locator('#feedback-list li').count(), 2, 'klik pertama hanya meminta yakin');
  await adminPage.locator('#feedback-list li').first().getByRole('button', { name: 'Yakin hapus? Klik lagi' }).click();
  await adminPage.waitForFunction(() => document.querySelectorAll('#feedback-list li').length === 1);
  assert.equal([...kv.data.keys()].filter(key => key.startsWith('masukan:')).length, 1, 'terhapus di server');
  assert.ok(await adminPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'admin tanpa scroll horizontal di 375px');

  assert.deepEqual(errors, [], 'tanpa error JavaScript');
  console.log('Uji masukan lolos: endpoint publik (ID, jenis, 10-1.000 huruf, ukuran, JSON, situs lain, format, tanpa KV, lisensi dicabut, 5 per hari, info teknis disaring, tanpa API Key), endpoint admin (urutan, selesai, buka, hapus, kunci lain dilindungi, tanpa KV), studio (menu HP dan footer, 375px, 44px, terlalu pendek, kendala dengan info, usul tanpa info, putus dan email cadangan, Escape), admin (jumlah, saring, tandai selesai, CSV, hapus dua klik, 375px).');
} finally {
  await browser.close();
}
