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

    // ===== 13t-1: dua slot baru di Foto identitas =====
    await page.evaluate(() => goToStep(2));
    const ids = await page.evaluate(() => IDENTITY_SET_SLOTS.map(s => s.id));
    assert.deepEqual(ids.slice(-2), ['set-full-front', 'set-full-side'], `${tag}: slot badan penuh depan dan samping`);
    for (const id of ['set-full-front', 'set-full-side']) {
      assert.equal(await page.locator(`#identity-extra-grid [data-identity-row="${id}"]`).count(), 1, `${tag}: baris ${id} tampil di Foto tambahan`);
      assert.equal(await page.locator(`[data-identity-copy="${id}"]`).count(), 1, `${tag}: ${id} punya Salin prompt`);
    }
    assert.equal((await page.locator('#identity-set-count').textContent()).trim().endsWith('dari 9 terisi'), true, `${tag}: hitungan dari 9 (P13u)`);

    // Seperti laporan Rofik: 6 foto lama terisi, tanpa pose. Semua 6 harus masuk Sheet.
    await page.evaluate(async () => {
      const img = color => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); };
      const old = ['set-front', 'set-left', 'set-right', 'set-back', 'set-expression', 'set-detail'];
      await writeIdentitySet(getActiveProject(), 'a', IDENTITY_SET_SLOTS.filter(s => old.includes(s.id)).map((s, i) => ({ id: s.id, label: s.label, dataUrl: img(`hsl(${i * 50},60%,50%)`) })));
      getActiveProject().character.images = [];
    });
    let spec = await page.evaluate(() => { const s = sheetSpecs(getActiveProject(), ['character'])[0]; return { labels: s.panels.map(p => p.label), filled: s.panels.map(p => Boolean(p.img)), n: s.filled }; });
    assert.deepEqual(spec.labels, ['FACE · FRONT', 'FACE · LEFT', 'FACE · RIGHT', 'UPPER BODY · FRONT', 'CLOSE-UP · EXPRESSION', 'DETAIL · OUTFIT', 'FULL BODY · FRONT', 'FULL BODY · SIDE', 'FULL BODY · BACK'], `${tag}: label panel sesuai isi foto`);
    assert.deepEqual(spec.filled, [true, true, true, false, true, true, false, false, true], `${tag}: keenam foto lama masuk Sheet`);

    // ===== 13t-2: laporan di bawah Sheet =====
    await page.evaluate(() => { document.getElementById('identity-extra').open = true; }); // P13x: Gabung ada di Cara lanjutan
    await page.locator('[data-sheet-merge="character"] button').scrollIntoViewIfNeeded();
    await page.locator('[data-sheet-merge="character"] button').click();
    await page.waitForSelector('[data-sheet-preview="character"] [data-sheet-report]');
    const report = (await page.locator('[data-sheet-preview="character"] figcaption').textContent()).replace(/\s+/g, ' ');
    assert.ok(report.includes('6 dari 9 panel berisi foto. Semua 6 foto identitas yang terisi masuk Sheet.'), `${tag}: laporan jumlah panel`);
    assert.ok(report.includes('Setengah badan depan (isi Setengah badan depan di Foto identitas, Langkah 2)'), `${tag}: laporan menyebut slot setengah badan (P13u)`);
    assert.ok(report.includes('Badan penuh depan (isi Badan penuh depan di Foto identitas, Langkah 2)'), `${tag}: laporan menyebut slot baru`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 2 tanpa scroll horizontal`);

    // Lengkapi: 9 foto + Pose 02 = 9 dari 9, canvas menggambar 9 panel.
    await page.evaluate(async () => {
      const img = color => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); };
      await writeIdentitySet(getActiveProject(), 'a', IDENTITY_SET_SLOTS.map((s, i) => ({ id: s.id, label: s.label, dataUrl: img(`hsl(${i * 40},60%,50%)`) })));
      getActiveProject().character.images = [{ id: 'medium', label: '02. Setengah Badan (Medium)', dataUrl: img('#cc3') }];
    });
    spec = await page.evaluate(() => { const s = sheetSpecs(getActiveProject(), ['character'])[0]; return { filled: s.filled, notes: s.notes }; });
    assert.equal(spec.filled, 9, `${tag}: 9 dari 9 panel berfoto`);
    assert.deepEqual(spec.notes, [], `${tag}: tanpa catatan panel kosong`);
    const drawn = await page.evaluate(async () => {
      let calls = 0;
      const orig = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (...args) { calls++; return orig.apply(this, args); };
      try { await composeSheets(getActiveProject(), ['character']); } finally { CanvasRenderingContext2D.prototype.drawImage = orig; }
      return calls;
    });
    assert.equal(drawn, 9, `${tag}: canvas menggambar 9 foto`);
    assert.deepEqual(await page.evaluate(() => characterSheetReport(getActiveProject().character)), ['9 dari 9 panel berisi foto. Semua 9 foto identitas yang terisi masuk Sheet.'], `${tag}: laporan penuh`);

    // ===== 13t-3: bahan Flow per adegan di Render =====
    await page.evaluate(() => goToStep(7));
    const box = page.locator('[data-scene-materials="0"]');
    assert.ok(await box.isVisible(), `${tag}: kotak bahan adegan 1 tampil`);
    const boxText = (await box.textContent()).replace(/\s+/g, ' ');
    assert.ok(boxText.includes('Bahan di Flow untuk adegan ini'), `${tag}: judul kotak bahan`);
    assert.ok(boxText.includes('Character Sheet (@'), `${tag}: Character Sheet dengan nama @`);
    assert.ok(boxText.includes('dahulukan Character Sheet'), `${tag}: urutan prioritas bahan`);
    assert.equal(await page.locator('[data-scene-materials]').count(), await page.evaluate(() => getActiveProject().storyboard.length), `${tag}: satu kotak per adegan`);
    // Pose 02 dipakai adegan 2 pada 4 adegan: kotak adegan 2 menyebut fotonya.
    assert.ok((await page.locator('[data-scene-materials="1"] [data-scene-material="pose-a"]').textContent()).includes('Pose 2'), `${tag}: adegan 2 menyebut foto Pose 2`);
    assert.equal(await page.locator('[data-scene-materials="0"] [data-scene-material="pose-a"]').count(), 0, `${tag}: adegan 1 tanpa foto pose bila pose 01 belum ada`);
    assert.ok((await page.locator('[data-setup-sheet-report="CHAR_01"]').textContent()).includes('9 dari 9 panel berisi foto'), `${tag}: Persiapan 1 memakai laporan yang sama`);
    assert.ok(await noHorizontalScroll(), `${tag}: Render tanpa scroll horizontal`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa permintaan AI`);
    await context.close();
  }
  console.log('test-p13t: lulus (foto identitas mengisi 9 panel, slot badan penuh depan dan samping, laporan panel kosong, bahan Flow per adegan, 375px dan desktop)');
} finally {
  await browser.close();
}
