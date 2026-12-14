// Uji P13y (Rampingkan UI/UX, 1.29.0, 11 Des 2026):
// - 13y-1: status foto depan satu sumber (judul, hitungan, Cek); Salin prompt Storyboard = prompt
//   Render lengkap; aktivitas bawaan ikut lokasi utama, produk terlihat di hook dan ajakan, tatap
//   kamera di ajakan; panduan Flow per bulan dan 360p x1 dulu; gambar Product Sheet dihitung.
// - 13y-2: Kosongkan formulir pindah ke Proyek tersimpan; label Yang baru mengikuti versi.
// - 13y-3/4: jalur utama tampil dulu di 375px; fitur lanjutan tertutup tapi tetap ada; 3 resep;
//   Cek sebelum render punya tombol ke slot; isi ZIP ditulis sebelum unduh; nama proyek di Langkah 1.
// - 13y-5: API Key ditulis opsional, tanpa warna peringatan.
// Tanpa API Key, tanpa permintaan keluar. Profil browser kosong. Butuh: npm run build.
// Tangkapan layar: SHOTS_DIR=<folder>.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const SHOTS = process.env.SHOTS_DIR || '';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const VERSION = JSON.parse(readFileSync(resolve('package.json'), 'utf8')).version;

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const outside = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/generativelanguage|deepseek/, route => { outside.push(route.request().url()); route.abort(); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => {
      dismissSampleNotice?.();
      window.__copied = [];
      const select = HTMLTextAreaElement.prototype.select;
      HTMLTextAreaElement.prototype.select = function () { window.__copied.push(this.value); return select.call(this); };
    });
    const lastCopied = () => page.evaluate(() => window.__copied.at(-1));
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const isOpen = id => page.locator(`#${id}`).evaluate(el => el.open);
    const top = sel => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);

    // ===== 13y-5: header =====
    assert.equal((await page.locator('.app-api-text').textContent()).replace(/\s+/g, ' ').trim(), 'API Key: opsional', `${tag}: API Key ditulis opsional`);
    const pillBg = await page.locator('#api-pill').evaluate(el => getComputedStyle(el).backgroundColor);
    const cardBg = await page.evaluate(() => getComputedStyle(document.querySelector('.work-card')).backgroundColor);
    assert.equal(pillBg, cardBg, `${tag}: pil API netral, warnanya sama dengan kartu`);
    assert.equal((await page.locator('#whats-new-label').textContent()).trim(), `Yang baru di versi ${VERSION}`, `${tag}: label Yang baru mengikuti versi`);

    // ===== Scripta: Salin prompt Storyboard = prompt Render lengkap (13y-1 #2) =====
    await page.evaluate(() => goToStep(6));
    await page.locator('#storyboard-film-sheet .film-copy').first().scrollIntoViewIfNeeded();
    await page.locator('#storyboard-film-sheet .film-copy').first().click();
    const fullPrompt = await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]));
    assert.equal(await lastCopied(), fullPrompt, `${tag}: Salin prompt adegan 01 = prompt Render lengkap`);
    assert.ok(fullPrompt.length > (await page.evaluate(() => realisticScenePrompt(getActiveProject(), getActiveProject().storyboard[0]).length)), `${tag}: prompt lengkap lebih panjang dari prompt visual saja`);
    assert.equal(await page.evaluate(() => ensureFlowState(getActiveProject()).scenes[0].copied), true, `${tag}: Render ikut menandai adegan 01 tersalin`);
    // Scripta tidak lagi berjalan di trotoar; adegan pembuka menatap kamera dengan HP terlihat.
    assert.deepEqual(await page.evaluate(() => getActiveProject().sceneActivities.slice(0, 4)), ['duduk', 'latar', 'latar', 'latar'], `${tag}: aktivitas Scripta`);
    assert.equal(/sidewalk/i.test(await page.evaluate(() => getActiveProject().storyboard.map(s => buildFlowPrompt(getActiveProject(), s)).join(' '))), false, `${tag}: Scripta tanpa trotoar`);
    // Storyboard: lanjutan tertutup, jalur utama tetap ada.
    assert.equal(await isOpen('sb-adv'), false, `${tag}: Cara lanjutan Storyboard tertutup`);
    assert.equal(await page.locator('#sb-adv [data-engine-picker]').isVisible(), false, `${tag}: pemilih engine di Cara lanjutan`);
    assert.equal(await page.locator('#btn-generate-frames').count(), 1, `${tag}: tombol frame awal tetap ada`);

    // ===== Proyek baru 0 foto, pembeli pertama =====
    await page.evaluate(() => startOwnProject());
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'project-name-field', `${tag}: proyek baru langsung minta nama`);
    await page.locator('#project-name-field').fill('Uji 13y');
    await page.locator('#project-name-field').press('Tab');
    assert.equal((await page.locator('#active-project-label').textContent()).trim(), 'Uji 13y', `${tag}: nama proyek tampil di header`);
    assert.deepEqual(await page.evaluate(() => getActiveProject().sceneActivities), Array(8).fill('latar'), `${tag}: proyek baru semua adegan di lokasi utama`);

    // Langkah 1: kartu 3 langkah, kotak key gratis, lanjutan tertutup, Kosongkan tidak di layar utama.
    assert.equal(await page.locator('#step-1 [data-free-key-guide="step-1"]').isVisible(), true, `${tag}: kotak key gratis di Langkah 1`);
    assert.equal(await isOpen('product-adv'), false, `${tag}: Cara lanjutan produk tertutup`);
    assert.equal(await page.locator('#step-1 #btn-clear-product').count(), 0, `${tag}: Kosongkan tidak di layar utama Langkah 1`);
    // 13y-1 #5: gambar Product Sheet dihitung di detail produk, terpisah dari deskripsi teks.
    const productCount = () => page.locator('#product-adv [data-adv-count]').textContent();
    const before = await productCount();
    await page.setInputFiles('#sheet-upload-product', { name: 'product-sheet.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForFunction(() => uploadedSheet(getActiveProject(), 'PROD_01'));
    const after = await productCount();
    // Perbaikan 1.33.0: Product Sheet kini di kartu utama, jadi lipatan Detail produk tidak menghitungnya.
    assert.equal(after, before, `${tag}: Product Sheet tidak dihitung di lipatan (${before} tetap ${after})`);
    assert.ok(!(await page.locator('#product-adv [data-adv-sum]').textContent()).includes('Product Sheet'), `${tag}: ringkasan lipatan tidak menyebut Product Sheet`);
    assert.ok((await page.locator('label[for="prod-sheet"]').textContent()).startsWith('Deskripsi produk (teks)'), `${tag}: deskripsi teks diberi nama jelas`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 1 tanpa scroll horizontal`);

    // Langkah 2 di 375px: jalur utama dulu, Lokasi kartu setara, lanjutan tertutup.
    await page.evaluate(() => goToStep(2));
    // 13ab-4: penampilan tepat di bawah Character Sheet, sebelum Lokasi.
    const order = [await top('#identity-set-wrap'), await top('#char-form-title'), await top('#location-card'), await top('#char-result-adv')];
    assert.deepEqual([...order].sort((a, b) => a - b), order, `${tag}: urutan Character Sheet, penampilan, Location Sheet, lanjutan`);
    assert.equal((await page.locator('#location-title').textContent()).trim(), 'Lokasi adegan', `${tag}: kartu Lokasi`);
    // Rapikan UX: Location Sheet opsional terlipat; dibuka dulu sebelum diperiksa.
    assert.equal(await isOpen('location-photo-adv'), false, `${tag}: Location Sheet terlipat bawaan`);
    await page.evaluate(() => { document.getElementById('location-photo-adv').open = true; });
    for (const kind of ['character', 'location']) {
      assert.equal(await page.locator(`[data-sheet-copy="${kind}"]`).isVisible(), true, `${tag}: Salin prompt ${kind} terlihat`);
      assert.equal(await page.locator(`[data-sheet-upload-pick="${kind}"]`).isVisible(), true, `${tag}: Unggah ${kind} Sheet terlihat`);
    }
    for (const id of ['char-result-adv', 'loc-adv', 'location-sheet-adv']) assert.equal(await isOpen(id), false, `${tag}: ${id} tertutup`);
    // 1.37.0: tombol buat sudut massal hanya tampil dengan Gemini Key dan kisi 9 sudut terbuka.
    assert.equal(await page.locator('#btn-generate-set').isVisible(), false, `${tag}: Buat sudut tersembunyi tanpa key`);
    assert.equal(await page.locator('#btn-generate-set').count(), 1, `${tag}: Buat sudut tetap ada`);
    assert.equal(await page.locator('#btn-generate-char').count(), 1, `${tag}: Buat 4 pose tetap ada`);
    assert.equal(await page.locator('input[name="character-mode"]').count(), 0, `${tag}: 13ab tanpa pilihan mode foto`);
    assert.equal(await page.locator('#location-lock-row').isVisible(), false, `${tag}: Kunci lokasi di Cara lanjutan`);
    if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `p13y-langkah2-${viewport.width}.png`), fullPage: false });

    // 13y-1 #1: status foto depan satu sumber.
    const hintState = () => page.locator('#hint-2').getAttribute('data-state');
    assert.equal(await hintState(), 'todo', `${tag}: 0 foto, judul langkah belum siap`);
    assert.equal(await page.evaluate(() => characterFrontReady(getActiveProject())), false, `${tag}: 0 foto, belum siap`);
    assert.ok(await page.evaluate(() => preflightItems(getActiveProject()).find(i => i.id === 'assets').note.includes('Character Sheet karakter')), `${tag}: Cek menyebut karakter kurang`);
    await page.setInputFiles('#sheet-upload-character', { name: 'character-sheet.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForFunction(() => uploadedSheet(getActiveProject(), 'CHAR_01'));
    assert.equal(await hintState(), 'done', `${tag}: Character Sheet unggahan, judul langkah siap`);
    assert.equal(await page.evaluate(() => characterFrontReady(getActiveProject())), true, `${tag}: Character Sheet dihitung sebagai foto depan`);
    assert.equal(await page.evaluate(() => preflightItems(getActiveProject()).find(i => i.id === 'assets').note.includes('karakter')), false, `${tag}: Cek tidak lagi menyebut karakter kurang`);
    // Foto depan juga cukup dan hasilnya sama di tiga tempat.
    await page.evaluate(async png => {
      const proj = getActiveProject();
      proj.sheetUploads = (proj.sheetUploads || []).filter(s => s.id !== 'CHAR_01');
      await writeSheetUploads(proj, proj.sheetUploads);
      await writeIdentitySet(proj, 'a', [{ id: 'set-front', label: 'Depan', dataUrl: png }]);
      renderIdentitySet();
    }, `data:image/png;base64,${PNG.toString('base64')}`);
    // Perbaikan 1.33.0: foto depan saja di proyek baru belum Siap sampai jenis kelamin dipilih.
    assert.equal(await hintState(), 'todo', `${tag}: foto depan saja, jenis kelamin kosong, belum Siap`);
    await page.evaluate(() => goToStep(2));
    await page.locator('#char-gender').selectOption('Perempuan');
    assert.equal(await hintState(), 'done', `${tag}: foto depan saja, judul langkah siap`);
    assert.equal(await page.evaluate(() => preflightItems(getActiveProject()).find(i => i.id === 'assets').note.includes('karakter')), false, `${tag}: foto depan saja, Cek sepakat`);
    // Location Sheet mengunci adegan bawaan ke lokasi utama.
    await page.evaluate(() => { const p = getActiveProject(); p.sceneActivities = ['jalan-santai', 'latar', 'latar', 'latar']; });
    assert.equal(await page.evaluate(() => sceneActivityId(getActiveProject(), 0)), 'jalan-santai', `${tag}: tanpa Location Sheet aktivitas tetap`);
    await page.setInputFiles('#sheet-upload-location', { name: 'location-sheet.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForFunction(() => uploadedSheet(getActiveProject(), 'LOC_01'));
    assert.equal(await page.evaluate(() => sceneActivityId(getActiveProject(), 0)), 'latar', `${tag}: Location Sheet, adegan bawaan di lokasi utama`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 2 tanpa scroll horizontal`);

    // Langkah 3: tiga resep, bawaan UGC vertikal, sisanya di Cara lanjutan.
    await page.evaluate(() => goToStep(3));
    assert.equal(await page.locator('#format-recipes [data-recipe]').count(), 3, `${tag}: tiga resep`);
    assert.equal(await page.locator('#format-recipes [data-recipe="ugc-vertikal"]').getAttribute('aria-pressed'), 'true', `${tag}: UGC vertikal terpilih bawaan`);
    assert.equal(await isOpen('format-adv'), false, `${tag}: semua format di Cara lanjutan`);
    assert.equal(await page.locator('#formats-container [data-format-id]').count(), 24, `${tag}: 24 format tetap ada`);
    assert.equal(await page.locator('#multi-format-toggle').count(), 1, `${tag}: multi-format tetap ada`);
    await page.locator('#format-recipes [data-recipe="iklan-lanskap"]').click();
    assert.deepEqual(await page.evaluate(() => [getActiveProject().formatId, aspectFor(getActiveProject()).id, durationFor(getActiveProject()).scenes]), ['commercial-ad', '16:9', 4], `${tag}: resep lanskap mengatur format, rasio, adegan`);
    await page.locator('#format-recipes [data-recipe="ugc-vertikal"]').click();
    assert.equal(await page.locator('#content-style-card').isVisible(), true, `${tag}: Gaya konten tetap terlihat`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 3 tanpa scroll horizontal`);

    // Langkah 4: jalur gratis dulu.
    await page.evaluate(() => goToStep(5));
    assert.equal(await page.locator('#btn-copy-script-prompt').isVisible(), true, `${tag}: Salin prompt naskah terlihat`);
    assert.ok((await top('#btn-copy-script-prompt')) <= (await top('#btn-write-script')), `${tag}: jalur gratis sebelum tombol API Key`);
    await page.locator('#btn-copy-script-prompt').click();
    assert.ok((await lastCopied()).includes('Tulis hanya naskahnya'), `${tag}: prompt naskah tersalin`);

    // Storyboard bawaan: produk terlihat di hook dan ajakan, tatap kamera di ajakan.
    await page.evaluate(() => {
      const proj = getActiveProject();
      Object.assign(proj.product, { name: 'Serum Cahaya', benefit: 'kulit lembap', price: 'Rp 49.000', audience: 'pekerja kantor', problem: 'kulit kusam', kind: 'fisik' });
      proj.script = 'Kalimat satu yang cukup panjang. Kalimat dua yang cukup panjang. Kalimat tiga yang cukup panjang. Kalimat empat yang cukup panjang.';
      fallbackStoryboardFor(proj);
      saveToStorage();
    });
    const sb = await page.evaluate(() => getActiveProject().storyboard.map(s => s.visualPrompt));
    assert.ok(/product clearly visible/.test(sb[0]) && /product clearly visible/.test(sb.at(-1)), `${tag}: produk terlihat di hook dan ajakan`);
    assert.ok(/looking directly into the camera/.test(sb.at(-1)) && !/off-camera/.test(sb.at(-1)), `${tag}: ajakan menatap kamera`);

    // Langkah 6: 360p dulu, per bulan, kredit sebelum salin, Cek dengan tombol ke slot, isi ZIP.
    await page.evaluate(() => goToStep(7));
    await page.waitForFunction(() => document.querySelectorAll('[data-setup-sheet-download]').length === 3);
    const renderText = await page.locator('#step-7').textContent();
    const step3Text = await page.locator('#step-3').textContent();
    for (const bad of ['per hari', 'kuota harian', 'kredit harian', 'hangus']) {
      assert.equal(renderText.includes(bad) || step3Text.includes(bad), false, `${tag}: panduan Flow tanpa "${bad}"`);
    }
    assert.ok(renderText.includes('per bulan') && renderText.includes('360p x1'), `${tag}: panduan Flow per bulan dan 360p x1`);
    assert.ok(renderText.includes('11 Desember 2026'), `${tag}: tanggal cek kredit tertulis`);
    assert.ok((await page.locator('[data-scene-credit="0"]').textContent()).includes('±8 kredit (360p, x1, 8 detik)'), `${tag}: kredit 8 tampil sebelum salin`);
    assert.ok((await top('[data-scene-credit="0"]')) < (await top('#flow-scenes button[onclick^="copyFlowScenePrompt(0"]')), `${tag}: kredit di atas tombol salin`);
    assert.equal(await page.locator('[data-scene-materials]').count(), 0, `${tag}: daftar Bahan per adegan dihapus`);
    for (const id of ['after-render-adv']) assert.equal(await isOpen(id), false, `${tag}: ${id} tertutup`);
    assert.deepEqual((await page.locator('#render-subnav a').allTextContents()).map(t => t.replace(/\s+\d+\/\d+$/, '').trim()), ['Siapkan', 'Adegan', 'Setelah render'], `${tag}: subnav ringkas`);
    // Isi ZIP sama dengan nama file di tombol unduh Sheet.
    const zipNames = await page.locator('[data-zip-contents] code').allTextContents();
    const buttonNames = (await page.locator('[data-setup-sheet-download]').allTextContents()).map(t => t.replace('Unduh ', '').trim());
    for (const name of buttonNames) assert.ok(zipNames.includes(name), `${tag}: ${name} ada di daftar isi ZIP`);
    const realZip = await page.evaluate(async () => (await flowZipEntries(getActiveProject())).map(e => e.name));
    for (const name of buttonNames) assert.ok(realZip.includes(name), `${tag}: ${name} benar-benar masuk ZIP`);
    assert.ok((await top('[data-zip-contents]')) < (await top('#btn-materials-zip')), `${tag}: isi ZIP ditulis sebelum tombol unduh`);
    // Cek: hapus Product Sheet, tombol membawa ke slotnya.
    await page.evaluate(async () => { const p = getActiveProject(); await writeSheetUploads(p, p.sheetUploads.filter(s => s.id !== 'PROD_01')); renderFlowWorkbench(); });
    const fix = page.locator('#preflight-list [data-preflight-fix="1"]').first();
    assert.equal(await fix.count(), 1, `${tag}: Cek punya tombol ke slot Product Sheet`);
    await fix.click();
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => currentStep), 1, `${tag}: tombol membuka Langkah 1`);
    assert.equal(await page.evaluate(() => document.activeElement?.dataset?.sheetUploadPick), 'product', `${tag}: fokus di tombol Unggah Product Sheet`);

    // 13y-2: Kosongkan formulir ada di Proyek tersimpan.
    await page.evaluate(() => toggleProjectsDrawer());
    assert.equal(await page.locator('#projects-drawer #btn-clear-product').isVisible(), true, `${tag}: Kosongkan di Proyek tersimpan`);
    await page.locator('#projects-drawer #btn-clear-product').click();
    assert.equal(await page.locator('#clear-product-confirm').isVisible(), true, `${tag}: konfirmasi Kosongkan tampil`);
    await page.locator('#clear-product-confirm button', { hasText: 'Batal' }).click();

    assert.deepEqual(outside, [], `${tag}: tanpa permintaan ke API luar`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('test-p13y: lulus (status foto depan satu sumber, salin Storyboard lengkap, adegan bawaan, kredit per bulan 360p, Product Sheet dihitung, jalur utama dulu di 375px dan desktop)');
} finally {
  await browser.close();
}
