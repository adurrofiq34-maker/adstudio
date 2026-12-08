// Mengambil tangkapan layar /admin/ dan /studio/ untuk panduan kode lisensi.
// Memakai server tiruan seperti scripts/test-revoke.mjs: function asli, KV di memori, nama dan email contoh.
// Jalankan setelah `npm run build`: node scripts/capture-license-shots.mjs
// Kode contoh ditandatangani kunci sementara yang dibuat setiap kali skrip jalan, dan kunci publik
// di halaman studio tiruan ikut diganti. Jadi kode yang tampil di PDF tidak berlaku di studio asli,
// dan skrip ini tidak membaca .secrets/ sama sekali.
import { generateKeyPairSync, webcrypto } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

globalThis.crypto ??= webcrypto;
const ASLI = { x: 'jQJ8h0NnnFcv_AQUn4fKSxpRXNP2UO0J9xpSnzpw87c', y: 'B_7DUZwDxJFebE6nzueUSrpfQQXOutuCnZyU0_LIiwQ' };
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const SEMENTARA = publicKey.export({ format: 'jwk' });
const tukarKunci = teks => {
  if (!teks.includes(ASLI.x) || !teks.includes(ASLI.y)) throw new Error('Kunci publik asli tidak ditemukan. Perbarui ASLI di skrip ini.');
  return teks.replaceAll(ASLI.x, SEMENTARA.x).replaceAll(ASLI.y, SEMENTARA.y);
};
const muat = async (file, ubah = t => t) => import(`data:text/javascript,${encodeURIComponent(ubah(readFileSync(file, 'utf8')))}`);
const generator = await muat('functions/admin/generate-license.js', tukarKunci);
const revoke = await muat('functions/admin/revoke.js');
const status = await muat('functions/api/lisensi/status.js');

const TUJUAN = resolve('docs/panduan-lisensi/shots');
mkdirSync(TUJUAN, { recursive: true });
const ORIGIN = 'https://adstudio.test';
const ADMIN_CONTOH = 'admin@contoh.id';

const data = new Map();
const kv = {
  async get(key) { return data.has(key) ? data.get(key).value : null; },
  async put(key, value, options = {}) { data.set(key, { value, metadata: options.metadata }); },
  async delete(key) { data.delete(key); },
  async list({ prefix = '' } = {}) {
    return { keys: [...data].filter(([k]) => k.startsWith(prefix)).map(([name, { metadata }]) => ({ name, metadata })), list_complete: true };
  }
};
const env = { LICENSE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }), LISENSI_KV: kv };

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const teruskan = async (route, handler) => {
  const req = route.request();
  const response = await handler({
    request: new Request(req.url(), { method: req.method(), headers: await req.allHeaders(), body: req.method() === 'GET' ? undefined : req.postData() }),
    env,
    data: { adminEmail: ADMIN_CONTOH }
  });
  return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: await response.text() });
};
async function layani(route) {
  const req = route.request();
  const url = new URL(req.url());
  if (url.pathname === '/admin/me') return route.fulfill({ json: { email: ADMIN_CONTOH } });
  if (url.pathname === '/admin/generate-license') return teruskan(route, generator.onRequestPost);
  if (url.pathname === '/admin/revoke') return teruskan(route, req.method() === 'POST' ? revoke.onRequestPost : revoke.onRequestGet);
  if (url.pathname === '/api/lisensi/status') return teruskan(route, status.onRequestGet);
  let file = join(resolve('dist'), decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) file = join(file, 'index.html');
  if (!existsSync(file)) return route.fulfill({ status: 404, body: 'tidak ada' });
  const body = url.pathname.startsWith('/studio/') && extname(file) === '.html' ? tukarKunci(readFileSync(file, 'utf8')) : readFileSync(file);
  return route.fulfill({ status: 200, headers: { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }, body });
}

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const galat = [];
async function konteks(viewport) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await ctx.route(`${ORIGIN}/**`, layani);
  const page = await ctx.newPage();
  page.on('pageerror', e => galat.push(e.message));
  return { ctx, page };
}
const simpan = async (target, nama, opsi = {}) => {
  await target.screenshot({ path: `${TUJUAN}/${nama}.png`, ...opsi });
  console.log('ok', nama);
};
const jeda = (page, ms = 300) => page.waitForTimeout(ms);

try {
  // ===== Admin =====
  const { ctx: adminCtx, page: admin } = await konteks({ width: 620, height: 900 });
  await admin.goto(`${ORIGIN}/admin/`, { waitUntil: 'load' });
  await admin.waitForSelector('#content:not([hidden])');
  await admin.evaluate(() => document.fonts.ready);
  await admin.addStyleTag({ content: '.toast{display:none!important}' });

  const terbit = async (nama, email, catatan, durasi = 'selamanya') => {
    await admin.fill('#nama', nama);
    await admin.fill('#email', email);
    await admin.fill('#catatan', catatan);
    await admin.check(`input[name=durasi][value="${durasi}"]`, { force: true });
    await admin.click('#submit-btn');
    await admin.waitForFunction(n => document.getElementById('result-title').textContent.includes(n), nama);
  };
  await terbit('Andi Pratama', '', 'INV-10198 Scalev');
  await terbit('Siti Nurhaliza', 'siti@contoh.id', 'INV-10211 Scalev', '90');
  await terbit('Budi Santoso', 'budi@contoh.id', 'INV-10227 Scalev, QRIS');
  await admin.evaluate(() => window.scrollTo(0, 0));

  // Kepala halaman dengan email admin dari Cloudflare Access
  await simpan(admin.locator('header.card'), 'admin-kepala');

  // Form terisi, sebelum klik Buat kode lisensi
  await admin.fill('#nama', 'Rina Wulandari');
  await admin.fill('#email', 'rina@contoh.id');
  await admin.fill('#catatan', 'INV-10234 Scalev, transfer BCA');
  await admin.check('input[name=durasi][value="selamanya"]', { force: true });
  await admin.locator('#nama').blur();
  await jeda(admin);
  await simpan(admin.locator('section[aria-labelledby="gen-title"]'), 'admin-form');

  await admin.click('#submit-btn');
  await admin.waitForFunction(() => document.getElementById('result-title').textContent.includes('Rina'));
  await admin.click('[data-copy="message"]');
  await jeda(admin);
  await simpan(admin.locator('#result'), 'admin-hasil');

  // Cabut dari riwayat: Andi Pratama, alasan dibagikan, klik pertama (minta konfirmasi)
  await admin.locator('#history li', { hasText: 'Andi Pratama' }).locator('button:has-text("Cabut")').click();
  await admin.check('input[name=alasan][value="dibagikan"]', { force: true });
  await admin.click('#revoke-btn');
  await jeda(admin);
  await simpan(admin.locator('#revoke form'), 'admin-cabut-yakin');
  await admin.click('#revoke-btn');
  await admin.waitForFunction(() => document.querySelectorAll('#revoked-list li').length === 1);

  // Kode dari luar riwayat (misal dibuat lewat CLI) dicabut dengan menempel link aktivasi
  const luar = await generator.terbitkanLisensi({ nama: 'Fajar Nugroho' }, env);
  await admin.fill('#revoke-input', luar.link);
  await admin.check('input[name=alasan][value="refund"]', { force: true });
  await jeda(admin);
  await simpan(admin.locator('#revoke form'), 'admin-cabut-tempel');
  await admin.click('#revoke-btn');
  await admin.click('#revoke-btn');
  await admin.waitForFunction(() => document.querySelectorAll('#revoked-list li').length === 2);
  await jeda(admin);
  await simpan(admin.locator('#revoke'), 'admin-cabut-daftar');

  // Riwayat dengan status, lalu pencarian
  await admin.fill('#history-search', '');
  await jeda(admin);
  await simpan(admin.locator('section[aria-labelledby="history-title"]'), 'admin-riwayat');
  await admin.fill('#history-search', 'inv-10211');
  await jeda(admin);
  await simpan(admin.locator('section[aria-labelledby="history-title"]'), 'admin-riwayat-cari');

  // Pulihkan: klik pertama di daftar dicabut
  await admin.locator('#revoked-list li', { hasText: 'Fajar Nugroho' }).locator('button').click();
  await jeda(admin);
  await simpan(admin.locator('#revoked-list'), 'admin-pulihkan-yakin');
  await adminCtx.close();

  // ===== Studio =====
  const rina = await generator.terbitkanLisensi({ nama: 'Rina Wulandari' }, env);
  const andi = await generator.terbitkanLisensi({ nama: 'Andi Pratama' }, env);
  await revoke.ubahStatus({ id: andi.id, aksi: 'cabut', alasan: 'dibagikan', nama: 'Andi Pratama' }, env, ADMIN_CONTOH);
  const kedaluwarsa = await generator.terbitkanLisensi({ nama: 'Dimas Saputra', durasi: '30' }, env, Date.parse('2026-08-01T03:00:00Z'));
  const [h, p, s] = rina.kode.split('.');
  const palsu = `${h}.${p}.${s.slice(0, -6)}${s.slice(-6) === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA'}`;

  // Layar aktivasi kosong dan pesan error (HP)
  {
    const { ctx, page } = await konteks({ width: 390, height: 844 });
    await page.goto(`${ORIGIN}/studio/`, { waitUntil: 'load' });
    await page.waitForSelector('#license-gate', { state: 'visible' });
    await page.evaluate(() => document.fonts.ready);
    await jeda(page, 500);
    await simpan(page, 'studio-aktivasi');
    const coba = async (kode, nama) => {
      await page.fill('#license-input', kode);
      await page.click('#license-submit');
      await page.waitForFunction(() => !document.getElementById('license-error').classList.contains('hidden') && !document.getElementById('license-submit').disabled);
      await page.evaluate(() => document.activeElement?.blur());
      await jeda(page);
      await simpan(page.locator('.license-card'), nama);
    };
    await coba('ADS1.eyJ2IjoxLCJpZCI6', 'studio-error-format');
    await coba(palsu, 'studio-error-tidak-dikenali');
    await coba(andi.kode, 'studio-error-dicabut');
    await coba(kedaluwarsa.kode, 'studio-error-habis');
    await ctx.close();
  }

  // Aktivasi lewat link (HP): toast nama pembeli, lalu area pembeli
  {
    const { ctx, page } = await konteks({ width: 390, height: 844 });
    await page.goto(`${ORIGIN}/studio/#aktivasi=${rina.kode}`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.classList.contains('has-license') && typeof projects !== 'undefined' && projects.length >= 1);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForSelector('#toast-container > *');
    await jeda(page, 700);
    await simpan(page, 'studio-aktif-hp');
    await page.evaluate(() => { document.getElementById('toast-container').replaceChildren(); openBuyerModal(); });
    await jeda(page, 500);
    await simpan(page, 'studio-area-pembeli');
    await page.click('#license-remove-btn');
    await jeda(page);
    await simpan(page.locator('#license-remove-btn').locator('xpath=..'), 'studio-lepas-yakin');
    await ctx.close();
  }

  // Kaki halaman desktop: nama pembeli dan tombol Area pembeli
  {
    const { ctx, page } = await konteks({ width: 1280, height: 820 });
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), ['svr_license_v1', rina.kode]);
    await page.goto(`${ORIGIN}/studio/`, { waitUntil: 'load' });
    await page.waitForFunction(() => document.documentElement.classList.contains('has-license') && typeof projects !== 'undefined' && projects.length >= 1);
    await page.addStyleTag({ content: '#toast-container,#backup-reminder{display:none!important}' });
    await page.evaluate(() => document.fonts.ready);
    const kaki = page.locator('footer').last();
    await kaki.scrollIntoViewIfNeeded();
    await jeda(page, 400);
    await simpan(kaki, 'studio-kaki');
    await page.setViewportSize({ width: 390, height: 844 });
    await kaki.scrollIntoViewIfNeeded();
    await jeda(page, 400);
    await simpan(kaki, 'studio-kaki-hp');
    await ctx.close();
  }

  if (galat.length) throw new Error('Galat halaman: ' + galat.join('; '));
} finally {
  await browser.close();
}
