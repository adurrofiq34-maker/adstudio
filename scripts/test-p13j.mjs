// Uji P13j (foto identitas dan pose, 9 Des 2026):
// 13j-1 foto identitas selain wajah depan berlabel Opsional; foto bisa dibuat dari foto depan
//       (menolak tanpa API Key dengan pesan jelas, memakai foto depan sebagai acuan).
//       P13aa: tombol per baris dihapus; generate lewat tombol massal yang muncul bila ada
//       Gemini Key, plus Buat ulang kecil di baris yang sudah berisi.
// 13j-2 teks penjelas 4 variasi pose dan label pose per adegan di Render.
// 13j-3 PDF panduan yang disajikan memuat cap versi package.json (bukan salinan lama).
// 13j-4 gagal terjemahan Product Sheet menyebut sebabnya, atau "alasan tidak diketahui".
// Tanpa API Key asli: permintaan Gemini disimulasikan di halaman. Profil browser kosong.
// Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { versiPdf } from './versi-pdf.mjs';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PIXEL_DATA = PIXEL.split(',')[1];
const SHEET_ID = 'Botol kaca BIRU TUA, tutup HITAM, label MERAH bertuliskan UJI2.';
const VERSI = JSON.parse(readFileSync('package.json', 'utf8')).version;

// ===== 13j-3: PDF panduan berisi cap versi =====
assert.equal(versiPdf('static/panduan/panduan-adstudio.pdf'), VERSI, '13j-3: PDF di static/panduan bercap versi aplikasi');
assert.equal(versiPdf('dist/panduan/panduan-adstudio.pdf'), VERSI, '13j-3: PDF yang disajikan di /panduan/ bercap versi aplikasi');
const panduan = readFileSync('docs/panduan/panduan.html', 'utf8');
const halaman = (panduan.match(/<section class="page/g) || []).length;
const kaki = (panduan.match(new RegExp(`class="foot"><span>[^<]*versi ${VERSI.replace(/\./g, '\\.')}</span>`, 'g')) || []).length;
assert.equal(kaki, halaman - 1, '13j-3: kaki setiap halaman isi memuat versi');
assert.ok(panduan.includes(`<strong>Versi ${VERSI}</strong>`), '13j-3: sampul memuat versi');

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
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    assert.equal(await page.evaluate(() => Boolean(apiSettings.gemini || apiSettings.deepseek)), false, 'uji berjalan tanpa API Key');
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

    // ===== 13j-1: label opsional dan cara membuat foto dari foto depan =====
    await page.evaluate(() => goToStep(2));
    const grid = page.locator('#identity-set-wrap');
    // P13k: lima foto opsional ada di lipatan Foto tambahan; buka untuk memeriksa tombolnya.
    await page.evaluate(() => { document.getElementById('identity-extra').open = true; });
    assert.equal(await grid.locator('[data-slot-tag="main"]').count(), 1, `${tag}: satu foto utama`);
    assert.equal((await grid.locator('[data-slot-tag="main"]').textContent()).trim(), 'Foto utama', `${tag}: wajah depan berlabel Foto utama`);
    assert.equal(await grid.locator('[data-identity-row="set-front"] [data-slot-tag="main"]').count(), 1, `${tag}: label utama di slot wajah depan`);
    assert.equal(await grid.locator('[data-slot-tag="optional"]').count(), 8, `${tag}: delapan foto lain berlabel Opsional (P13u)`);
    assert.equal(await grid.locator('[data-identity-upload]').count(), 9, `${tag}: kesembilan kolom unggah ada (P13u)`);
    assert.ok((await page.locator('[data-identity-optional]').textContent()).includes('tanpa itu AdStudio tetap jalan'), `${tag}: teks opsional`);
    const freeKey = page.locator('[data-identity-free-key]');
    assert.ok(await freeKey.isVisible(), `${tag}: catatan tanpa key tampil`);
    assert.ok((await freeKey.textContent()).includes('pakai Salin prompt Character Sheet di langkah 2'), `${tag}: catatan tanpa key menunjuk jalur utama`);
    const flowNote = await page.locator('[data-identity-flow-note]').textContent();
    assert.ok(flowNote.includes('Bawa ke Flow bila karaktermu sering menoleh') && flowNote.includes('bukan per adegan'), `${tag}: penjelasan Flow di dekat set identitas`);

    // P13aa: baris cukup Unggah; tanpa Gemini Key tidak ada tombol generate dan tidak ada Salin prompt per baris.
    const rows = page.locator('#identity-extra-grid [data-identity-row]');
    assert.equal(await rows.count(), 8, `${tag}: delapan baris sudut selain wajah depan (P13u)`);
    assert.equal(await page.locator('#identity-set-wrap [data-identity-generate], #identity-set-wrap [data-identity-copy]').count(), 0, `${tag}: tanpa tombol generate dan Salin prompt per baris`);
    assert.ok(await page.locator('#identity-set-generate').isHidden(), `${tag}: tombol massal tersembunyi tanpa Gemini Key`);
    assert.equal(await page.evaluate(() => typeof identityCopyPrompt), 'undefined', `${tag}: prompt salin per sudut dihapus`);
    const tap = await page.locator('#identity-set-wrap .identity-row-actions .chip-btn').evaluateAll(els => els.every(el => el.offsetHeight >= 44));
    assert.ok(tap, `${tag}: tombol unggah setinggi minimal 44px`);

    // Tanpa API Key (dipanggil langsung): pesan jelas, tidak ada permintaan.
    await page.evaluate(() => {
      window.__img = { calls: 0, payloads: [], fail: null };
      requestGeminiImage = async payload => {
        __img.calls += 1;
        __img.payloads.push(payload);
        if (__img.fail) throw __img.fail;
        return { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: __px } }] } }] };
      };
    });
    await page.evaluate(d => { window.__px = d; }, PIXEL_DATA);
    await page.evaluate(() => generateIdentityAngle('set-left'));
    const status = page.locator('#identity-angle-status');
    assert.ok((await status.textContent()).startsWith('Atur API Key Gemini dulu.'), `${tag}: tanpa key ada pesan Atur API Key Gemini dulu`);
    assert.ok((await status.textContent()).includes('Salin prompt Character Sheet'), `${tag}: tanpa key diarahkan ke Salin prompt Character Sheet`);
    assert.equal(await page.evaluate(() => __img.calls), 0, `${tag}: tanpa key tidak ada permintaan gambar`);

    // Dengan key tetapi tanpa foto depan: tombol massal muncul, diminta foto depan dulu.
    await page.evaluate(() => {
      apiSettings.gemini = 'uji';
      const c = castCharacter(getActiveProject(), 'a');
      c.setImages = [];
      c.images = (c.images || []).map(img => ({ ...img, dataUrl: '' }));
      renderIdentitySet();
    });
    assert.ok(await page.locator('#identity-set-generate').isVisible(), `${tag}: tombol massal tampil dengan Gemini Key`);
    assert.ok(await freeKey.isHidden(), `${tag}: catatan tanpa key disembunyikan saat key ada`);
    await page.evaluate(() => generateIdentityAngle('set-left'));
    assert.ok((await status.textContent()).includes('foto wajah depan dulu'), `${tag}: tanpa foto depan diminta foto depan`);
    assert.equal(await page.evaluate(() => __img.calls), 0, `${tag}: tanpa foto depan tidak ada permintaan`);

    // Dengan key dan foto depan: satu foto dibuat dengan foto depan sebagai acuan.
    await page.evaluate(async px => {
      const p = getActiveProject();
      await writeIdentitySet(p, 'a', [{ id: 'set-front', label: 'Potret wajah depan', dataUrl: px }]);
    }, PIXEL);
    for (const id of ['set-left', 'set-right', 'set-back']) {
      await page.evaluate(slot => generateIdentityAngle(slot), id);
      await page.waitForFunction(slot => (castCharacter(getActiveProject(), 'a').setImages || []).some(img => img.id === slot && img.dataUrl), id);
    }
    const made = await page.evaluate(() => ({
      calls: __img.calls,
      ids: castCharacter(getActiveProject(), 'a').setImages.map(img => img.id),
      parts: __img.payloads.map(p => p.contents[0].parts),
      status: document.getElementById('identity-angle-status').textContent
    }));
    assert.equal(made.calls, 3, `${tag}: satu permintaan per sudut`);
    assert.deepEqual(made.ids, ['set-front', 'set-left', 'set-right', 'set-back'], `${tag}: kiri, kanan, belakang terisi dari 1 foto depan`);
    assert.ok(made.parts.every(parts => parts.some(part => part.inlineData?.data === PIXEL_DATA)), `${tag}: foto depan dikirim sebagai acuan`);
    assert.ok(made.parts[0][0].text.includes('Keep the exact same person') && made.parts[0][0].text.includes('left side profile'), `${tag}: prompt orang yang sama, sudut kiri`);
    assert.ok(made.parts[2][0].text.includes('full-body shot'), `${tag}: prompt belakang / badan penuh`);
    assert.ok(made.status.includes('berhasil dibuat dari foto depan'), `${tag}: status berhasil`);
    assert.ok((await page.locator('[data-identity-row="set-left"] [data-row-state]').textContent()).includes('Sudah ada foto'), `${tag}: baris sudut menandai foto sudah ada`);
    // Buat ulang kecil hanya di baris yang sudah berisi, dan hanya dengan Gemini Key.
    assert.equal((await page.locator('[data-identity-generate="set-left"]').textContent()).trim(), 'Buat ulang', `${tag}: baris berisi punya Buat ulang`);
    assert.equal(await page.locator('[data-identity-generate="set-expression"]').count(), 0, `${tag}: baris kosong tanpa Buat ulang`);
    assert.equal(await page.locator('[data-identity-row="set-front"] [data-identity-generate]').count(), 0, `${tag}: wajah depan tanpa tombol buat`);

    // Gagal karena key gratis: pesan billing dan arahan ke Salin prompt Character Sheet.
    await page.evaluate(() => { __img.fail = { status: 429, freeTierBlocked: true, provider: 'gemini' }; });
    await page.evaluate(() => generateIdentityAngle('set-expression'));
    await page.waitForFunction(() => document.getElementById('identity-angle-status').textContent.includes('paket gratis'));
    assert.ok((await status.textContent()).includes('Salin prompt Character Sheet'), `${tag}: gagal key gratis diarahkan ke Salin prompt Character Sheet`);

    // 13ab-2: tanpa mode manual. Tanpa Gemini Key tombol massal disembunyikan, jalur tanpa key ditulis sekali.
    await page.evaluate(() => { apiSettings.gemini = ''; renderIdentitySet(); });
    assert.ok(await page.locator('#identity-set-generate').isHidden(), `${tag}: tombol massal tersembunyi tanpa Gemini Key`);
    assert.ok(await freeKey.isVisible(), `${tag}: catatan jalur tanpa key tampil tanpa Gemini Key`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 2 tanpa scroll horizontal`);

    // ===== 13j-2 / 13ab-2: penjelasan pose di Render, label hanya bila foto pose ada =====
    await page.evaluate(() => { goToStep(7); });
    assert.ok((await page.locator('[data-render-pose-note]').textContent()).includes('Foto acuan gerak di Langkah 2 opsional'), `${tag}: teks pose di Render`);
    assert.equal(await page.locator('[data-scene-pose]').count(), 0, `${tag}: tanpa foto pose, kartu adegan tidak menyebut pose`);
    await page.evaluate(() => {
      const p = getActiveProject();
      const px = (() => { const c = document.createElement('canvas'); c.width = c.height = 4; c.getContext('2d').fillRect(0, 0, 4, 4); return c.toDataURL('image/png'); })();
      p.character.images = castPoses(p, 'a').map(pose => ({ id: pose.id, label: pose.label, dataUrl: px }));
      renderFlowWorkbench();
    });
    const renderIdentity = await page.locator('[data-render-identity-note]').textContent();
    // P14c (1.34.0): acuan wajah utama = foto wajah depan, Character Sheet pendukung.
    assert.ok(renderIdentity.includes('Satu potret wajah depan yang sama') && renderIdentity.includes('Character Sheet menjadi pendukung'), `${tag}: penjelasan foto identitas di Render`);
    const sceneCount = await page.evaluate(() => getActiveProject().storyboard.length);
    const labels = await page.locator('[data-scene-pose]').allTextContents();
    assert.equal(labels.length, sceneCount, `${tag}: label pose di tiap adegan`);
    if (sceneCount === 4) assert.deepEqual(labels.map(l => l.slice(0, 6)), ['Pose 1', 'Pose 2', 'Pose 3', 'Pose 4'], `${tag}: 4 adegan memakai pose 1 sampai 4`);
    // Enam adegan: pose 1 dan 4 dipakai ulang, labelnya menyebut adegan lain.
    const six = await page.evaluate(() => {
      const p = getActiveProject();
      const saved = p.storyboard;
      p.storyboard = [0, 1, 2, 3, 4, 5].map(i => ({ ...saved[i % saved.length] }));
      const out = p.storyboard.map((_, i) => scenePoseLabel(p, i));
      p.storyboard = saved;
      return out;
    });
    assert.ok(six[0].startsWith('Pose 1') && six[0].includes('dipakai ulang di adegan 5'), `${tag}: adegan 1 menyebut pose dipakai ulang di adegan 5`);
    assert.ok(six[4].startsWith('Pose 1') && six[4].includes('sama dengan adegan 1'), `${tag}: adegan 5 menyebut sama dengan adegan 1`);
    assert.ok(six[5].startsWith('Pose 4') && six[3].includes('dipakai ulang di adegan 6'), `${tag}: adegan terakhir pose 4, dipakai ulang`);
    assert.ok(six[1].startsWith('Pose 2') && !six[1].includes('dipakai ulang'), `${tag}: pose yang tidak diulang tanpa catatan`);
    assert.ok(await noHorizontalScroll(), `${tag}: Render tanpa scroll horizontal`);

    // ===== 13j-4: sebab gagal terjemahan Product Sheet =====
    await page.evaluate(sheet => {
      const p = getActiveProject();
      p.product.kind = 'fisik';
      p.product.sheet = sheet;
      p.product.sheetEn = '';
      p.product.sheetEnFor = '';
      apiSettings.gemini = 'uji';
      window.__trErr = null;
      requestText = async () => { await new Promise(r => setTimeout(r, 10)); throw __trErr; };
      saveToStorage();
      goToStep(1);
      document.getElementById('product-adv').open = true;
    }, SHEET_ID);
    const cases = [
      [{ status: 400, detail: 'API key not valid. Please pass a valid API key.', provider: 'gemini' }, 'API Key tidak valid atau sudah tidak aktif'],
      [{ status: 403, detail: 'This API method requires billing to be enabled.', provider: 'gemini' }, 'Billing di proyek Google Cloud belum aktif'],
      [{ status: 429, detail: 'Resource has been exhausted', provider: 'gemini' }, 'Kuota habis'],
      [{ network: true, provider: 'gemini' }, 'Gagal terhubung'],
      [{ status: 400, detail: 'something odd', provider: 'gemini' }, 'Gagal diterjemahkan (alasan tidak diketahui dari layanan). Coba tombol Terjemahkan lagi, atau tulis Product Sheet langsung dalam bahasa Inggris.']
    ];
    const seen = new Set();
    for (const [err, expected] of cases) {
      await page.evaluate(e => { __trErr = e; retryProductSheetTranslate(); }, err);
      await page.waitForFunction(() => productSheetTranslateStatus(getActiveProject()) === 'failed');
      const text = await page.locator('#prod-sheet-lang').textContent();
      assert.ok(text.includes(expected), `${tag}: gagal ${JSON.stringify(err)} menampilkan "${expected}", dapat "${text}"`);
      assert.ok(await page.locator('#prod-sheet-lang button', { hasText: 'Terjemahkan lagi' }).isVisible(), `${tag}: tombol Terjemahkan lagi tetap ada`);
      seen.add(text);
    }
    assert.equal(seen.size, cases.length, `${tag}: pesan gagal berbeda untuk tiap sebab`);
    // Pesan yang sama di Render.
    await page.evaluate(() => goToStep(7));
    const flowWarn = page.locator('[data-product-sheet-warn="flow"]');
    if (await flowWarn.count()) assert.ok((await flowWarn.textContent()).includes('alasan tidak diketahui'), `${tag}: Render memakai pesan sebab yang sama`);
    await page.evaluate(() => { apiSettings.gemini = ''; });

    // ===== Versi =====
    assert.equal(await page.evaluate(() => APP_VERSION), VERSI, `${tag}: versi aplikasi sama dengan package.json`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
    console.log(`P13j ${tag}: lulus`);
  }
} finally {
  await browser.close();
}
