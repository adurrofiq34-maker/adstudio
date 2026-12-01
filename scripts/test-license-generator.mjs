// Uji generator lisensi /admin/: endpoint functions/admin/generate-license.js dipanggil langsung
// dan lewat halaman admin, lalu kodenya harus lolos validator di /studio/.
// Butuh: npm run build, dan .secrets/lisensi-private.pem (kunci asli, sama seperti smoke.mjs).
import assert from 'node:assert/strict';
import { generateKeyPairSync, webcrypto } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

globalThis.crypto ??= webcrypto;
const source = readFileSync('functions/admin/generate-license.js', 'utf8');
const { onRequestPost, terbitkanLisensi, LICENSE_PUBLIC_KEY } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

const PEM_PATH = resolve('.secrets/lisensi-private.pem');
assert.ok(existsSync(PEM_PATH), 'kunci pribadi lisensi ada di .secrets/');
const env = { LICENSE_PRIVATE_KEY: readFileSync(PEM_PATH, 'utf8') };
const ORIGIN = 'https://adstudio.test';
const decode = kode => JSON.parse(Buffer.from(kode.split('.')[1], 'base64url').toString('utf8'));
const wib = ms => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10);

// Kunci publik di function harus sama dengan yang dibawa studio
const studioSource = readFileSync('studio/index.html', 'utf8');
const studioKey = JSON.parse(studioSource.match(/const LICENSE_PUBLIC_KEY = (\{[^}]+\})/)[1].replace(/(\w+):/g, '"$1":'));
assert.deepEqual(LICENSE_PUBLIC_KEY, studioKey, 'kunci publik function sama dengan studio');

// Endpoint: masukan, asal permintaan, dan kunci yang salah ditolak
const post = (body, { origin = ORIGIN, type = 'application/json', envUji = env } = {}) => onRequestPost({
  request: new Request(`${ORIGIN}/admin/generate-license`, { method: 'POST', headers: { 'Content-Type': type, Origin: origin }, body: typeof body === 'string' ? body : JSON.stringify(body) }),
  env: envUji,
  data: { adminEmail: 'admin@example.com' }
});
assert.equal((await post({ nama: 'B' })).status, 400, 'nama terlalu pendek ditolak');
assert.equal((await post({ nama: 'Budi', email: 'bukan-email' })).status, 400, 'email salah ditolak');
assert.equal((await post({ nama: 'Budi', durasi: '7' })).status, 400, 'durasi di luar pilihan ditolak');
assert.equal((await post({ nama: 'Budi' }, { origin: 'https://situs-lain.test' })).status, 403, 'permintaan dari situs lain ditolak');
assert.equal((await post('nama=Budi', { type: 'application/x-www-form-urlencoded' })).status, 415, 'bukan JSON ditolak');
const tanpaKunci = await post({ nama: 'Budi' }, { envUji: {} });
assert.equal(tanpaKunci.status, 503, 'tanpa kunci tidak menerbitkan');
assert.ok((await tanpaKunci.json()).pesan.includes('LICENSE_PRIVATE_KEY'), 'pesan menyebut secret yang harus diisi');
const kunciLain = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' });
const salahKunci = await post({ nama: 'Budi' }, { envUji: { LICENSE_PRIVATE_KEY: kunciLain } });
assert.equal(salahKunci.status, 503, 'kunci yang bukan pasangan studio tidak menerbitkan');
assert.ok((await salahKunci.json()).pesan.includes('bukan pasangan'), 'pesan menjelaskan kunci tidak cocok');
const satuBaris = await post({ nama: 'Budi' }, { envUji: { LICENSE_PRIVATE_KEY: env.LICENSE_PRIVATE_KEY.replace(/\r?\n/g, '\\n') } });
assert.equal(satuBaris.status, 200, 'PEM yang ditempel sebagai satu baris dengan \\n tetap terbaca');

const sah = await post({ nama: '  Budi   Santoso ', email: 'Budi@Example.com', catatan: 'INV-1', durasi: 'selamanya' });
assert.equal(sah.status, 200);
const hasil = await sah.json();
assert.equal(hasil.nama, 'Budi Santoso', 'spasi nama dirapikan');
assert.equal(hasil.email, 'budi@example.com');
assert.equal(hasil.diterbitkanOleh, 'admin@example.com');
assert.match(hasil.id, /^[0-9A-HJKMNP-TV-Z]{8}$/, 'ID 8 huruf tanpa I, L, O, U');
assert.deepEqual(Object.keys(decode(hasil.kode)), ['v', 'id', 'n', 'd'], 'lisensi selamanya tanpa kolom e, email tidak masuk kode');
assert.equal(hasil.link, `https://adstudio.stackdevv.com/studio/#aktivasi=${hasil.kode}`);
const setahun = await terbitkanLisensi({ nama: 'Sari', durasi: '365' }, env, Date.parse('2026-03-01T03:00:00Z'));
assert.deepEqual([decode(setahun.kode).d, decode(setahun.kode).e], ['2026-03-01', '2027-02-28'], 'satu tahun berlaku sampai hari ke-365');
const kedaluwarsa = await terbitkanLisensi({ nama: 'Lama Sekali', durasi: '30' }, env, Date.parse('2025-01-01T03:00:00Z'));
const hampirHabis = await terbitkanLisensi({ nama: 'Masih Aktif', durasi: '90' }, env, Date.now() - 80 * 864e5);
assert.ok(decode(hampirHabis.kode).e > wib(Date.now()));

// Server lokal tiruan: file dari dist/, endpoint admin dijalankan oleh function aslinya
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
async function layani(route) {
  const req = route.request();
  const url = new URL(req.url());
  if (url.pathname === '/admin/me') return route.fulfill({ json: { email: 'admin@example.com' } });
  if (url.pathname === '/admin/generate-license') {
    const response = await onRequestPost({
      request: new Request(url, { method: req.method(), headers: await req.allHeaders(), body: req.postData() }),
      env,
      data: { adminEmail: 'admin@example.com' }
    });
    return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
  }
  let file = join(resolve('dist'), decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) file = join(file, 'index.html');
  if (!existsSync(file)) return route.fulfill({ status: 404, body: 'tidak ada' });
  return route.fulfill({ status: 200, headers: { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }, body: readFileSync(file) });
}

mkdirSync(resolve('release'), { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
try {
  const errors = [];
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN });
  await context.route(`${ORIGIN}/**`, layani);
  const admin = await context.newPage();
  admin.on('pageerror', error => errors.push(error.message));
  await admin.goto(`${ORIGIN}/admin/`, { waitUntil: 'load' });
  await admin.waitForSelector('#content:not([hidden])');
  assert.equal(await admin.textContent('#identity'), 'admin@example.com');
  assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'admin tanpa scroll horizontal di 375px');

  await admin.click('#submit-btn');
  assert.ok((await admin.textContent('#form-error')).includes('nama pembeli'), 'nama kosong ditahan di form');
  await admin.fill('#nama', 'Rina Wulandari');
  await admin.fill('#email', 'rina@example.com');
  await admin.fill('#catatan', 'INV-77 Scalev');
  await admin.check('input[name=durasi][value="90"]');
  await admin.click('#submit-btn');
  await admin.waitForSelector('#result:not([hidden])');
  const kode = await admin.inputValue('#result-code');
  const pesan = await admin.inputValue('#result-message');
  assert.match(kode, /^ADS1\.[\w-]+\.[\w-]+$/, 'kode tampil');
  assert.equal(decode(kode).n, 'Rina Wulandari');
  assert.ok(decode(kode).e, 'lisensi 90 hari punya tanggal akhir');
  assert.ok(pesan.includes('https://adstudio.stackdevv.com/studio/') && pesan.includes(`#aktivasi=${kode}`) && pesan.includes(kode), 'pesan memuat alamat studio, link aktivasi, dan kode');
  assert.ok(!pesan.includes('\u2014'), 'pesan tanpa em dash');
  assert.equal(await admin.locator('#mail-link').isVisible(), true, 'tombol email muncul bila email diisi');
  await admin.click('[data-copy="code"]');
  assert.equal(await admin.evaluate(() => navigator.clipboard.readText()), kode, 'Salin kode menyalin kode');
  await admin.click('[data-copy="message"]');
  // Windows mengubah baris baru jadi \r\n di papan klip, isinya tetap sama
  assert.equal((await admin.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'), pesan, 'Salin pesan menyalin pesan');
  assert.equal(await admin.textContent('[data-copy="message"] span'), 'Tersalin');
  assert.equal(await admin.locator('#history li').count(), 1, 'riwayat mencatat kode');
  assert.equal(await admin.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'hasil tanpa scroll horizontal di 375px');
  await admin.screenshot({ path: resolve('release/admin-generator-375.png'), fullPage: true });
  await admin.setViewportSize({ width: 1280, height: 900 });
  await admin.screenshot({ path: resolve('release/admin-generator-1280.png'), fullPage: true });

  // Kode dari form admin dibuka di /studio/ dengan ditempel
  const studio = await context.newPage();
  studio.on('pageerror', error => errors.push(error.message));
  await studio.goto(`${ORIGIN}/studio/`, { waitUntil: 'load' });
  await studio.waitForSelector('#license-gate', { state: 'visible' });
  await studio.fill('#license-input', kode);
  await studio.click('#license-submit');
  await studio.waitForFunction(() => imageDb && projects.length === 1);
  assert.ok((await studio.textContent('#license-owner-label')).includes('Rina Wulandari'), 'studio menerima kode dari admin');
  await studio.evaluate(() => openBuyerModal());
  assert.ok((await studio.textContent('#buyer-date')).includes('berlaku sampai'), 'area pembeli menampilkan masa aktif');

  // Link aktivasi dari pesan, dan kode kedaluwarsa, di perangkat baru
  const cek = async (url, harapan) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
    await ctx.route(`${ORIGIN}/**`, layani);
    const page = await ctx.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(url, { waitUntil: 'load' });
    const out = await harapan(page);
    await ctx.close();
    return out;
  };
  await cek(`${ORIGIN}/studio/#aktivasi=${encodeURIComponent(kode)}`, page => page.waitForFunction(() => imageDb && projects.length === 1));
  await cek(`${ORIGIN}/studio/#aktivasi=${hampirHabis.kode}`, page => page.waitForFunction(() => imageDb && projects.length === 1));
  await cek(`${ORIGIN}/studio/#aktivasi=${kedaluwarsa.kode}`, async page => {
    await page.waitForFunction(() => !document.getElementById('license-error').classList.contains('hidden'));
    assert.ok((await page.textContent('#license-error')).includes('Masa aktif'), 'kode kedaluwarsa ditolak dengan pesan masa aktif');
    assert.equal(await page.evaluate(() => projects.length), 0, 'aplikasi tetap terkunci');
  });
  assert.deepEqual(errors, []);
  console.log('Generator lisensi admin lulus: validasi endpoint, kunci salah ditolak, form 375px, salin kode dan pesan, kode diterima /studio/, masa aktif.');
} finally {
  await browser.close();
}
