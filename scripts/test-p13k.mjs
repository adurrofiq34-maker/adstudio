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
const OPTIONAL = ['set-left', 'set-right', 'set-half-front', 'set-back', 'set-expression', 'set-detail', 'set-full-front', 'set-full-side'];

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

    // ===== 13k-2: baris ringkas, lipatan tertutup =====
    // P13x: foto tiap sudut ada di Cara lanjutan, tertutup di semua ukuran untuk proyek tanpa foto sudut.
    const wide = viewport.width >= 1024;
    assert.equal(await page.locator('#identity-extra').evaluate(el => el.open), false, `${tag}: Cara lanjutan tertutup`);
    assert.equal((await page.locator('#identity-extra > summary .adv-title').textContent()).trim(), 'Cara lanjutan: foto tiap sudut dan generate dengan API Key', `${tag}: 13k-2 judul lipatan (13y-3: Buat 9 foto pindah ke sini)`);
    const visibleRows = await card.locator('[data-identity-row]').evaluateAll(els => els.filter(el => el.checkVisibility()).map(el => el.dataset.identityRow));
    assert.deepEqual(visibleRows, ['set-front'], `${tag}: hanya foto depan yang terlihat`);
    assert.equal((await page.locator('#identity-extra-count').textContent()).trim(), '0 dari 8', `${tag}: 13k-2 hitungan di lipatan`);
    const cardHeight = await card.evaluate(el => el.getBoundingClientRect().height);
    assert.ok(cardHeight < (wide ? 1300 : 1600), /* P13t/P13u: 8 petak = 2 baris di desktop. P13x: kartu memuat jalur 1 foto (salin prompt, unggah Sheet), 375px sekitar 1500px */ `${tag}: 13k-2 set kosong ringkas, 1.16.0 setinggi 1699-2067px (${Math.round(cardHeight)}px)`);
    const thumbH = await card.locator('[data-identity-row="set-front"] .identity-thumb').evaluate(el => el.getBoundingClientRect().height);
    assert.ok(thumbH <= 72, `${tag}: 13k-2 thumbnail kecil, bukan kotak gambar besar`);

    // ===== 13k-3: tombol menempel di barisnya =====
    await page.locator('#identity-extra > summary').click();
    assert.equal(await page.locator('#identity-extra').evaluate(el => el.open), true, `${tag}: lipatan bisa dibuka`);
    const front = card.locator('[data-identity-row="set-front"]');
    assert.ok(await front.locator('[data-identity-upload="set-front"]').isVisible(), `${tag}: 13k-3 foto depan punya Unggah`);
    for (const id of OPTIONAL) {
      const row = card.locator(`[data-identity-row="${id}"]`);
      assert.ok(await row.locator(`[data-identity-upload="${id}"]`).isVisible(), `${tag}: 13k-3 Unggah di baris ${id}`);
      assert.ok(await row.locator(`[data-identity-generate="${id}"]`).isVisible(), `${tag}: 13k-3 Buat dari foto depan di baris ${id}`);
      assert.ok(await row.locator(`[data-identity-copy="${id}"]`).isVisible(), `${tag}: 13k-3 Salin prompt di baris ${id}`);
    }
    assert.equal(await page.locator('#identity-angle-list, [data-identity-angle]').count(), 0, `${tag}: 13k-3 daftar sudut terpisah sudah dihapus`);
    assert.equal(await page.evaluate(() => document.getElementById('step-2').innerText.includes('Buat foto lain dari foto depan')), false, `${tag}: 13k-3 sub-bagian Buat foto lain dari foto depan hilang`);
    const labels = await card.locator('.identity-row-label').allTextContents();
    const cardText = await card.innerText();
    for (const label of labels) {
      const times = cardText.split(label).length - 1;
      assert.equal(times, 1, `${tag}: 13k-3 label ${label} muncul sekali (${times})`);
    }
    const tap = await card.locator('.identity-row-actions button').evaluateAll(els => els.every(el => {
      // Dibulatkan: tata letak pecahan kadang mengukur 43,9999px untuk tombol 44px.
      const r = el.getBoundingClientRect();
      return Math.round(r.height) >= 44 && Math.round(r.width) >= 44;
    }));
    assert.ok(tap, `${tag}: tombol baris minimal 44x44px`);

    // ===== 13k-4: label tidak ambigu =====
    assert.deepEqual(labels, ['Potret wajah depan', 'Samping kiri', 'Samping kanan', 'Setengah badan depan', 'Belakang (full body)', 'Close-up ekspresi', 'Detail pakaian dan aksesoris', 'Badan penuh depan', 'Badan penuh samping'], `${tag}: 13k-4 label slot`);
    assert.ok(labels.every(label => !label.includes('/')), `${tag}: 13k-4 tidak ada label bergaris miring`);
    assert.equal(await page.locator('#identity-set-count').textContent(), '0 dari 9 terisi', `${tag}: 13k-4 penghitung 9 slot (P13u)`);

    // ===== 13k-5: tombol massal dan konfirmasi Tersalin =====
    const bulk = page.locator('#btn-generate-set-label');
    assert.equal(await bulk.textContent(), 'Buat 9 foto identitas (total sekitar US$0,60)', `${tag}: 13k-5 nama tombol massal sesuai 9 slot kosong`);
    assert.equal(cardText.split('US$0,067').length - 1, 1, `${tag}: 13l harga per foto disebut sekali, di bawah tombol`);
    await page.evaluate(async px => {
      await writeIdentitySet(getActiveProject(), 'a', [{ id: 'set-front', label: 'Potret wajah depan', dataUrl: px }]);
    }, PIXEL);
    assert.equal(await bulk.textContent(), 'Buat 8 foto identitas (total sekitar US$0,54)', `${tag}: 13k-5 angka ikut slot kosong`);
    assert.equal((await card.locator('[data-identity-row="set-front"] [data-row-state]').textContent()).trim(), 'Sudah ada foto', `${tag}: baris depan menandai foto ada`);
    await page.locator('#btn-generate-set').click();
    assert.ok((await page.locator('#identity-set-status').textContent()).startsWith('Atur API Key Gemini dulu'), `${tag}: tombol massal tanpa key memberi pesan`);
    const copyBtn = card.locator('[data-identity-copy="set-left"]');
    await copyBtn.click();
    assert.equal((await copyBtn.textContent()).trim(), 'Tersalin', `${tag}: 13k-5 tombol berubah jadi Tersalin`);
    assert.ok((await page.locator('#toast-container').innerText()).includes('Prompt Samping kiri tersalin'), `${tag}: 13k-5 toast Tersalin tampil`);
    await page.waitForTimeout(1800);
    assert.ok((await page.locator('#identity-angle-status').textContent()).includes('Prompt Samping kiri tersalin'), `${tag}: 13k-5 konfirmasi menetap di baris status`);
    await page.evaluate(async () => { await writeIdentitySet(getActiveProject(), 'a', IDENTITY_SET_SLOTS.map(s => ({ id: s.id, label: s.label, dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }))); });
    assert.equal(await bulk.textContent(), 'Semua foto sudah terisi', `${tag}: 13k-5 tombol saat semua terisi`);
    assert.equal(await page.locator('#identity-extra-count').textContent(), '8 dari 8', `${tag}: hitungan lipatan penuh`);
    await page.evaluate(async () => { await writeIdentitySet(getActiveProject(), 'a', []); });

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
    assert.equal(await page.locator('#identity-set-title').textContent(), 'Foto identitas Tokoh 2', `${tag}: judul kartu Tokoh 2`);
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
