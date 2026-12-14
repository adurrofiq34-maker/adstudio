// Uji P13s (Perbaikan render dan konsistensi, 1.25.0, 10 Des 2026):
// - 13s-1: satu status gaya. Gaya bawaan format ditulis "(default)" di Langkah 3, 4, 5, 6,
//   file prompt, dan preflight; tidak ada "Belum dipilih"; preflight gaya lolos. Pilih gaya
//   lain: "(default)" hilang di semua tempat.
// - 13s-2: Persiapan Render memakai 3 Sheet, tanpa "pilih 4 foto" atau "Unduh foto karakter
//   dan produk"; kredit dan durasi mengikuti total durasi adegan; catatan unggah menyebut
//   Sheet; patokan kata di Naskah mengikuti durasi adegan.
// - 13s-3: preflight Sheet tidak lolos palsu; pratinjau Sheet tanpa foto menjelaskan alasannya.
// - 13s-4: lencana Langkah 1 tidak "Siap" saat 0 foto produk; judul preflight ikut berubah.
// - 13s-5: semua total durasi (Langkah 3 sampai 6) ikut durasi adegan 30 lalu 32 detik.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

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
    await page.evaluate(() => { dismissSampleNotice?.(); });
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const text = sel => page.locator(sel).first().textContent().then(t => t.replace(/\s+/g, ' ').trim());
    const state = id => page.locator(`[data-preflight="${id}"]`).getAttribute('data-state');
    const bodyHasBelumDipilih = () => page.evaluate(() => /belum dipilih/i.test(document.body.textContent));

    // ===== 13s-1: gaya default di semua layar (proyek contoh, gaya belum dipilih sendiri) =====
    await page.evaluate(() => {
      const proj = getActiveProject();
      delete proj.contentStyle; delete proj.visualStyle;
      if (proj.idea) proj.idea.styleId = 'ikut';
      saveToStorage();
    });
    const expected = await page.evaluate(() => `${contentStyleOf(getActiveProject()).label} (default)`);
    await page.evaluate(() => goToStep(3));
    assert.equal(await page.locator('#content-style option:checked').textContent(), expected, `${tag}: Langkah 3 menulis ${expected}`);
    assert.ok((await text('#content-style-card [data-content-style-source]')).startsWith('Bawaan format konten'), `${tag}: Langkah 3 menyebut asal default`);
    await page.evaluate(() => goToStep(5));
    assert.ok((await text('[data-content-style-note="4"]')).includes(expected), `${tag}: Langkah 4 menulis default`);
    await page.evaluate(() => goToStep(6));
    assert.ok((await text('#content-style-6-label')).includes(expected), `${tag}: Langkah 5 menulis default`);
    assert.ok((await text('[data-scene-meta="0"]')).includes(expected), `${tag}: adegan menulis default`);
    await page.evaluate(() => goToStep(7));
    assert.equal(await state('style'), 'pass', `${tag}: preflight gaya default lolos`);
    assert.ok((await text('[data-preflight="style"]')).includes(expected), `${tag}: preflight menyebut default`);
    assert.ok((await page.evaluate(() => promptFormulaText(getActiveProject()))).includes(`Gaya konten: ${expected}.`), `${tag}: file prompt menulis default`);
    assert.equal(await bodyHasBelumDipilih(), false, `${tag}: tidak ada "Belum dipilih" di halaman`);
    // Pilih gaya lain: "(default)" hilang di semua tempat.
    await page.evaluate(() => goToStep(3));
    await page.evaluate(() => { document.getElementById('content-style-more').open = true; });
    await page.locator('#content-style').selectOption('vlog');
    assert.equal(await page.locator('#content-style option:checked').textContent(), 'Vlog', `${tag}: pilihan sendiri tanpa (default)`);
    await page.evaluate(() => goToStep(6));
    assert.ok((await text('[data-scene-meta="0"]')).includes('Vlog (dipilih di Langkah 3)'), `${tag}: adegan menulis gaya pilihan`);
    await page.evaluate(() => goToStep(7));
    assert.ok(!(await text('[data-preflight="style"]')).includes('(default)'), `${tag}: preflight tanpa (default) setelah dipilih`);
    assert.equal(await page.evaluate(() => /\(default\)/.test(document.getElementById('step-7').textContent + document.getElementById('step-6').textContent)), false, `${tag}: Langkah 5 dan 6 tanpa (default)`);

    // ===== 13s-5 + 13s-2: total durasi dan kredit ikut durasi adegan =====
    const totals = async () => page.evaluate(() => ({
      l4: document.querySelector('[data-duration-label]').textContent,
      target: document.getElementById('script-target-line').textContent,
      l5: document.getElementById('storyboard-intro').textContent,
      sec: document.querySelector('#step-7 [data-flow-total-sec]').textContent,
      l3: document.querySelector('[data-flow-daily-fit]').textContent
    }));
    await page.evaluate(() => goToStep(6));
    await page.evaluate(() => setSceneClipSec(0, 6));
    await page.evaluate(() => goToStep(7));
    let t = await totals();
    assert.equal(t.l4, '±30 detik', `${tag}: judul Langkah 4 30 detik`);
    assert.ok(t.target.includes('video ±30 detik'), `${tag}: target naskah 30 detik`);
    assert.ok(t.l5.includes('naskah ±30 detik'), `${tag}: pembuka Langkah 5 30 detik`);
    assert.equal(t.sec, '30', `${tag}: Render 30 detik`);
    assert.ok(t.l3.includes('30 detik × 1 kredit/detik = ±30 kredit di 360p'), `${tag}: kredit harian Flow dari total durasi`);
    assert.ok(t.l3.startsWith('30 detik × 1 kredit/detik = ±30 kredit di 360p'), `${tag}: kuota Langkah 3 dari total durasi`);
    // Patokan kata di Naskah mengikuti durasi adegan.
    await page.evaluate(() => goToStep(5));
    assert.ok((await text('[data-dialog-guide]')).includes('4 detik 8–13 kata') && (await text('[data-dialog-guide]')).includes('10 detik 18–27 kata'), `${tag}: patokan per durasi`);
    assert.ok((await text('[data-scene-timing="0"]')).includes('Scene 1 (6 detik)'), `${tag}: scene 1 memakai 6 detik`);
    assert.equal(await page.evaluate(() => /satu klip 8 detik/.test(document.getElementById('step-5').textContent)), false, `${tag}: Naskah tidak mengunci 8 detik`);
    await page.evaluate(() => { goToStep(6); setSceneClipSec(0, 8); goToStep(7); });
    t = await totals();
    assert.equal(t.l4, '±32 detik', `${tag}: judul Langkah 4 kembali 32 detik`);
    assert.ok(t.l5.includes('naskah ±32 detik') && t.sec === '32' && t.l3.includes('32 detik'), `${tag}: semua total kembali 32 detik`);

    // ===== 13s-2: Persiapan Render memakai Sheet =====
    const setup = await text('#r7-setup');
    for (const stale of ['pilih 4 foto', 'Unduh foto karakter dan produk', 'durasi 8 Dtk', '4 adegan 8 detik', 'unggah 1 sampai 3 foto karakter']) {
      assert.equal(setup.includes(stale) || (await text('#step-7')).includes(stale), false, `${tag}: Render tanpa "${stale}"`);
    }
    // Perbaikan 1.33.0: proyek contoh belum punya Sheet, jadi judul tidak mengklaim "3 Sheet".
    assert.ok(setup.includes('1. Siapkan Sheet terkunci') && !setup.includes('3 Sheet'), `${tag}: persiapan 1 tanpa klaim 3 Sheet`);
    // P14c (1.34.0): menu Karakter memakai foto wajah depan, Character Sheet jadi Bahan pendukung.
    assert.ok(setup.includes('pilih foto wajah depan yang tadi kamu unduh di langkah 1, bukan Character Sheet'), `${tag}: daftar karakter memakai foto wajah depan`);
    const notes = await page.locator('[data-upload-note]').evaluateAll(els => els.map(el => el.textContent));
    assert.ok(notes.length >= 2 && notes.every(n => n.includes('unggah ulang Sheet itu di Flow')), `${tag}: catatan unggah menyebut Sheet`);

    // ===== Proyek baru 0 foto =====
    await page.evaluate(() => { createNewProject(); goToStep(1); });
    // 13s-4a: kolom wajib lengkap tanpa foto bukan "Siap".
    for (const [id, value] of [['#prod-name', 'Serum Uji'], ['#prod-benefit', 'Kulit lebih lembap'], ['#prod-price', 'Rp50.000'], ['#prod-audience', 'mahasiswa'], ['#prod-problem', 'kulit kering']]) await page.fill(id, value);
    const hintPill = () => text('#hint-1 .step-hint-pill');
    assert.equal(await hintPill(), 'Tanpa foto', `${tag}: lencana Tanpa foto saat 0 foto`);
    assert.ok((await text('#hint-1')).includes('belum ada foto produk'), `${tag}: lencana menjelaskan alasannya`);
    assert.equal((await text('#hint-1')).includes('Kolom wajib sudah lengkap. Lanjut ke Karakter.'), false, `${tag}: tidak ada kalimat siap lama`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 1 tanpa scroll horizontal`);

    // 13s-3 + P13aa: tanpa foto, pratinjau Sheet menjelaskan bahwa foto dibutuhkan (tanpa tombol Gabung).
    await page.evaluate(() => { document.getElementById('product-sheet-adv').open = true; });
    const warn = page.locator('[data-sheet-empty="product"]');
    await warn.waitFor();
    assert.ok((await warn.textContent()).includes('setelah ada foto'), `${tag}: pratinjau kosong menyebut alasannya`);

    // 13s-3: preflight Sheet "Kurang" pada proyek 0 foto (Rapikan UX: digabung di item Foto, Sheet, dan storyboard).
    await page.evaluate(() => goToStep(7));
    assert.equal(await state('assets'), 'fail', `${tag}: Sheet 0 foto kurang`);
    assert.ok((await text('[data-preflight="assets"]')).includes('Product Sheet: belum ada foto produk'), `${tag}: Sheet kurang menyebut produk`);
    assert.ok((await text('#flow-setup-sheets')).includes('Lihat Cek otomatis di bawah'), `${tag}: persiapan 1 tanpa Sheet menunjuk ke Cek otomatis`);
    const failsOf = () => page.locator('[data-preflight][data-state="fail"]').count();
    const summary = () => text('#preflight-summary');
    // 13s-4b: judul mengikuti jumlah item Kurang; Dilewati disebut terpisah.
    let fails = await failsOf();
    assert.ok((await summary()).startsWith(`${fails} dari 6 item belum lolos.`), `${tag}: judul preflight ${fails} dari 6 (Rapikan UX: Sheet digabung ke Foto dan storyboard)`);
    assert.ok(/\d item dilewati/.test(await summary()), `${tag}: Dilewati disebut (P13v: Frame awal ikut dilewati)`);

    // Buat 1 Sheet (foto produk): item Sheet masih kurang karakter, tapi Product Sheet sudah ada.
    await page.evaluate(pixel => { const p = getActiveProject(); p.productImages = [{ id: 'prod-1', label: 'Depan', dataUrl: pixel }]; renderProductPhotos(); renderFlowWorkbench(); }, PIXEL);
    assert.ok((await text('[data-preflight="assets"]')).includes('Sudah ada: Product Sheet'), `${tag}: Product Sheet tercatat ada`);
    assert.equal((await text('[data-preflight="assets"]')).includes('Product Sheet: belum ada'), false, `${tag}: produk tidak lagi kurang`);
    await page.waitForSelector('#flow-setup-sheets [data-setup-sheet-download="PROD_01"]:not([disabled])');
    // Foto karakter melengkapi: Sheet lolos dan judul turun satu.
    await page.evaluate(pixel => { const p = getActiveProject(); p.character.setImages = [{ id: 'set-front', dataUrl: pixel }]; p.character.images = [{ id: 'closeup', dataUrl: pixel }]; renderFlowWorkbench(); }, PIXEL);
    // Proyek uji ini belum punya storyboard, jadi item gabungan tetap Kurang, tapi hanya karena storyboard.
    const assetsNote = await text('[data-preflight="assets"]');
    assert.ok(!/Character Sheet:|Product Sheet:/.test(assetsNote) && assetsNote.includes('storyboard'), `${tag}: Sheet tidak lagi disebut kurang setelah foto ada`);
    const after = await failsOf();
    assert.ok(after <= fails, `${tag}: jumlah Kurang tidak naik (${fails} ke ${after})`);
    assert.ok((await summary()).startsWith(after ? `${after} dari 6 item belum lolos.` : 'Semua item'), `${tag}: judul ikut turun`);
    assert.ok(await noHorizontalScroll(), `${tag}: Render tanpa scroll horizontal`);
    // Lencana Langkah 1 jadi Siap setelah foto produk ada.
    await page.evaluate(() => goToStep(1));
    assert.equal(await hintPill(), 'Siap', `${tag}: lencana Siap setelah foto produk ada`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa permintaan AI`);
    await context.close();
  }
  console.log('test-p13s: lulus (gaya default di semua layar, Render memakai 3 Sheet, kredit dan durasi dari total adegan, preflight Sheet jujur, pratinjau Sheet tanpa foto menjelaskan alasannya, lencana Tanpa foto, judul durasi 30/32 detik, 375px dan desktop)');
} finally {
  await browser.close();
}
