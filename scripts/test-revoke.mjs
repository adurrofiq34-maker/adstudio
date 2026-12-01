// Uji pencabutan lisensi: functions/admin/revoke.js, functions/api/lisensi/status.js,
// halaman /admin/ (cari, cabut, pulihkan) dan /studio/ (kode dicabut ditolak, lisensi aktif tetap jalan,
// fail-open saat server gagal, ingatan offline). KV diganti tiruan di memori.
// Butuh: npm run build, dan .secrets/lisensi-private.pem (sama seperti test-license-generator.mjs).
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

globalThis.crypto ??= webcrypto;
const muat = async file => import(`data:text/javascript,${encodeURIComponent(readFileSync(file, 'utf8'))}`);
const generator = await muat('functions/admin/generate-license.js');
const revoke = await muat('functions/admin/revoke.js');
const status = await muat('functions/api/lisensi/status.js');

const env = { LICENSE_PRIVATE_KEY: readFileSync(resolve('.secrets/lisensi-private.pem'), 'utf8') };
const ORIGIN = 'https://adstudio.test';

function kvTiruan(ukuranHalaman = 1000) {
  const data = new Map();
  return {
    data,
    async get(key) { return data.has(key) ? data.get(key).value : null; },
    async put(key, value, options = {}) { data.set(key, { value, metadata: options.metadata }); },
    async delete(key) { data.delete(key); },
    async list({ prefix = '', cursor } = {}) {
      const semua = [...data].filter(([key]) => key.startsWith(prefix)).map(([name, { metadata }]) => ({ name, metadata }));
      const mulai = Number(cursor || 0);
      const keys = semua.slice(mulai, mulai + ukuranHalaman);
      const habis = mulai + ukuranHalaman >= semua.length;
      return { keys, list_complete: habis, cursor: habis ? undefined : String(mulai + ukuranHalaman) };
    }
  };
}

// Endpoint status publik
const statusGet = async (id, envUji) => {
  const response = await status.onRequestGet({ request: new Request(`${ORIGIN}/api/lisensi/status?id=${encodeURIComponent(id)}`), env: envUji });
  return { http: response.status, body: await response.json() };
};
const kvUnit = kvTiruan(2);
assert.equal((await statusGet('salah', { LISENSI_KV: kvUnit })).http, 400, 'ID tidak sah ditolak');
assert.equal((await statusGet('ABCDEFGI', { LISENSI_KV: kvUnit })).http, 400, 'huruf I tidak dipakai di ID');
assert.equal((await statusGet('VMN7HK60', {})).body.status, 'tidak-diketahui', 'tanpa binding KV studio tetap terbuka');
assert.equal((await statusGet('VMN7HK60', { LISENSI_KV: { get: async () => { throw new Error('KV mati'); } } })).body.status, 'tidak-diketahui', 'KV error tidak mengunci');
assert.equal((await statusGet('vmn7hk60', { LISENSI_KV: kvUnit })).body.status, 'aktif', 'ID huruf kecil dirapikan, belum dicabut berarti aktif');

// Endpoint admin cabut dan pulihkan
const adminPost = (body, { origin = ORIGIN, envUji = { LISENSI_KV: kvUnit } } = {}) => revoke.onRequestPost({
  request: new Request(`${ORIGIN}/admin/revoke`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body) }),
  env: envUji,
  data: { adminEmail: 'admin@example.com' }
});
assert.equal((await adminPost({ id: 'pendek', aksi: 'cabut' })).status, 400, 'ID salah ditolak');
assert.equal((await adminPost({ id: 'VMN7HK60', aksi: 'hapus' })).status, 400, 'aksi tidak dikenal ditolak');
assert.equal((await adminPost({ id: 'VMN7HK60', aksi: 'cabut', alasan: 'iseng' })).status, 400, 'alasan di luar pilihan ditolak');
assert.equal((await adminPost({ id: 'VMN7HK60', aksi: 'cabut' }, { origin: 'https://situs-lain.test' })).status, 403, 'permintaan dari situs lain ditolak');
const tanpaKv = await adminPost({ id: 'VMN7HK60', aksi: 'cabut' }, { envUji: {} });
assert.equal(tanpaKv.status, 503, 'tanpa KV tidak pura-pura berhasil');
assert.ok((await tanpaKv.json()).pesan.includes('LISENSI_KV'), 'pesan menyebut binding yang harus dipasang');
for (const id of ['VMN7HK60', 'AAAAAAAA', 'BBBBBBBB']) {
  assert.equal((await adminPost({ id, aksi: 'cabut', alasan: 'dibagikan', nama: 'Uji' })).status, 200);
}
assert.equal((await statusGet('VMN7HK60', { LISENSI_KV: kvUnit })).body.status, 'dicabut', 'kode dicabut terbaca di endpoint publik');
const daftar = await revoke.daftarDicabut({ LISENSI_KV: kvUnit });
assert.equal(daftar.length, 3, 'daftar membaca semua halaman KV');
assert.equal(daftar[0].oleh, 'admin@example.com', 'pencabut tercatat');
assert.equal((await adminPost({ id: 'VMN7HK60', aksi: 'pulihkan' })).status, 200);
assert.equal((await statusGet('VMN7HK60', { LISENSI_KV: kvUnit })).body.status, 'aktif', 'kode dipulihkan aktif lagi');
const publik = await statusGet('AAAAAAAA', { LISENSI_KV: kvUnit });
assert.deepEqual(Object.keys(publik.body).sort(), ['id', 'status'], 'endpoint publik tidak membuka nama atau alasan');

// Browser: server tiruan dengan function asli dan KV tiruan
const kv = kvTiruan();
const envServer = { ...env, LISENSI_KV: kv };
let modeStatus = 'ok';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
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
  if (url.pathname === '/admin/generate-license') return teruskan(route, generator.onRequestPost);
  if (url.pathname === '/admin/revoke') return teruskan(route, req.method() === 'POST' ? revoke.onRequestPost : revoke.onRequestGet);
  if (url.pathname === '/api/lisensi/status') {
    if (modeStatus === 'putus') return route.abort('internetdisconnected');
    if (modeStatus === 'error') return route.fulfill({ status: 500, body: 'rusak' });
    return teruskan(route, status.onRequestGet);
  }
  let file = join(resolve('dist'), decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) file = join(file, 'index.html');
  if (!existsSync(file)) return route.fulfill({ status: 404, body: 'tidak ada' });
  return route.fulfill({ status: 200, headers: { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }, body: readFileSync(file) });
}

const kodeDibagikan = await generator.terbitkanLisensi({ nama: 'Penyebar Kode' }, env);
const kodeAktif = await generator.terbitkanLisensi({ nama: 'Pembeli Setia' }, env);
const cabutLangsung = id => revoke.ubahStatus({ id, aksi: 'cabut', alasan: 'dibagikan' }, envServer, 'admin@example.com');
const pulihkanLangsung = id => revoke.ubahStatus({ id, aksi: 'pulihkan' }, envServer);

mkdirSync(resolve('release'), { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const errors = [];
const konteks = async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.route(`${ORIGIN}/**`, layani);
  return ctx;
};
const halaman = async ctx => {
  const page = await ctx.newPage();
  page.on('pageerror', error => errors.push(error.message));
  return page;
};
const tungguAplikasi = page => page.waitForFunction(() => imageDb && projects.length === 1 && document.documentElement.classList.contains('has-license'));
const tungguDicabut = async page => {
  await page.waitForFunction(() => !document.documentElement.classList.contains('has-license') && !document.getElementById('license-error').classList.contains('hidden'));
  assert.ok((await page.textContent('#license-error')).includes('sudah tidak berlaku'), 'pesan kode dicabut tampil');
};

try {
  // Admin: buat kode, cari, cabut dari riwayat, tempel kode dari luar riwayat, pulihkan
  const adminCtx = await konteks();
  const admin = await halaman(adminCtx);
  await admin.goto(`${ORIGIN}/admin/`, { waitUntil: 'load' });
  await admin.waitForSelector('#content:not([hidden])');
  await admin.waitForFunction(() => document.getElementById('revoked-empty').textContent.includes('Belum ada'));
  await admin.fill('#nama', 'Rina Wulandari');
  await admin.fill('#catatan', 'INV-77 Scalev');
  await admin.click('#submit-btn');
  await admin.waitForSelector('#result:not([hidden])');
  const idRina = (await admin.textContent('#result-meta')).match(/ID ([0-9A-Z]{8})/)[1];
  assert.equal(await admin.textContent('#history li .pill'), 'Aktif', 'kode baru berstatus aktif');

  await admin.fill('#history-search', 'inv-77');
  assert.equal(await admin.locator('#history li').count(), 1, 'cari nomor order menemukan kode');
  await admin.fill('#history-search', 'tidak ada siapa pun');
  assert.equal(await admin.locator('#history li').count(), 0);
  assert.ok((await admin.textContent('#history-count')).includes('Tidak ada yang cocok'), 'hasil kosong dijelaskan');
  await admin.fill('#history-search', idRina.toLowerCase());
  assert.equal(await admin.locator('#history li').count(), 1, 'cari ID tanpa peduli huruf besar kecil');

  await admin.click('#history li button:has-text("Cabut")');
  assert.equal(await admin.inputValue('#revoke-input').then(v => v.startsWith('ADS1.')), true, 'tombol Cabut mengisi kode ke kartu pencabutan');
  assert.ok((await admin.textContent('#revoke-meta')).includes('Rina Wulandari'), 'nama pembeli tampil sebelum mencabut');
  await admin.check('input[name=alasan][value="refund"]', { force: true });
  await admin.click('#revoke-btn');
  assert.ok((await admin.textContent('#revoke-btn')).includes('Klik lagi'), 'pencabutan butuh klik kedua');
  assert.equal(kv.data.size, 0, 'klik pertama belum mencabut');
  await admin.click('#revoke-btn');
  await admin.waitForFunction(() => document.querySelectorAll('#revoked-list li').length === 1);
  assert.equal(JSON.parse(kv.data.get(`cabut:${idRina}`).value).alasan, 'refund', 'alasan tersimpan di KV');
  assert.ok((await admin.textContent('#history li .pill')).startsWith('Dicabut'), 'riwayat menandai kode dicabut');

  // Kode yang dibuat di perangkat lain atau lewat CLI: tempel kode lengkap
  await admin.fill('#revoke-input', kodeDibagikan.link);
  assert.ok((await admin.textContent('#revoke-meta')).includes('Penyebar Kode'), 'nama dibaca dari isi kode yang ditempel');
  await admin.click('#revoke-btn');
  await admin.click('#revoke-btn');
  await admin.waitForFunction(() => document.querySelectorAll('#revoked-list li').length === 2);
  await admin.fill('#revoke-input', 'ADS1.rusak');
  await admin.click('#revoke-btn');
  assert.equal(await admin.locator('#revoke-error').isVisible(), true, 'kode rusak ditolak dengan pesan');
  assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'admin tanpa scroll horizontal di 375px');
  await admin.fill('#revoke-input', '');
  await admin.screenshot({ path: resolve('release/admin-revoke-375.png'), fullPage: true });
  await admin.setViewportSize({ width: 1280, height: 900 });
  await admin.screenshot({ path: resolve('release/admin-revoke-1280.png'), fullPage: true });

  // Pulihkan dari daftar, juga dua klik
  const pulihkan = admin.locator('#revoked-list li', { hasText: 'Rina Wulandari' }).locator('button');
  await pulihkan.click();
  await pulihkan.click();
  await admin.waitForFunction(() => document.querySelectorAll('#revoked-list li').length === 1);
  assert.equal(kv.data.has(`cabut:${idRina}`), false, 'pulihkan menghapus catatan di KV');
  await revoke.ubahStatus({ id: idRina, aksi: 'cabut', alasan: 'lainnya' }, envServer);
  await admin.reload({ waitUntil: 'load' });
  await admin.waitForFunction(() => document.querySelectorAll('#revoked-list li').length === 2);
  assert.ok((await admin.textContent('#revoked-list')).includes('Penyebar Kode'), 'daftar dicabut dimuat dari server setelah muat ulang');
  await pulihkanLangsung(idRina);
  await adminCtx.close();

  // Studio: link aktivasi kode yang dicabut ditolak di perangkat baru
  {
    const ctx = await konteks();
    const page = await halaman(ctx);
    await page.goto(`${ORIGIN}/studio/#aktivasi=${kodeDibagikan.kode}`, { waitUntil: 'load' });
    await tungguDicabut(page);
    assert.equal(await page.evaluate(() => localStorage.getItem('svr_license_v1')), null, 'kode dicabut tidak disimpan');
    // Ditempel manual pun tetap ditolak
    await page.fill('#license-input', kodeDibagikan.kode);
    await page.click('#license-submit');
    await tungguDicabut(page);
    await ctx.close();
  }

  // Studio: lisensi aktif berjalan seperti biasa, lalu dicabut saat sudah terpasang
  {
    const ctx = await konteks();
    const page = await halaman(ctx);
    await page.goto(`${ORIGIN}/studio/#aktivasi=${kodeAktif.kode}`, { waitUntil: 'load' });
    await tungguAplikasi(page);
    assert.ok((await page.textContent('#license-owner-label')).includes('Pembeli Setia'), 'lisensi aktif tidak terganggu');
    const projectId = await page.evaluate(() => projects[0].id);

    await cabutLangsung(kodeAktif.id);
    await page.reload({ waitUntil: 'load' });
    await tungguDicabut(page);
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('svr_license_revoked_v1'))), [kodeAktif.id], 'ID dicabut diingat di perangkat');

    // Offline: tetap terkunci karena perangkat ingat
    modeStatus = 'putus';
    await page.reload({ waitUntil: 'load' });
    await tungguDicabut(page);

    // Dipulihkan di admin dan koneksi kembali: aplikasi terbuka lagi dengan proyek yang sama
    modeStatus = 'ok';
    await pulihkanLangsung(kodeAktif.id);
    await page.reload({ waitUntil: 'load' });
    await tungguAplikasi(page);
    assert.equal(await page.evaluate(() => projects[0].id), projectId, 'proyek pembeli tidak hilang');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('svr_license_revoked_v1'))), [], 'ingatan dicabut dihapus setelah pulih');
    await ctx.close();
  }

  // Fail-open: server status error atau putus, kode sah tetap bisa diaktifkan
  for (const mode of ['error', 'putus']) {
    modeStatus = mode;
    const ctx = await konteks();
    const page = await halaman(ctx);
    await page.goto(`${ORIGIN}/studio/#aktivasi=${kodeAktif.kode}`, { waitUntil: 'load' });
    await tungguAplikasi(page);
    await ctx.close();
  }
  modeStatus = 'ok';

  assert.deepEqual(errors, []);
  console.log('Pencabutan lisensi lulus: endpoint status dan admin, cari riwayat, cabut dua klik, tempel kode luar riwayat, pulihkan, studio menolak kode dicabut, ingatan offline, fail-open, proyek tetap aman.');
} finally {
  await browser.close();
}
