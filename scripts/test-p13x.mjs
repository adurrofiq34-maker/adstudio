// Uji P13x (Satu foto jadi Sheet, 1.28.0, 11 Des 2026):
// - 13x-1: tombol Salin prompt Character/Product/Location Sheet menyalin file Muse (docs/muse/)
//   kata per kata; hanya data proyek yang terisi, data kosong ditulis "Not provided".
// - 13x-2: jalur utama 1 foto, salin prompt, unggah 1 Sheet tampil pertama; foto tiap sudut dan
//   Pratinjau Sheet dari foto ada di Cara lanjutan yang tertutup; Sheet unggahan masuk ZIP, Render, Cek.
// - 13x-3: kotak panduan API Key gratis di Render, tanpa janji yang tidak benar.
// Tanpa API Key, tanpa permintaan keluar. Profil browser kosong. Butuh: npm run build.
// Tangkapan layar: SHOTS_DIR=<folder>.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bacaMuse } from './tanam-muse.mjs';

const SHOTS = process.env.SHOTS_DIR || '';
const MUSE = bacaMuse();
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const NP = 'Not provided';
const fill = (text, pairs) => pairs.reduce((t, [a, b]) => t.split(a).join(b), text);
const charPairs = (name, gender, hijab = NP) => [
  ['[USER-PROVIDED NAME]', name], ['[USER-PROVIDED GENDER]', gender],
  ['[USER-PROVIDED HEIGHT + UNIT, OR "NOT PROVIDED"]', NP], ['[USER-PROVIDED HEIGHT OR NOT PROVIDED]', NP],
  ['[USER-PROVIDED WEIGHT + UNIT, OR "NOT PROVIDED"]', NP], ['[USER-PROVIDED WEIGHT OR NOT PROVIDED]', NP],
  ['[USER-PROVIDED HIJAB COLOUR/STYLE, OR "NONE" / "NOT PROVIDED"]', hijab], ['[USER-PROVIDED HIJAB COLOUR/STYLE OR NONE / NOT PROVIDED]', hijab],
  ['CHARACTER: [NAME] | [GENDER] | [HEIGHT] | [WEIGHT] | Hijab: [COLOUR/STYLE or None]', `CHARACTER: ${name} | ${gender} | ${NP} | ${NP} | Hijab: ${hijab}`]
];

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
      // Tangkap teks yang disalin lewat textarea sementara copyTextValue.
      window.__copied = [];
      const select = HTMLTextAreaElement.prototype.select;
      HTMLTextAreaElement.prototype.select = function () { window.__copied.push(this.value); return select.call(this); };
    });
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const lastCopied = () => page.evaluate(() => window.__copied.at(-1));

    // Teks yang tertanam sama persis dengan file Muse.
    assert.deepEqual(await page.evaluate(() => JSON.parse(document.getElementById('muse-sheet-prompts').textContent)), MUSE, `${tag}: tiga file Muse tertanam kata per kata`);

    // Proyek baru 0 foto, seperti pembeli pertama kali.
    await page.evaluate(() => { createNewProject(); goToStep(1); });
    await page.evaluate(() => { document.getElementById('prod-name').value = ''; getActiveProject().product.name = ''; saveToStorage(); });

    // ===== 13x-2: Langkah 1, jalur utama tampil pertama =====
    const wrap = page.locator('#product-visual-wrap');
    await wrap.scrollIntoViewIfNeeded();
    assert.equal((await wrap.locator('h2').first().textContent()).trim(), 'Product Sheet dari 1 foto', `${tag}: judul jalur utama produk`);
    assert.equal(await page.locator('#product-sheet-adv').evaluate(el => el.open), false, `${tag}: Cara lanjutan produk tertutup`);
    assert.equal(await page.locator('[data-photo-main] .product-slot').first().isVisible(), true, `${tag}: slot 1 foto produk terlihat`);
    assert.equal(await page.locator('#product-photos-grid .product-slot').count(), 4, `${tag}: keempat slot produk tetap ada`);
    assert.equal(await page.locator('[data-sheet-merge="product"]').isVisible(), false, `${tag}: pratinjau Sheet produk di Cara lanjutan`);
    const order = await page.evaluate(() => {
      const top = sel => document.querySelector(sel).getBoundingClientRect().top;
      return [top('#product-visual-wrap [data-photo-main]'), top('[data-sheet-copy="product"]'), top('[data-sheet-upload="product"]'), top('#product-sheet-adv')];
    });
    assert.deepEqual([...order].sort((a, b) => a - b), order, `${tag}: urutan foto, salin prompt, unggah Sheet, lalu Cara lanjutan`);
    assert.ok((await wrap.textContent()).includes('rekonstruksi dari foto itu, bukan foto asli'), `${tag}: catatan rekonstruksi di slot Sheet produk`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 1 tanpa scroll horizontal`);
    if (SHOTS) await wrap.screenshot({ path: resolve(SHOTS, `p13x-produk-${viewport.width}.png`) });

    // ===== 13x-1: Salin prompt Product Sheet =====
    await page.locator('[data-sheet-copy="product"]').click();
    assert.equal((await page.locator('[data-sheet-copy="product"]').textContent()).trim(), 'Tersalin', `${tag}: konfirmasi Tersalin produk`);
    assert.equal(await lastCopied(), fill(MUSE.product, [['PRODUCT: [NAME] | Variant: [VARIANT]', `PRODUCT: ${NP} | Variant: ${NP}`]]), `${tag}: prompt produk kosong = file Muse + Not provided`);
    await page.evaluate(() => { getActiveProject().product.name = 'Serum Cahaya'; });
    assert.equal(await page.evaluate(() => museSheetPrompt(getActiveProject(), 'product')),
      fill(MUSE.product, [['PRODUCT: [NAME] | Variant: [VARIANT]', `PRODUCT: Serum Cahaya | Variant: ${NP}`]]), `${tag}: nama produk terisi otomatis`);

    // Buka Cara lanjutan: semua slot dan pratinjau Sheet terlihat (P13aa: tanpa tombol Gabung).
    await page.locator('#product-sheet-adv > summary').click();
    assert.equal(await page.locator('[data-sheet-merge="product"]').isVisible(), true, `${tag}: pratinjau produk terlihat setelah dibuka`);
    assert.deepEqual(await page.locator('#product-photos-grid .product-slot-label').allTextContents(), ['Depan', 'Belakang', 'Tutup', 'Tulisan label'], `${tag}: label 4 slot produk`);

    // ===== 13x-2: unggah 1 Product Sheet =====
    assert.ok(await page.evaluate(() => preflightSheetStatus(getActiveProject()).missing.some(t => t.startsWith('Product Sheet'))), `${tag}: tanpa Sheet, Cek menandai Product Sheet kurang`);
    await page.setInputFiles('#sheet-upload-product', { name: 'product-sheet.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForFunction(() => uploadedSheet(getActiveProject(), 'PROD_01'));
    assert.equal((await page.locator('[data-sheet-upload-pick="product"]').textContent()).trim(), 'Ganti Sheet', `${tag}: tombol berubah jadi Ganti Sheet`);
    assert.equal(await page.evaluate(() => preflightSheetStatus(getActiveProject()).missing.some(t => t.startsWith('Product Sheet'))), false, `${tag}: Cek mengenali Product Sheet unggahan`);
    // Pratinjau di Cara lanjutan tetap menyusun dari foto, bukan dari unggahan.
    await page.evaluate(() => renderSheetPreview('product'));
    assert.ok(await page.locator('[data-sheet-empty="product"]').count() === 1, `${tag}: pratinjau tanpa foto tetap minta foto`);

    // ===== Langkah 2: karakter dan lokasi =====
    await page.evaluate(() => goToStep(2));
    assert.equal(await page.locator('#identity-extra').evaluate(el => el.open), false, `${tag}: Cara lanjutan karakter tertutup`);
    assert.equal((await page.locator('#identity-extra > summary .adv-title').textContent()).trim(), 'Cara lanjutan: foto tiap sudut (opsional)', `${tag}: judul Cara lanjutan karakter sama dengan produk dan lokasi (P13aa)`);
    assert.equal(await page.locator('#identity-set-grid [data-identity-row="set-front"]').isVisible(), true, `${tag}: foto depan terlihat`);
    assert.equal(await page.locator('[data-sheet-copy="character"]').isVisible(), true, `${tag}: Salin prompt Character Sheet terlihat`);
    assert.equal(await page.locator('[data-sheet-upload-pick="character"]').isVisible(), true, `${tag}: Unggah Character Sheet terlihat`);
    assert.equal(await page.locator('[data-sheet-merge="character"]').isVisible(), false, `${tag}: pratinjau karakter di Cara lanjutan`);
    assert.equal(await page.locator('#identity-extra-grid [data-identity-row]').count(), 8, `${tag}: delapan slot tambahan tetap ada`);
    assert.equal(await page.locator('#location-sheet-adv').evaluate(el => el.open), false, `${tag}: Cara lanjutan lokasi tertutup`);
    assert.equal(await page.locator('#location-photos-grid .product-slot').count(), 4, `${tag}: keempat slot lokasi tetap ada`);
    assert.equal(await page.locator('[data-sheet-copy="location"]').isVisible(), true, `${tag}: Salin prompt Location Sheet terlihat`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 2 tanpa scroll horizontal`);
    if (SHOTS) await page.locator('#identity-set-wrap').screenshot({ path: resolve(SHOTS, `p13x-karakter-${viewport.width}.png`) });
    if (SHOTS) await page.locator('#location-photos-wrap').screenshot({ path: resolve(SHOTS, `p13x-lokasi-${viewport.width}.png`) });

    await page.locator('[data-sheet-copy="character"]').click();
    assert.equal((await page.locator('[data-sheet-copy="character"]').textContent()).trim(), 'Tersalin', `${tag}: konfirmasi Tersalin karakter`);
    // 13ab-6: usia ikut di baris gender; rambut tanpa hijab ditulis None, hijab ditulis dari kolomnya.
    const { gender, age, hair } = await page.evaluate(() => { const c = getActiveProject().character; return { gender: c.gender, age: c.age, hair: c.hair }; });
    const ageEn = { 'Awal 20-an': 'in their early 20s', 'Akhir 20-an': 'in their late 20s', '30-an': 'in their 30s', '40-an': 'in their 40s', '50+': 'in their late 50s to 60s, graceful mature face with natural smile lines' }[age];
    // Perbaikan 1.33.0: proyek baru tidak mewarisi tokoh Scripta, jadi jenis kelamin dan rambut kosong
    // dan prompt Muse menulis Not provided, bukan tebakan Female/None.
    assert.equal(gender + hair, '', `${tag}: proyek baru tanpa jenis kelamin dan rambut Scripta`);
    const genderEn = NP;
    assert.equal(await lastCopied(), fill(MUSE.character, charPairs(NP, genderEn, NP)), `${tag}: prompt karakter = file Muse, nama kosong Not provided, usia ikut, hijab None`);
    assert.equal(await page.evaluate(() => { const p = getActiveProject(); p.cast = { ...(p.cast || {}), names: { ...(p.cast?.names || {}), a: 'Nadia' } }; return museSheetPrompt(p, 'character'); }),
      fill(MUSE.character, charPairs('Nadia', genderEn, NP)), `${tag}: nama tokoh terisi otomatis`);
    // Setelah jenis kelamin dipilih, usia ikut di baris gender dan rambut tanpa hijab ditulis None.
    const picked = await page.evaluate(() => { const p = getActiveProject(); const old = { ...p.character }; Object.assign(p.character, { gender: 'Laki-laki', hair: 'Rambut pendek hitam' }); const out = museSheetPrompt(p, 'character'); Object.assign(p.character, { gender: old.gender, hair: old.hair }); return out; });
    assert.ok(picked.includes(`Male, ${ageEn}`) && picked.includes('Hijab: None'), `${tag}: jenis kelamin terpilih, usia ikut, hijab None`);
    const hijabPrompt = await page.evaluate(() => { const p = getActiveProject(); const old = p.character.hair; p.character.hair = 'Hijab pashmina krem'; const out = museSheetPrompt(p, 'character'); p.character.hair = old; return out; });
    assert.ok(hijabPrompt.includes('Hijab: Hijab pashmina krem') || /Hijab: [^\n|]*hijab/i.test(hijabPrompt), `${tag}: hijab dari kolom Rambut atau hijab masuk prompt Sheet`);
    assert.ok(!hijabPrompt.includes(`Hijab: ${NP}`), `${tag}: hijab tidak lagi Not provided bila diisi`);

    await page.locator('[data-sheet-copy="location"]').click();
    const bg = await page.evaluate(() => String(getActiveProject().character.bg || '').trim());
    assert.equal(await lastCopied(), fill(MUSE.location, bg ? [['LOCATION: [ROOM TYPE, e.g. bedroom / kitchen / living room]', `LOCATION: ${bg}`]] : []), `${tag}: prompt lokasi = file Muse + Latar`);
    assert.ok((await lastCopied()).includes('Time of day: [morning / afternoon / evening / night]'), `${tag}: waktu tidak ditebak`);

    // Cara lanjutan karakter bisa dibuka dan pratinjau Sheet ada.
    await page.locator('#identity-extra > summary').click();
    assert.equal(await page.locator('[data-sheet-merge="character"]').isVisible(), true, `${tag}: pratinjau karakter terlihat setelah dibuka`);
    // Proyek yang sudah memakai foto tiap sudut membuka Cara lanjutan sendiri.
    await page.evaluate(async png => {
      const proj = getActiveProject();
      await writeIdentitySet(proj, 'a', [{ id: 'set-left', label: 'Samping kiri', dataUrl: png }]);
      document.getElementById('identity-extra').open = false;
      delete sheetAdvOpenedFor['identity-extra'];
      renderIdentitySet();
    }, `data:image/png;base64,${PNG.toString('base64')}`);
    assert.equal(await page.locator('#identity-extra').evaluate(el => el.open), true, `${tag}: Cara lanjutan terbuka di proyek yang sudah punya foto sudut`);

    // Unggah Character Sheet dan Location Sheet.
    await page.setInputFiles('#sheet-upload-character', { name: 'character-sheet.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForFunction(() => uploadedSheet(getActiveProject(), 'CHAR_01'));
    await page.setInputFiles('#sheet-upload-location', { name: 'location-sheet.png', mimeType: 'image/png', buffer: PNG });
    await page.waitForFunction(() => uploadedSheet(getActiveProject(), 'LOC_01'));
    assert.deepEqual(await page.evaluate(() => preflightSheetStatus(getActiveProject()).missing), [], `${tag}: Cek lolos dengan 3 Sheet unggahan`);
    const zip = await page.evaluate(async () => (await flowZipEntries(getActiveProject())).map(e => ({ name: e.name, up: Boolean(e.dataUrl) && (getActiveProject().sheetUploads || []).some(s => s.dataUrl === e.dataUrl) })));
    // P14b (1.34.0): Sheet unggahan tidak lagi disandikan ulang ke JPG, jadi PNG tetap .png.
    for (const name of ['CHAR_01-character-sheet.png', 'PROD_01-product-sheet.png', 'LOC_01-location-sheet.png']) {
      assert.ok(zip.some(e => e.name === name && e.up), `${tag}: ZIP memuat ${name} dari unggahan`);
    }

    // Tersimpan: setelah muat ulang Sheet unggahan masih ada.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 2);
    assert.equal(await page.evaluate(() => (getActiveProject().sheetUploads || []).filter(s => s.dataUrl).length), 3, `${tag}: Sheet unggahan tersimpan`);
    // Backup lama tanpa sheetUploads tetap terbaca; backup baru membawa Sheet unggahan.
    assert.equal(await page.evaluate(() => readBackupImages(getActiveProject().sheetUploads, SHEET_UPLOAD_SLOTS).length), 3, `${tag}: backup membaca Sheet unggahan`);

    // ===== 13x-3: Render =====
    await page.evaluate(() => goToStep(7));
    const guide = page.locator('#step-7 [data-free-key-guide]'); // 13y-4: Langkah 1 juga punya kotak ringkas
    assert.equal(await guide.isVisible(), true, `${tag}: kotak panduan key gratis terlihat`);
    const guideText = await guide.textContent();
    for (const part of ['tidak bisa generate gambar langsung di dalam AdStudio', 'billing aktif di Google Cloud', 'bukan kerusakan', 'ChatGPT atau Nano Banana', 'daftarkan foto wajah depan di menu Karakter', 'utamakan Nano Banana']) {
      assert.ok(guideText.includes(part), `${tag}: panduan memuat "${part}"`);
    }
    for (const promise of ['segera hadir', 'akan bisa', 'nanti bisa']) assert.equal(guideText.toLowerCase().includes(promise), false, `${tag}: tanpa janji "${promise}"`);
    await page.waitForFunction(() => document.querySelectorAll('[data-setup-sheet-report]').length === 3);
    assert.ok((await page.locator('[data-setup-sheet-report="PROD_01"]').textContent()).includes('Sheet unggahan dari jalur 1 foto'), `${tag}: Render menyebut Sheet unggahan`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Render tanpa scroll horizontal`);
    if (SHOTS) await guide.screenshot({ path: resolve(SHOTS, `p13x-render-${viewport.width}.png`) });
    assert.equal(await page.locator('[data-identity-free-key]').count(), 1, `${tag}: satu baris jalur tanpa key di Cara lanjutan karakter`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(outside, [], `${tag}: tanpa permintaan ke API AI`);
    await context.close();
    console.log(`P13x ${tag}: lulus`);
  }
} finally {
  await browser.close();
}
