// Uji hardening 1.8.1: setiap kegagalan Gemini dan DeepSeek tampil sebagai pesan Bahasa Indonesia
// yang menyebut langkah perbaikan, tanpa kode HTTP atau pesan mentah dari server AI.
// Jawaban AI ditiru lewat page.route, jadi tanpa API Key asli. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const GEMINI = 'https://generativelanguage.googleapis.com/**';
const DEEPSEEK = 'https://api.deepseek.com/**';

// Jawaban tiruan per kasus: status HTTP dan isi.
const KASUS = {
  'gemini-kunci-400': { status: 400, body: { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } } },
  'gemini-403': { status: 403, body: { error: { code: 403, status: 'PERMISSION_DENIED' } } },
  'gemini-lokasi': { status: 400, body: { error: { code: 400, message: 'User location is not supported for the API use.', status: 'FAILED_PRECONDITION' } } },
  'gemini-kuota': { status: 429, body: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded for requests per minute' } } },
  'gemini-gratis': { status: 429, body: { error: { code: 429, message: 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 0' } } },
  'gemini-blokir-prompt': { status: 200, body: { promptFeedback: { blockReason: 'SAFETY' } } },
  'gemini-blokir-kandidat': { status: 200, body: { candidates: [{ finishReason: 'IMAGE_SAFETY' }] } },
  'gemini-kosong': { status: 200, body: { candidates: [{ content: { parts: [] }, finishReason: 'STOP' }] } },
  'gemini-404': { status: 404, body: { error: { code: 404, status: 'NOT_FOUND' } } },
  'gemini-413': { status: 413, body: 'Request Entity Too Large' },
  'gemini-400': { status: 400, body: { error: { code: 400, message: 'Unable to process input image.', status: 'INVALID_ARGUMENT' } } },
  'gemini-503': { status: 503, body: { error: { code: 503, status: 'UNAVAILABLE' } } },
  'deepseek-401': { status: 401, body: { error: { message: 'Authentication Fails', type: 'authentication_error' } } },
  'deepseek-402': { status: 402, body: { error: { message: 'Insufficient Balance', type: 'unknown_error' } } },
  'deepseek-422': { status: 422, body: { error: { message: 'Invalid Parameters' } } },
  'deepseek-429': { status: 429, body: { error: { message: 'Rate Limit Reached' } } },
  'deepseek-kosong': { status: 200, body: { choices: [{ message: { content: '' } }] } }
};

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let aktif = '';
  let putus = false;
  const jawab = route => {
    if (putus) return route.abort('internetdisconnected');
    const kasus = KASUS[aktif];
    if (!kasus) return route.fulfill({ status: 500, body: 'kasus tidak dikenal' });
    return route.fulfill({ status: kasus.status, contentType: 'application/json', body: typeof kasus.body === 'string' ? kasus.body : JSON.stringify(kasus.body) });
  };
  await context.route(GEMINI, jawab);
  await context.route(DEEPSEEK, jawab);
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const M = await page.evaluate(() => API_MESSAGES);

  // Panggil jalur teks asli (requestText) dengan penyedia tertentu, lalu terjemahkan errornya.
  const pesanTeks = (kasus, provider, context) => {
    aktif = kasus;
    return page.evaluate(async ({ provider, context }) => {
      apiSettings = { deepseek: 'sk-uji', gemini: 'AIza-uji', textProvider: provider };
      try { await requestText('sistem', 'tes'); return 'TIDAK GAGAL'; }
      catch (err) { return apiErrorMessage(err, context); }
    }, { provider, context });
  };
  // Jalur gambar asli (requestGeminiImage) dengan konteks gambar.
  const pesanGambar = kasus => {
    aktif = kasus;
    return page.evaluate(async () => {
      apiSettings = { deepseek: '', gemini: 'AIza-uji', textProvider: 'gemini' };
      imageModelIndex = IMAGE_MODELS.length - 1;
      try {
        const result = await requestGeminiImage({ contents: [{ parts: [{ text: 'tes' }] }] });
        if (!result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data)) throw { empty: true, provider: 'gemini' };
        return 'TIDAK GAGAL';
      } catch (err) { return apiErrorMessage(err, 'image'); }
      finally { imageModelIndex = 0; }
    });
  };
  // Server sibuk tanpa menunggu 7 detik percobaan ulang.
  const pesanTanpaUlang = kasus => {
    aktif = kasus;
    return page.evaluate(async () => {
      try { await fetchWithBackoff('https://generativelanguage.googleapis.com/v1beta/models/x:generateContent', { method: 'POST', body: '{}' }, 0); return 'TIDAK GAGAL'; }
      catch (err) { return apiErrorMessage(err); }
    });
  };

  const hasil = {
    'gemini-kunci-400': await pesanTeks('gemini-kunci-400', 'gemini'),
    'gemini-403': await pesanTeks('gemini-403', 'gemini'),
    'gemini-lokasi': await pesanTeks('gemini-lokasi', 'gemini'),
    'gemini-kuota': await pesanTeks('gemini-kuota', 'gemini'),
    'gemini-gratis': await pesanTeks('gemini-gratis', 'gemini'),
    'gemini-blokir-prompt': await pesanTeks('gemini-blokir-prompt', 'gemini'),
    'gemini-kosong': await pesanTeks('gemini-kosong', 'gemini'),
    'gemini-404': await pesanTeks('gemini-404', 'gemini'),
    'gemini-413': await pesanTeks('gemini-413', 'gemini'),
    'gemini-400': await pesanTeks('gemini-400', 'gemini'),
    'gemini-503': await pesanTanpaUlang('gemini-503'),
    'deepseek-401': await pesanTeks('deepseek-401', 'deepseek'),
    'deepseek-402': await pesanTeks('deepseek-402', 'deepseek'),
    'deepseek-422': await pesanTeks('deepseek-422', 'deepseek'),
    'deepseek-429': await pesanTeks('deepseek-429', 'deepseek'),
    'deepseek-kosong': await pesanTeks('deepseek-kosong', 'deepseek'),
    'gambar-gratis': await pesanGambar('gemini-gratis'),
    'gambar-blokir': await pesanGambar('gemini-blokir-kandidat'),
    'gambar-kosong': await pesanGambar('gemini-kosong'),
    'gambar-404': await pesanGambar('gemini-404')
  };
  const harap = {
    'gemini-kunci-400': M.keyGemini,
    'gemini-403': M.keyGemini,
    'gemini-lokasi': M.region,
    'gemini-kuota': M.quota,
    'gemini-gratis': M.freeTier,
    'gemini-blokir-prompt': M.blocked,
    'gemini-kosong': M.empty,
    'gemini-404': M.model,
    'gemini-413': M.tooLarge,
    'gemini-400': M.badRequest,
    'gemini-503': M.busy,
    'deepseek-401': M.keyDeepseek,
    'deepseek-402': M.balance,
    'deepseek-422': M.badRequest,
    'deepseek-429': M.quota,
    'deepseek-kosong': M.empty,
    'gambar-gratis': M.imageFreeTier,
    'gambar-blokir': M.blocked,
    'gambar-kosong': M.imageEmpty,
    'gambar-404': M.imageModel
  };
  for (const [nama, pesan] of Object.entries(harap)) assert.equal(hasil[nama], pesan, `${nama}: pesan yang tepat`);

  // Kunci belum diisi dan jaringan putus.
  const tanpaKunci = await page.evaluate(async () => {
    apiSettings = { deepseek: '', gemini: '', textProvider: 'auto' };
    try { await requestText('s', 'u'); } catch (err) { return apiErrorMessage(err); }
  });
  assert.equal(tanpaKunci, M.key, 'kunci kosong: arahkan ke Pengaturan API');
  putus = true;
  const jaringan = await page.evaluate(async () => {
    try { await fetchWithBackoff('https://api.deepseek.com/chat/completions', { method: 'POST', body: '{}' }, 0); } catch (err) { return apiErrorMessage(err); }
  });
  putus = false;
  assert.equal(jaringan, M.network, 'jaringan putus: draf tersimpan');
  assert.equal(await page.evaluate(() => apiErrorMessage(new SyntaxError('Unexpected token'))), M.badOutput, 'JSON rusak: minta buat ulang');

  // Semua pesan: Bahasa Indonesia, menyebut langkah, tanpa kode HTTP, jargon, atau em dash.
  for (const [nama, pesan] of Object.entries(M)) {
    assert.ok(!/\b(4\d\d|5\d\d)\b|HTTP|Failed to fetch|error|exception|quota exceeded/i.test(pesan), `${nama}: tanpa jargon teknis`);
    assert.ok(!pesan.includes('\u2014'), `${nama}: tanpa em dash`);
    assert.ok(/klik|coba|isi|aktifkan|pakai|matikan|tunggu|periksa|tersimpan/i.test(pesan), `${nama}: ada langkah perbaikan`);
  }

  // Di layar: Uji koneksi Gemini dengan kunci salah menampilkan pesan Gemini dan tombol panduan.
  aktif = 'gemini-kunci-400';
  await page.evaluate(() => openApiSettings());
  await page.locator('#gemini-api-key').fill('AIza-salah');
  await page.evaluate(() => testApiConnection('gemini'));
  const status = page.locator('#gemini-test-status');
  assert.ok((await status.textContent()).includes(M.keyGemini), 'Uji koneksi: pesan kunci Gemini');
  assert.equal(await status.locator('[data-guide-link]').count(), 1, 'Uji koneksi: tombol panduan API Key');
  await page.evaluate(() => { deleteApiKey('gemini'); closeApiSettings(); });

  // Toast saldo DeepSeek membawa tombol panduan, toast diblokir tidak.
  await page.evaluate(m => { showToast(m.balance); showToast(m.blocked); }, M);
  const toasts = page.locator('#toast-container > div');
  assert.equal(await toasts.nth(0).locator('[data-guide-link]').count(), 1, 'toast saldo: tombol panduan');
  assert.equal(await toasts.nth(1).locator('[data-guide-link]').count(), 0, 'toast diblokir: tanpa tombol panduan');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'tanpa scroll horizontal di 375px');

  assert.deepEqual(errors, [], 'tanpa error JavaScript');
  console.log('Uji pesan error lolos: kunci Gemini (400/403) dan DeepSeek (401), kunci kosong, lokasi, kuota, paket gratis teks dan gambar, saldo DeepSeek, diblokir filter (prompt dan gambar), jawaban kosong teks dan gambar, model 404 teks dan gambar, 413, 400/422, server sibuk, jaringan putus, JSON rusak, semua pesan tanpa jargon dan em dash, Uji koneksi dan toast dengan tombol panduan, 375px.');
} finally {
  await browser.close();
}
