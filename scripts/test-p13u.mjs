// Uji P13u (slot Setengah badan depan, 1.26.1, 11 Des 2026):
// - 13u-1: Foto identitas punya slot ke-9, Setengah badan depan, di lipatan Foto tambahan,
//   dengan Unggah, Buat dari foto depan, dan Salin prompt.
// - 13u-2: panel UPPER BODY di Character Sheet diambil dari slot itu, jadi 9 dari 9 panel
//   bisa terisi dari Foto identitas saja; bila slot kosong, Pose 02 tetap dipakai (proyek lama).
// - Laporan panel kosong menunjuk ke Setengah badan depan di Foto identitas, bukan Pose 02.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
// Tangkapan layar opsional: SHOTS_DIR=<folder> node scripts/test-p13u.mjs
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const SHOTS = process.env.SHOTS_DIR || '';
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

    // ===== 13u-1: slot baru tampil =====
    await page.evaluate(() => goToStep(2));
    const slot = await page.evaluate(() => IDENTITY_SET_SLOTS.find(s => s.id === 'set-half-front'));
    assert.ok(slot, `${tag}: slot set-half-front ada`);
    assert.equal(slot.label, 'Setengah badan depan', `${tag}: label slot`);
    assert.equal(slot.file, 'setengah-badan-depan', `${tag}: nama file slot`);
    assert.match(slot.shot, /waist up/, `${tag}: shot pinggang ke atas`);
    assert.equal(await page.evaluate(() => IDENTITY_SET_SLOTS.length), 9, `${tag}: 9 slot foto identitas`);
    assert.equal((await page.locator('#identity-set-count').textContent()).trim(), '0 dari 9 terisi', `${tag}: hitungan dari 9`);
    assert.equal((await page.locator('#identity-extra-count').textContent()).trim(), '0 dari 8', `${tag}: lipatan 0 dari 8`);
    assert.equal(await page.locator('#btn-generate-set-label').textContent(), 'Buat 9 foto identitas (total sekitar US$0,60)', `${tag}: tombol massal 9 foto`);
    assert.ok((await page.locator('[data-identity-optional]').textContent()).includes('Delapan foto lain opsional'), `${tag}: teks delapan foto opsional`);
    await page.locator('#identity-extra > summary').click(); // P13x: Cara lanjutan tertutup di semua ukuran
    const row = page.locator('#identity-extra-grid [data-identity-row="set-half-front"]');
    assert.equal(await row.count(), 1, `${tag}: baris setengah badan di Foto tambahan`);
    // P13aa: baris cukup Unggah (dan Hapus bila berisi); tanpa Gemini Key tidak ada tombol generate atau Salin prompt.
    assert.ok(await row.locator('[data-identity-upload="set-half-front"]').isVisible(), `${tag}: Unggah tampil`);
    assert.equal(await row.locator('[data-identity-generate], [data-identity-copy]').count(), 0, `${tag}: tanpa generate dan Salin prompt per baris`);
    assert.ok(await page.locator('#identity-set-generate').isHidden(), `${tag}: tombol massal tersembunyi tanpa Gemini Key`);
    assert.ok(await page.locator('[data-identity-free-key]').isVisible(), `${tag}: satu kalimat jalur tanpa key`);
    assert.equal((await row.locator('[data-slot-tag]').textContent()).trim(), 'Opsional', `${tag}: slot berlabel Opsional`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 2 tanpa scroll horizontal`);
    if (SHOTS) await page.locator('#identity-set-wrap').screenshot({ path: resolve(SHOTS, `p13u-langkah2-${viewport.width}.png`) });

    const img = color => `(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = '${color}'; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); })()`;
    const panelsOf = () => page.evaluate(() => { const s = sheetSpecs(getActiveProject(), ['character'])[0]; return { panels: s.panels.map(p => ({ label: p.label, src: p.img?.dataUrl || null })), filled: s.filled }; });

    // ===== 13u-2: 9 dari 9 hanya dari Foto identitas, tanpa pose =====
    await page.evaluate(async () => {
      const img = color => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); };
      await writeIdentitySet(getActiveProject(), 'a', IDENTITY_SET_SLOTS.map((s, i) => ({ id: s.id, label: s.label, dataUrl: img(`hsl(${i * 40},60%,50%)`) })));
      getActiveProject().character.images = [];
    });
    let spec = await panelsOf();
    assert.equal(spec.filled, 9, `${tag}: 9 dari 9 panel tanpa pose`);
    const halfSrc = await page.evaluate(() => getActiveProject().character.setImages.find(i => i.id === 'set-half-front').dataUrl);
    assert.equal(spec.panels[3].label, 'UPPER BODY · FRONT', `${tag}: panel ke-4 setengah badan`);
    assert.equal(spec.panels[3].src, halfSrc, `${tag}: panel setengah badan memakai Foto identitas`);
    assert.deepEqual(await page.evaluate(() => characterSheetReport(getActiveProject().character)), ['Disusun dari 9 foto yang kamu unggah. Tidak ada gambar tambahan yang dibuat.'], `${tag}: laporan penuh`);
    // Pose 02 ada tapi slot terisi: slot tetap menang.
    await page.evaluate(src => { getActiveProject().character.images = [{ id: 'medium', label: '02. Setengah Badan (Medium)', dataUrl: src }]; }, await page.evaluate(img('#cc3')));
    spec = await panelsOf();
    assert.equal(spec.panels[3].src, halfSrc, `${tag}: slot menang atas Pose 02`);
    await page.evaluate(() => { document.getElementById('identity-extra').open = true; renderIdentitySet(); }); // P13aa: pratinjau otomatis
    await page.waitForFunction(() => /Disusun dari 9 foto/.test(document.querySelector('[data-sheet-preview="character"]')?.textContent || ''));
    assert.ok(await noHorizontalScroll(), `${tag}: Sheet tanpa scroll horizontal`);
    if (SHOTS) await page.locator('[data-sheet-preview="character"]').screenshot({ path: resolve(SHOTS, `p13u-sheet-${viewport.width}.png`) });

    // ===== Cadangan: slot kosong, Pose 02 dipakai seperti proyek lama =====
    await page.evaluate(async () => {
      const proj = getActiveProject();
      await writeIdentitySet(proj, 'a', proj.character.setImages.filter(i => i.id !== 'set-half-front'));
    });
    spec = await panelsOf();
    const poseSrc = await page.evaluate(() => getActiveProject().character.images[0].dataUrl);
    assert.equal(spec.panels[3].src, poseSrc, `${tag}: slot kosong jatuh ke Pose 02`);
    assert.equal(spec.filled, 9, `${tag}: tetap 9 dari 9 dengan Pose 02`);

    // ===== Laporan panel kosong menyebut slot baru =====
    await page.evaluate(() => { getActiveProject().character.images = []; });
    const report = (await page.evaluate(() => characterSheetReport(getActiveProject().character))).join(' ');
    assert.ok(report.startsWith('Disusun dari 8 foto yang kamu unggah.'), `${tag}: laporan 8 foto (${report})`);
    assert.ok(report.includes('Opsional, belum diisi: Setengah badan depan.'), `${tag}: laporan menunjuk slot setengah badan`);
    assert.equal(report.includes('Pose 02'), false, `${tag}: laporan tidak lagi menyebut Pose 02`);

    // Render tetap tanpa scroll horizontal.
    await page.evaluate(() => goToStep(7));
    assert.ok(await noHorizontalScroll(), `${tag}: Render tanpa scroll horizontal`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa permintaan AI`);
    await context.close();
  }
  console.log('test-p13u: lulus (slot Setengah badan depan, 9 dari 9 dari Foto identitas, cadangan Pose 02, laporan panel kosong, 375px dan 1440px)');
} finally {
  await browser.close();
}
