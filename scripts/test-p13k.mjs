// Uji P13k (perapian UI/UX set foto identitas, 9 Des 2026):
// 13k-1 set identitas jadi kartu sendiri di bawah Wajah dan penampilan, sebelum Character Sheet dan pose.
// 13k-2 tiap slot satu baris ringkas; lima foto opsional di lipatan yang default tertutup.
// 13k-3 Unggah, Buat dari foto depan, dan Salin prompt menempel di baris slotnya; daftar terpisah hilang.
// 13k-4 label slot tanpa garis miring dua arti.
// 13k-5 tombol massal menyebut jumlah slot kosong dan biaya sekali; Salin prompt memberi konfirmasi menetap.
// 13k-6 referensi, hasil, dan lokasi berlabel berbeda.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const ANGLES = ['set-face-front', 'set-face-34', 'set-face-side', 'set-half-front', 'set-half-34', 'set-half-side', 'set-full-front', 'set-full-34', 'set-back'];

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const aiCalls = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/generativelanguage|deepseek/.test(req.url())) aiCalls.push(req.url()); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    assert.equal(await page.evaluate(() => Boolean(apiSettings.gemini || apiSettings.deepseek)), false, 'uji berjalan tanpa API Key');
    await page.evaluate(() => goToStep(2));
    const card = page.locator('#identity-set-wrap');

    // ===== 13k-1: letak =====
    const order = await page.evaluate(() => {
      const id = document.getElementById('identity-set-wrap');
      const before = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return {
        inResult: Boolean(id.closest('[aria-labelledby="result-char-title"]')),
        afterForm: before(document.getElementById('char-form-title'), id),
        beforeLocation: before(id, document.getElementById('location-card')),
        beforeSheet: before(id, document.getElementById('character-sheet-text')),
        beforePoses: before(id, document.getElementById('poses-title'))
      };
    });
    // P13l: kartu foto identitas selebar layar, di atas Wajah dan penampilan.
    assert.deepEqual(order, { inResult: false, afterForm: false, beforeLocation: true, beforeSheet: true, beforePoses: true }, `${tag}: 13l set identitas di luar Hasil karakter, sebelum formulir`);
    const tops = await page.evaluate(() => ['identity-set-wrap', 'character-sheet-text', 'poses-title'].map(id => document.getElementById(id).getBoundingClientRect().top));
    if (viewport.width < 1024) {
      assert.ok(tops[0] < tops[1] && tops[0] < tops[2], `${tag}: 13k-1 set identitas tampil sebelum Character Sheet dan pose`);
    }

    // ===== 13k-2 (disesuaikan 1.37.0): kartu ringkas, sebelum Sheet cukup satu baris penanda =====
    const wide = viewport.width >= 1024;
    assert.equal(await page.locator('#identity-extra').count(), 0, `${tag}: lipatan Cara lanjutan foto tiap sudut sudah dihapus`);
    const visibleRows = await card.locator('[data-identity-row]').evaluateAll(els => els.filter(el => el.checkVisibility()).map(el => el.dataset.identityRow));
    assert.deepEqual(visibleRows, ['set-front'], `${tag}: hanya foto depan yang terlihat`);
    assert.equal((await page.locator('#angle-count').textContent()).trim(), '0 dari 9', `${tag}: hitungan 9 sudut`);
    assert.equal(await card.locator('[data-angle-wait]').count(), 1, `${tag}: sebelum Sheet satu baris penanda`);
    const cardHeight = await card.evaluate(el => el.getBoundingClientRect().height);
    assert.ok(cardHeight < (wide ? 1000 : 1800), /* 1.37.0: tiga kartu langkah bertumpuk di HP, sekitar 1765px */ `${tag}: 13k-2 kartu kosong ringkas (${Math.round(cardHeight)}px)`);
    const thumbH = await card.locator('[data-identity-row="set-front"] .identity-thumb').evaluate(el => el.getBoundingClientRect().height);
    assert.ok(thumbH <= 72, `${tag}: 13k-2 thumbnail kecil, bukan kotak gambar besar`);

    // ===== 13k-3: tombol menempel di petaknya =====
    const front = card.locator('[data-identity-row="set-front"]');
    assert.ok(await front.locator('[data-identity-upload="set-front"]').isVisible(), `${tag}: 13k-3 foto depan punya Unggah`);
    await page.locator('[data-angle-manual]').click();
    for (const id of ANGLES) {
      assert.ok(await card.locator(`[data-angle-ubah="${id}"]`).isVisible(), `${tag}: 13k-3 tombol Isi di petak ${id}`);
    }
    assert.equal(await card.locator('.angle-tile [data-identity-generate], .angle-tile [data-identity-copy]').count(), 0, `${tag}: petak cukup satu tombol`);
    assert.equal(await page.locator('#identity-angle-list, [data-identity-angle]').count(), 0, `${tag}: 13k-3 daftar sudut terpisah sudah dihapus`);
    assert.equal(await page.evaluate(() => document.getElementById('step-2').innerText.includes('Buat foto lain dari foto depan')), false, `${tag}: 13k-3 sub-bagian Buat foto lain dari foto depan hilang`);
    const labels = await card.locator('.angle-label').allTextContents();
    const cardText = await card.innerText();
    for (const label of labels) {
      const times = cardText.split(label).length - 1;
      assert.equal(times, 1, `${tag}: 13k-3 label ${label} muncul sekali (${times})`);
    }
    const tap = await card.locator('.identity-row-actions button, .angle-ubah').evaluateAll(els => els.every(el => {
      // Dibulatkan: tata letak pecahan kadang mengukur 43,9999px untuk tombol 44px.
      const r = el.getBoundingClientRect();
      return Math.round(r.height) >= 44 && Math.round(r.width) >= 44;
    }));
    assert.ok(tap, `${tag}: tombol minimal 44x44px`);

    // ===== 13k-4: label tidak ambigu, sama dengan panel Sheet =====
    assert.deepEqual(labels, ['01. Wajah depan', '02. Wajah tiga perempat', '03. Wajah samping', '04. Setengah badan depan', '05. Setengah badan tiga perempat', '06. Setengah badan samping', '07. Badan penuh depan', '08. Badan penuh tiga perempat', '09. Badan penuh belakang'], `${tag}: 13k-4 label sudut`);
    assert.ok(labels.every(label => !label.includes('/')), `${tag}: 13k-4 tidak ada label bergaris miring`);

    // ===== 13k-5: tombol massal (hanya tampil bila Gemini Key terpasang) =====
    const bulk = page.locator('#btn-generate-set-label');
    assert.ok(await page.locator('#identity-set-generate').isHidden(), `${tag}: tombol massal tersembunyi tanpa key`);
    assert.equal(cardText.split('US$0,101').length - 1, 0, `${tag}: tanpa key tidak ada harga yang membingungkan`);
    await page.evaluate(() => { apiSettings.gemini = 'uji'; renderIdentitySet(); });
    await page.waitForSelector('#identity-set-generate:not(.hidden)');
    assert.equal(await bulk.textContent(), 'Buat 9 sudut yang kosong (total sekitar US$0,91)', `${tag}: 13k-5 nama tombol massal sesuai 9 sudut kosong`);
    assert.equal((await card.innerText()).split('US$0,101').length - 1, 1, `${tag}: 13l harga per foto disebut sekali, di bawah tombol`);
    await page.evaluate(async px => {
      await writeIdentitySet(getActiveProject(), 'a', [{ id: 'set-front', label: 'Potret wajah depan', dataUrl: px }, { id: 'set-back', label: 'Badan penuh belakang', dataUrl: px }]);
    }, PIXEL);
    await page.waitForFunction(() => document.getElementById('btn-generate-set-label').textContent.startsWith('Buat 8'));
    assert.equal(await bulk.textContent(), 'Buat 8 sudut yang kosong (total sekitar US$0,81)', `${tag}: 13k-5 angka ikut sudut kosong, foto depan tidak dihitung`);
    assert.equal((await card.locator('[data-identity-row="set-front"] [data-row-state]').textContent()).trim(), 'Sudah ada foto', `${tag}: baris depan menandai foto ada`);
    await page.evaluate(() => { apiSettings.gemini = ''; return generateIdentitySet(); });
    assert.ok((await page.locator('#identity-set-status').textContent()).startsWith('Atur API Key Gemini dulu'), `${tag}: tombol massal tanpa key memberi pesan`);
    await page.evaluate(() => { apiSettings.gemini = 'uji'; renderIdentitySet(); });
    await page.evaluate(async () => { await writeIdentitySet(getActiveProject(), 'a', ANGLE_SLOTS.map(s => ({ id: s.id, label: s.label, dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }))); });
    await page.waitForFunction(() => document.getElementById('identity-set-generate').classList.contains('hidden'));
    assert.equal(await page.locator('#angle-count').textContent(), '9 dari 9', `${tag}: hitungan penuh, tombol massal hilang`);
    await page.evaluate(async () => { await writeIdentitySet(getActiveProject(), 'a', []); apiSettings.gemini = ''; renderIdentitySet(); });

    // ===== 13k-6: pembeda referensi, hasil, lokasi =====
    const kinds = await page.evaluate(() => ['referensi', 'hasil', 'lokasi'].map(kind => {
      const el = document.querySelector(`#step-2 .kind-tag[data-kind="${kind}"]`);
      const scope = el.closest('section, fieldset, .space-y-3');
      return { text: el.textContent.trim(), hint: Boolean(scope.querySelector('[data-kind-hint]')) };
    }));
    assert.deepEqual(kinds, [{ text: 'Referensi', hint: true }, { text: 'Hasil', hint: true }, { text: 'Lokasi', hint: true }], `${tag}: 13k-6 tiga label pembeda dengan petunjuk`);
    assert.ok((await card.locator('[data-kind-hint]').textContent()).includes('dipakai Flow untuk mengenali karakter'), `${tag}: 13k-6 petunjuk referensi`);

    // Tokoh 2 di mode dialog: judul kartu ikut tokoh yang diatur.
    await page.evaluate(() => { setCastMode('duo'); setCastSlot('b'); });
    assert.equal(await page.locator('#identity-set-title').textContent(), 'Character Sheet Tokoh 2 dari 1 foto', `${tag}: judul kartu Tokoh 2`);
    await page.evaluate(() => { setCastSlot('a'); setCastMode('solo'); });

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: Langkah 2 tanpa scroll horizontal`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tidak ada permintaan AI`);
    await context.close();
  }
  console.log('test-p13k: lulus');
} finally {
  await browser.close();
}
