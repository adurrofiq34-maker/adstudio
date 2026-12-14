// Uji P13t (Character Sheet lengkap dan bahan per adegan, 1.26.0, 10 Des 2026):
// - 13t-1: semua foto identitas (sejak P13u 9 slot, Pose 02 cadangan) punya panel di Character Sheet; dua slot baru
//   Badan penuh depan dan samping; canvas menggambar tepat sebanyak panel berfoto.
// - 13t-2: laporan di bawah Sheet menyebut jumlah panel berfoto dan panel kosong beserta
//   tempat mengisinya.
// - 13t-3: tiap kartu adegan Render punya daftar Bahan di Flow untuk adegan ini.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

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

    // ===== 13t-1 (disesuaikan 1.37.0): petak sudut = 9 panel Sheet, slot lama terpisah =====
    await page.evaluate(() => goToStep(2));
    const ids = await page.evaluate(() => ANGLE_SLOTS.map(s => s.id));
    assert.deepEqual(ids, ['set-face-front', 'set-face-34', 'set-face-side', 'set-half-front', 'set-half-34', 'set-half-side', 'set-full-front', 'set-full-34', 'set-back'], `${tag}: 9 sudut sama dengan panel Sheet`);
    assert.deepEqual(await page.evaluate(() => LEGACY_SET_SLOTS.map(s => s.id)), ['set-left', 'set-right', 'set-expression', 'set-detail', 'set-full-side'], `${tag}: slot lama tetap dikenal untuk data lama`);

    // Seperti laporan Rofik: 6 foto lama terisi, tanpa pose. Samping kiri pindah ke 03, sisanya ke Foto dari versi lama.
    await page.evaluate(async () => {
      const img = color => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); };
      const old = ['set-front', 'set-left', 'set-right', 'set-back', 'set-expression', 'set-detail'];
      const character = getActiveProject().character;
      character.setImages = IDENTITY_SET_SLOTS.filter(s => old.includes(s.id)).map((s, i) => ({ id: s.id, label: s.label, dataUrl: img(`hsl(${i * 50},60%,50%)`) }));
      moveLegacySideAngle(character);
      await writeIdentitySet(getActiveProject(), 'a', character.setImages);
      character.images = [];
    });
    let spec = await page.evaluate(() => { const s = sheetSpecs(getActiveProject(), ['character'])[0]; return { labels: s.panels.map(p => p.label), n: s.filled, grid: [s.cols, s.rows] }; });
    assert.deepEqual(spec.labels, ['FACE · FRONT', 'FACE · SIDE', 'FULL BODY · BACK'], `${tag}: foto lama yang punya pasangan masuk Sheet, urut seperti Sheet Gemini`);
    assert.deepEqual(spec.grid, [3, 1], `${tag}: 3 foto jadi 3x1`);
    await page.waitForSelector('[data-legacy-photo]', { state: 'attached' });
    assert.deepEqual(await page.locator('[data-legacy-photo]').evaluateAll(els => els.map(el => el.dataset.legacyPhoto)), ['set-right', 'set-expression', 'set-detail'], `${tag}: foto lama tanpa pasangan tersimpan di Foto dari versi lama`);

    // ===== 13t-2: laporan di bawah Sheet susunan =====
    await page.waitForSelector('[data-sheet-preview="character"] [data-sheet-report]');
    const report = (await page.locator('[data-sheet-preview="character"] figcaption').textContent()).replace(/\s+/g, ' ');
    assert.ok(report.includes('Disusun dari 3 foto yang kamu unggah.'), `${tag}: laporan jumlah foto`);
    assert.ok(report.includes('Opsional, belum diisi: Wajah tiga perempat, Setengah badan depan,'), `${tag}: laporan menyebut sudut yang kosong`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 2 tanpa scroll horizontal`);

    // Lengkapi: 9 foto + Pose 02 = 9 dari 9, canvas menggambar 9 panel.
    await page.evaluate(async () => {
      const img = color => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); };
      await writeIdentitySet(getActiveProject(), 'a', ANGLE_SLOTS.map((s, i) => ({ id: s.id, label: s.label, dataUrl: img(`hsl(${i * 40},60%,50%)`) })));
      getActiveProject().character.images = [{ id: 'medium', label: '02. Setengah Badan (Medium)', dataUrl: img('#cc3') }];
    });
    spec = await page.evaluate(() => { const s = sheetSpecs(getActiveProject(), ['character'])[0]; return { filled: s.filled, notes: s.notes }; });
    assert.equal(spec.filled, 9, `${tag}: 9 dari 9 panel berfoto`);
    assert.deepEqual(spec.notes, ['Disusun dari 9 foto yang kamu unggah. Tidak ada gambar tambahan yang dibuat.'], `${tag}: catatan jujur`);
    const drawn = await page.evaluate(async () => {
      let calls = 0;
      const orig = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (...args) { calls++; return orig.apply(this, args); };
      try { await composeSheets(getActiveProject(), ['character']); } finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
      return calls;
    });
    assert.equal(drawn, 9, `${tag}: canvas menggambar 9 foto`);
    assert.deepEqual(await page.evaluate(() => characterSheetReport(getActiveProject().character)), ['Disusun dari 9 foto yang kamu unggah. Tidak ada gambar tambahan yang dibuat.'], `${tag}: laporan penuh`);

    // ===== 13t-3 (diubah 13y-2): daftar Bahan per adegan dihapus, satu daftar bersama di atas =====
    await page.evaluate(() => goToStep(7));
    assert.equal(await page.locator('[data-scene-materials]').count(), 0, `${tag}: tanpa daftar Bahan per adegan`);
    assert.ok((await page.locator('[data-scene-reminder]').first().textContent()).includes('Sheet sudah jadi Bahan'), `${tag}: kartu adegan merujuk ke Bahan bersama`);
    assert.ok((await page.locator('#flow-setup-sheets').textContent()).includes('Character Sheet'), `${tag}: Character Sheet di daftar bersama`);
    assert.ok((await page.locator('[data-setup-sheet-report="CHAR_01"]').textContent()).includes('Disusun dari 9 foto'), `${tag}: Persiapan 1 memakai laporan yang sama`);
    assert.ok(await noHorizontalScroll(), `${tag}: Render tanpa scroll horizontal`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa permintaan AI`);
    await context.close();
  }
  console.log('test-p13t: lulus (foto identitas mengisi 9 panel, slot badan penuh depan dan samping, laporan panel kosong, bahan Flow per adegan, 375px dan desktop)');
} finally {
  await browser.close();
}
