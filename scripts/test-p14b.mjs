// Uji P14b (kualitas gambar Sheet, 1.34.0, 12 Des 2026):
// (a) Sheet besar yang diunggah disimpan utuh: byte, dimensi, dan format sama di penyimpanan,
//     pratinjau, unduhan ZIP, dan setelah muat ulang. Berkas di atas 25 MB ditolak jujur.
// (b) Prompt Sheet Character, Product, Location meminta resolusi tertinggi, rasio, dan bahasa
//     realisme, tanpa frasa cacat palsu, dan sama persis dengan file docs/muse/.
// (c) Panduan Buat di Gemini memuat langkah rasio dan unduh ukuran penuh.
// (d) Foto identitas lewat API diminta di ukuran 2K dan biayanya disebut.
// Tanpa API Key sungguhan: Gemini dijawab tiruan lokal lewat page.route. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bacaMuse } from './tanam-muse.mjs';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

// Isi berkas dari ZIP tanpa kompresi (buildStoredZip): cari header lokal berdasarkan nama.
function zipEntry(buf, name) {
  for (let i = 0; i + 30 < buf.length; i++) {
    if (buf.readUInt32LE(i) !== 0x04034b50) continue;
    const size = buf.readUInt32LE(i + 18);
    const nameLen = buf.readUInt16LE(i + 26);
    const extraLen = buf.readUInt16LE(i + 28);
    const entryName = buf.slice(i + 30, i + 30 + nameLen).toString('utf8');
    const start = i + 30 + nameLen + extraLen;
    if (entryName === name) return buf.slice(start, start + size);
    i = start + size - 1;
  }
  return null;
}

function pngSize(buf) {
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const FAKE_DEFECTS = /faint acne|visible pores|acne scars|freckles added|skin blemish/i;

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const payloads = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/deepseek|gemini\.google/, route => route.abort());
    // Gambar tiruan kecil untuk jawaban API (bukan kualitas yang diuji, hanya permintaannya).
    const TINY = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';
    await page.route('https://generativelanguage.googleapis.com/**', route => {
      payloads.push(JSON.parse(route.request().postData()));
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: TINY } }] } }] }) });
    });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); window.open = () => ({ opener: 1 }); });

    // Sheet besar 1866 x 4095 PNG, dibuat di kanvas dengan detail supaya tidak trivial.
    const bigPng = Buffer.from(await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 1866; c.height = 4095;
      const g = c.getContext('2d');
      for (let y = 0; y < c.height; y += 37) for (let x = 0; x < c.width; x += 41) {
        g.fillStyle = `rgb(${(x * 7 + y) % 255},${(y * 3) % 255},${(x + y * 5) % 255})`;
        g.fillRect(x, y, 41, 37);
      }
      return c.toDataURL('image/png').split(',')[1];
    }), 'base64');
    assert.deepEqual(pngSize(bigPng), { w: 1866, h: 4095 }, `${tag}: berkas uji 1866 x 4095`);

    // ===== (a) unggah Sheet besar, tersimpan utuh =====
    await page.evaluate(() => goToStep(2));
    await page.locator('#sheet-upload-character').setInputFiles({ name: 'character-sheet.png', mimeType: 'image/png', buffer: bigPng });
    await page.waitForFunction(() => Boolean(uploadedSheet(getActiveProject(), 'CHAR_01')));
    const stored = await page.evaluate(() => {
      const img = uploadedSheet(getActiveProject(), 'CHAR_01');
      return { dataUrl: img.dataUrl, w: img.w, h: img.h };
    });
    assert.ok(stored.dataUrl.startsWith('data:image/png;base64,'), `${tag}: tetap PNG, tidak diubah jadi JPG`);
    assert.ok(Buffer.from(stored.dataUrl.split(',')[1], 'base64').equals(bigPng), `${tag}: byte Sheet sama persis dengan berkas asli`);
    assert.equal(stored.w, 1866, `${tag}: lebar tercatat`);
    assert.equal(stored.h, 4095, `${tag}: tinggi tercatat`);
    const sizeText = await page.locator('[data-sheet-size="CHAR_01"]').first().textContent();
    assert.equal(sizeText, '1866 x 4095 px, disimpan utuh', `${tag}: ukuran berkas tampil di baris Sheet`);
    const previewSrc = await page.locator('[data-sheet-upload-row="CHAR_01"] img').first().getAttribute('src');
    assert.equal(previewSrc, stored.dataUrl, `${tag}: pratinjau memakai berkas utuh`);
    const natural = await page.locator('[data-sheet-upload-row="CHAR_01"] img').first().evaluate(img => img.decode().then(() => [img.naturalWidth, img.naturalHeight]));
    assert.deepEqual(natural, [1866, 4095], `${tag}: pratinjau berdimensi asli`);

    // ZIP bahan: Sheet masuk dengan nama .png dan byte asli.
    await page.evaluate(() => goToStep(7));
    const zipDownload = page.waitForEvent('download');
    await page.evaluate(() => downloadFlowImagesZip());
    const zipBuf = await readFile(await (await zipDownload).path());
    const inZip = zipEntry(zipBuf, 'CHAR_01-character-sheet.png');
    assert.ok(inZip, `${tag}: Sheet ada di ZIP dengan ekstensi aslinya`);
    assert.ok(inZip.equals(bigPng), `${tag}: Sheet di ZIP sama persis dengan berkas asli`);
    assert.deepEqual(pngSize(inZip), { w: 1866, h: 4095 }, `${tag}: dimensi di ZIP utuh`);

    // Setelah muat ulang: byte dan ukuran tetap.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && uploadedSheet(getActiveProject(), 'CHAR_01'));
    const reloaded = await page.evaluate(() => { const img = uploadedSheet(getActiveProject(), 'CHAR_01'); return { same: img.dataUrl.length, w: img.w, h: img.h }; });
    assert.deepEqual(reloaded, { same: stored.dataUrl.length, w: 1866, h: 4095 }, `${tag}: utuh setelah muat ulang`);

    // Berkas di atas 25 MB ditolak dengan pesan jujur, Sheet lama tidak tersentuh.
    await page.evaluate(() => { window.open = () => ({ opener: 1 }); window.__toasts = []; const real = showToast; showToast = (msg, ...rest) => { window.__toasts.push(msg); return real(msg, ...rest); }; goToStep(2); });
    await page.locator('#sheet-upload-character').setInputFiles({ name: 'raksasa.png', mimeType: 'image/png', buffer: Buffer.alloc(26 * 1024 * 1024, 1) });
    const toasts = await page.evaluate(() => window.__toasts);
    assert.ok(toasts.some(t => t.includes('batasnya 25 MB') && t.includes('Simpan ulang sebagai JPG')), `${tag}: penolakan jujur di atas 25 MB (${toasts.join(' | ')})`);
    assert.equal(await page.evaluate(() => uploadedSheet(getActiveProject(), 'CHAR_01').w), 1866, `${tag}: Sheet lama tetap`);

    // ===== (b) prompt Sheet: resolusi, rasio, realisme, tanpa cacat palsu, sama dengan Muse =====
    const muse = bacaMuse();
    const ratios = { character: '3:4 portrait', product: '3:2 landscape', location: '1:1 square' };
    for (const kind of ['character', 'product', 'location']) {
      const embedded = await page.evaluate(k => museSheetText(k), kind);
      assert.equal(embedded, muse[kind], `${tag}: prompt ${kind} yang tertanam sama dengan docs/muse/`);
      const prompt = await page.evaluate(k => museSheetPrompt(getActiveProject(), k), kind);
      assert.ok(prompt.includes('highest resolution this tool supports'), `${tag}: ${kind} meminta resolusi tertinggi`);
      assert.ok(prompt.includes(`exactly **${ratios[kind]}**`), `${tag}: ${kind} menyebut rasio ${ratios[kind]}`);
      assert.ok(prompt.includes('sharp when zoomed to 100%'), `${tag}: ${kind} meminta panel tajam saat diperbesar`);
      assert.ok(prompt.includes('real photograph from a real camera'), `${tag}: ${kind} meminta foto kamera sungguhan`);
      assert.ok(/readable at 100% zoom/.test(prompt), `${tag}: ${kind} meminta tekstur terbaca`);
      // Frasa cacat palsu hanya boleh muncul di kalimat larangannya sendiri.
      const outsideBan = prompt.split('\n').filter(line => !/Do not write/.test(line)).join('\n');
      assert.ok(!FAKE_DEFECTS.test(outsideBan), `${tag}: ${kind} tanpa frasa cacat palsu`);
    }
    const charPrompt = await page.evaluate(() => museSheetPrompt(getActiveProject(), 'character'));
    assert.ok(charPrompt.includes('Write the field labels exactly as: Name, Gender, Height, Weight, Hijab. Do not translate the labels'), `${tag}: label strip persis, tidak diterjemahkan`);
    // P14c (1.34.0): strip metadata tidak digambar lagi, seluruh gambar tanpa teks.
    assert.ok(charPrompt.includes('No text anywhere in the image'), `${tag}: tanpa label di panel foto`);
    assert.ok(charPrompt.includes('No beauty filter and no skin smoothing'), `${tag}: tanpa filter kecantikan`);
    assert.ok(!charPrompt.includes('—') || muse.character.includes('—'), `${tag}: em dash hanya dari file Muse asli`);

    // ===== (c) panduan Buat di Gemini: rasio dan unduh ukuran penuh =====
    const expectRatio = { character: 'tegak 3:4', product: 'mendatar 3:2', location: 'persegi 1:1' };
    for (const kind of ['product', 'character', 'location']) {
      await page.evaluate(k => { goToStep(k === 'product' ? 1 : 2); if (k === 'location') document.getElementById('location-photo-adv').open = true; }, kind);
      const btn = page.locator(`[data-gemini-handoff="${kind}"]`).first();
      await btn.scrollIntoViewIfNeeded();
      await btn.click();
      const steps = await page.locator(`[data-gemini-steps="${kind}"]`).innerText();
      const ratioId = expectRatio[kind].split(' ')[1];
      assert.ok(steps.includes(`3. Periksa rasionya ${expectRatio[kind]}.`), `${tag}: ${kind} langkah rasio`);
      assert.ok(steps.includes(`pilih ${ratioId} dan ukuran terbesar`), `${tag}: ${kind} memilih ukuran terbesar`);
      assert.ok(steps.includes(`"Make it ${ratioId}, highest resolution"`), `${tag}: ${kind} kalimat balasan siap pakai`);
      assert.ok(steps.includes('4. Unduh Sheet-nya lewat tombol unduh di gambar (ukuran penuh bila ada), bukan tangkapan layar'), `${tag}: ${kind} unduh ukuran penuh`);
      assert.ok(steps.includes('Ukuran hasil bergantung pada model dan kuota akun Gemini kamu.'), `${tag}: ${kind} kalimat jujur soal kuota`);
      assert.ok(!steps.includes('—'), `${tag}: ${kind} tanpa em dash`);
    }

    // ===== (d) foto identitas lewat API: ukuran 2K dan biayanya =====
    await page.evaluate(() => goToStep(2));
    await page.locator('#identity-photo-0').setInputFiles({ name: 'depan.png', mimeType: 'image/png', buffer: Buffer.from(TINY, 'base64') });
    await page.waitForFunction(() => Boolean(identityFrontImage(getActiveProject().character)));
    await page.evaluate(() => { apiSettings.gemini = 'kunci-uji-lokal'; renderIdentitySet(); });
    const before = payloads.length;
    await page.evaluate(() => generateIdentityAngle('set-face-side'));
    await page.waitForFunction(() => !identityAngleBusy);
    assert.equal(payloads.length, before + 1, `${tag}: satu permintaan foto identitas`);
    assert.deepEqual(payloads.at(-1).generationConfig.imageConfig, { aspectRatio: '3:4', imageSize: '2K' }, `${tag}: diminta 2K, rasio 3:4`);
    // 1.37.0: Sheet unggahan mengisi kesembilan sudut, jadi tombol massal hanya muncul tanpa Sheet. Lepas Sheet di memori saja.
    await page.evaluate(() => { getActiveProject().sheetUploads = []; angleView.manual[`${getActiveProject().id}:a`] = true; renderIdentitySet(); });
    await page.waitForSelector('#identity-set-generate:not(.hidden)');
    const bulk = await page.locator('#btn-generate-set-label').textContent();
    assert.match(bulk, /total sekitar US\$\d+,\d\d\)$/, `${tag}: tombol massal menyebut total (${bulk})`);
    assert.ok((await page.locator('#identity-bulk-cost').textContent()).startsWith('US$0,101 per foto ukuran 2K'), `${tag}: harga 2K per foto disebut`);
    await page.evaluate(() => { apiSettings.gemini = ''; });

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: tanpa scroll horizontal`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('Uji P14b lolos: Sheet besar disimpan utuh (byte, dimensi, PNG) di penyimpanan, pratinjau, ZIP, dan setelah muat ulang; batas 25 MB jujur; prompt Sheet meminta resolusi tertinggi, rasio, panel tajam, dan foto sungguhan tanpa frasa cacat palsu, sama dengan docs/muse/; panduan Buat di Gemini memuat langkah rasio dan unduh ukuran penuh; foto identitas API 2K dengan biaya; 375px dan 1440px.');
} finally {
  await browser.close();
}
