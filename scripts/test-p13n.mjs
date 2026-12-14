// Uji P13n (perbaikan akhir layak jual, 1.20.0, 10 Des 2026):
// - 13n-1: Produk/Karakter tidak bertanda selesai dan centang Unduh foto tidak
//   tampil tanpa foto produk, foto depan, dan minimal 1 pose; setelah foto ada, tampil.
// - 13n-2: label durasi 16/32/48/64 detik, sama dengan waktu akhir adegan Langkah 6.
// - 13n-3: tombol per foto berlabel teks, tombol massal "Buat 6 foto identitas",
//   satu tombol pembuat pose dengan biaya.
// - 13n-4: catatan caption usang menyebut perubahan, contoh ejaan nama produk,
//   tanggal cek kredit bertahun.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const aiCalls = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/generativelanguage|deepseek/.test(req.url())) aiCalls.push(req.url()); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); });

    // ===== 13n-1: proyek tanpa foto =====
    await page.evaluate(() => {
      const proj = getActiveProject();
      proj.product.kind = 'fisik';
      proj.productImages = [];
      proj.character.images = [];
      proj.character.setImages = [];
      ensureFlowState(proj).setup.photos = true; // seperti setelah ZIP tanpa foto di 1.19.0
      goToStep(7);
    });
    const chip = num => page.locator(`#step-pill-${num}`);
    for (const num of [1, 2]) {
      assert.equal(await chip(num).getAttribute('data-state'), 'todo', `${tag}: langkah ${num} tanpa foto tidak selesai`);
      assert.equal(await chip(num).locator('.sr-only').textContent(), '(belum ada foto)', `${tag}: langkah ${num} menyebut belum ada foto`);
    }
    assert.equal(await chip(3).getAttribute('data-state'), 'done', `${tag}: langkah lain tetap selesai`);
    assert.equal(await page.locator('#flow-setup-photos').isChecked(), false, `${tag}: centang Unduh foto tidak tampil tanpa foto`);
    // Centang manual tanpa foto ditolak.
    await page.evaluate(() => toggleFlowSetup('photos', true));
    assert.equal(await page.locator('#flow-setup-photos').isChecked(), false, `${tag}: centang manual tanpa foto ditolak`);
    // ZIP tanpa foto tidak mencentang.
    await page.evaluate(() => { ensureFlowState(getActiveProject()).setup.photos = false; });
    const [zip] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadFlowImagesZip())]);
    assert.ok(zip.suggestedFilename().endsWith('.zip'), `${tag}: ZIP tetap terunduh`);
    assert.equal(await page.evaluate(() => ensureFlowState(getActiveProject()).setup.photos), false, `${tag}: ZIP tanpa foto tidak mencentang`);

    // Pose saja belum cukup: foto depan wajib.
    await page.evaluate(px => {
      const proj = getActiveProject();
      proj.character.images = [{ id: 'closeup', label: 'Pose 1', dataUrl: px }];
      proj.productImages = [{ id: 'prod-1', dataUrl: px }];
      goToStep(7);
    }, PIXEL);
    assert.equal(await chip(1).getAttribute('data-state'), 'done', `${tag}: produk dengan foto selesai`);
    assert.equal(await chip(2).getAttribute('data-state'), 'todo', `${tag}: karakter tanpa foto depan belum selesai`);
    // Format POV tangan tidak butuh foto depan.
    const povDone = await page.evaluate(() => {
      const proj = getActiveProject();
      const before = proj.formatId;
      proj.formatId = 'pov-hand';
      const ok = characterPhotosReady(proj);
      proj.formatId = before;
      return ok;
    });
    assert.equal(povDone, true, `${tag}: POV tangan cukup 1 pose`);
    // Produk "Cukup disebut" tidak butuh foto.
    assert.equal(await page.evaluate(() => {
      const proj = getActiveProject();
      const before = { kind: proj.product.kind, imgs: proj.productImages };
      proj.product.kind = 'disebut'; proj.productImages = [];
      const ok = productPhotosReady(proj);
      proj.product.kind = before.kind; proj.productImages = before.imgs;
      return ok;
    }), true, `${tag}: produk cukup disebut tidak butuh foto`);

    // Foto depan + 1 pose + foto produk: selesai dan centang muncul lagi.
    await page.evaluate(px => {
      const proj = getActiveProject();
      proj.character.setImages = [{ id: 'set-front', label: 'Potret wajah depan', dataUrl: px }];
      goToStep(7);
    }, PIXEL);
    assert.equal(await chip(2).getAttribute('data-state'), 'done', `${tag}: karakter dengan foto depan + pose selesai`);
    assert.equal(await chip(2).locator('.sr-only').textContent(), '(selesai)', `${tag}: label selesai kembali`);
    await page.evaluate(() => toggleFlowSetup('photos', true));
    assert.equal(await page.locator('#flow-setup-photos').isChecked(), true, `${tag}: centang Unduh foto bisa dipakai setelah foto ada`);

    // ===== 13n-2: durasi =====
    const durations = await page.evaluate(() => DURATION_OPTIONS.map(opt => [opt.scenes, opt.video, opt.label]));
    assert.deepEqual(durations, [[2, 16, '±16 detik'], [4, 32, '±32 detik'], [6, 48, '±48 detik'], [8, 64, '±64 detik']], `${tag}: label durasi = adegan × 8 detik`);
    await page.evaluate(() => { getActiveProject().durationSec = 30; goToStep(5); });
    assert.equal(await page.locator('#step-5 h1 [data-duration-label]').textContent(), '±32 detik', `${tag}: judul Langkah 5 ±32 detik`);
    assert.equal(await page.locator('#script-target-line').textContent(), 'Target: ±75 kata ≈ 30 detik bicara, untuk video ±32 detik (4 adegan)', `${tag}: satu target kata dan durasi`);
    assert.equal(await page.locator('[data-rhythm="cta"]').textContent(), '23-32d', `${tag}: bilah ritme berakhir di 32 detik`);
    assert.match(await page.locator('#word-count-badge').textContent(), /^\d+ kata dari target ±75$/, `${tag}: penghitung kata menyebut target`);
    const step5 = await page.locator('#step-5').textContent();
    assert.ok(!step5.includes('±30 detik'), `${tag}: Langkah 5 tidak lagi menulis ±30 detik`);
    await page.evaluate(() => goToStep(3));
    assert.ok(!(await page.locator('#step-3').textContent()).includes('±30 detik'), `${tag}: Langkah 3 tidak lagi menulis ±30 detik`);
    await page.evaluate(() => goToStep(6));
    const step6 = await page.locator('#step-6').textContent();
    assert.ok(!step6.includes('30 detik') && step6.includes('00:32'), `${tag}: Langkah 6 cocok dengan 00:32`);
    await page.evaluate(() => goToStep(7));
    assert.ok(!(await page.locator('#step-7').textContent()).includes('±30 detik'), `${tag}: Langkah 7 tidak lagi menulis ±30 detik`);

    // ===== 13n-3: tombol Langkah 2 =====
    await page.evaluate(() => goToStep(2));
    // P13aa: tombol per baris dihapus; generate cukup tombol massal.
    assert.equal(await page.locator('#identity-set-wrap [data-identity-generate]').count(), 0, `${tag}: tanpa tombol generate per baris tanpa key`);
    await page.evaluate(() => { getActiveProject().character.setImages = []; renderIdentitySet(); });
    assert.equal(await page.locator('#btn-generate-set-label').textContent(), 'Buat 9 sudut yang kosong (total sekitar US$0,91)', `${tag}: nama tombol massal`);
    await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
    // 13ab-2: tanpa pilihan mode; tombol pose muncul bila Gemini Key terpasang.
    await page.evaluate(() => { apiSettings.gemini = 'AIza-uji-tampilan'; renderCharacterPoses(); });
    assert.equal(await page.locator('#btn-mode-generate').count(), 0, `${tag}: tidak ada tombol pose kedua`);
    const poseButtons = await page.locator('#step-2 button:visible').evaluateAll(list => list.filter(btn => /pose|Variasi/.test(btn.textContent) && /Buat/.test(btn.textContent) && !/gratis|Salin/.test(btn.textContent)).map(btn => btn.textContent.trim()));
    assert.deepEqual(poseButtons, ['Buat 4 pose dengan Gemini (sekitar US$0,27)'], `${tag}: satu tombol pose dengan biaya`);
    await page.evaluate(() => { apiSettings.gemini = ''; renderCharacterPoses(); });

    // ===== 13n-4: caption, ejaan, tanggal =====
    await page.evaluate(() => {
      const proj = getActiveProject();
      proj.caption = { text: 'Caption lama tanpa nama.', hashtags: ['lama'], basedOn: 'beda' };
      goToStep(7);
      renderCaptionPanel();
    });
    const legacy = await page.locator('#caption-stale-note').textContent();
    assert.ok(legacy.includes('Nama produk berubah') && legacy.includes('versi lama') && legacy.includes('Buat ulang caption'), `${tag}: caption lama menyebut nama produk dan versi lama: ${legacy}`);
    await page.evaluate(() => {
      const proj = getActiveProject();
      proj.caption = { text: `Coba ${proj.product.name}`, hashtags: ['a'], basedOn: captionBasis(proj), basedOnDetail: captionBasisDetail(proj) };
      renderCaptionPanel();
    });
    assert.equal(await page.locator('#caption-stale-note').isVisible(), false, `${tag}: caption baru tidak usang`);
    await page.evaluate(() => { const proj = getActiveProject(); proj.script = `${proj.script} Yuk coba.`; renderCaptionPanel(); });
    assert.equal(await page.locator('#caption-stale-note').isVisible(), true, `${tag}: naskah berubah membuat caption usang`);
    const scriptNote = await page.locator('#caption-stale-note').textContent();
    assert.match(scriptNote, /^Naskah( adegan [\d, ]+)? berubah setelah caption ini dibuat/, `${tag}: naskah berubah disebut: ${scriptNote}`);
    await page.evaluate(() => { const proj = getActiveProject(); proj.caption.basedOn = captionBasis(proj); proj.caption.basedOnDetail = captionBasisDetail(proj); proj.product.name += ' Baru'; renderCaptionPanel(); });
    assert.ok((await page.locator('#caption-stale-note').textContent()).startsWith('Nama produk berubah setelah caption'), `${tag}: nama produk berubah disebut`);
    assert.equal(await page.locator('#caption-stale-note').textContent().then(t => t.includes('—')), false, `${tag}: tanpa em dash`);

    // Ejaan nama produk: contoh di Voice Sheet, contoh angka untuk nama berangka.
    await page.evaluate(() => { getActiveProject().product.name = 'Uji Ulang 1.13.0'; goToStep(5); renderVoiceSheet?.(); });
    const hint = page.locator('[data-voice-product-hint]');
    assert.ok((await hint.textContent()).includes('Shopee → SYO-pi'), `${tag}: contoh ejaan tampil`);
    assert.equal(await page.locator('#voice-product-sound').getAttribute('placeholder'), 'Contoh: 1.13.0 → satu titik tiga belas titik nol', `${tag}: nama berangka diberi contoh angka`);

    // Tanggal cek kredit bertahun.
    await page.evaluate(() => goToStep(7));
    const dates = await page.locator('[data-flow-date]').allTextContents();
    assert.ok(dates.length >= 2 && dates.every(d => /^\d{1,2} \p{L}+ 20\d\d$/u.test(d)), `${tag}: tanggal cek kredit bertahun: ${dates.join(' | ')}`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa panggilan AI`);
    await context.close();
    console.log(`P13n ${tag}: lulus`);
  }
} finally {
  await browser.close();
}
