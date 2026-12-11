// Uji P13q (Sheet terkunci + durasi fleksibel, 1.23.0, 10 Des 2026):
// - 13q-1: foto slot disusun jadi 3 Sheet (Character 3x3 potret 3:4, Product 3x2, Location
//   2x2 persegi) dengan label yang benar; panel tanpa foto kosong, tidak diisi tebakan;
//   pratinjau di Langkah 1 dan 2; ZIP berisi 3 Sheet + folder foto-sumber; Langkah 7 hanya
//   meminta 3 Sheet.
// - 13q-2: durasi per adegan 4/6/8/10 detik (tanpa 15), timeline dan total ikut berubah,
//   patokan kata tampil, dialog melebihi patokan diberi peringatan tanpa dipotong.
// - 13q-3: kredit dihitung dari jumlah detik semua adegan, tanggal cek bertahun.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const words = n => Array.from({ length: n }, (_, i) => `kata${i + 1}`).join(' ');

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
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

    // Foto uji: gambar berwarna kecil dari canvas (tanpa jaringan).
    await page.evaluate(() => {
      const img = color => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); };
      const proj = getActiveProject();
      proj.product.kind = 'fisik';
      proj.character.setImages = [
        { id: 'set-front', label: 'Potret wajah depan', dataUrl: img('#c33') },
        { id: 'set-left', label: 'Samping kiri', dataUrl: img('#3c3') },
        { id: 'set-back', label: 'Belakang (full body)', dataUrl: img('#33c') }
      ];
      proj.character.images = [{ id: 'medium', label: '02. Setengah Badan (Medium)', dataUrl: img('#cc3') }];
      proj.productImages = [
        { id: 'prod-1', dataUrl: img('#a1a') }, { id: 'prod-2', dataUrl: img('#1aa') }, { id: 'prod-3', dataUrl: img('#aa1') }
      ];
      proj.locationImages = [{ id: 'loc-wide', dataUrl: img('#555') }, { id: 'loc-left', dataUrl: img('#999') }];
      proj.storyboard.forEach(scene => { delete scene.clipSec; });
      normalizeSceneDurations(proj);
      saveToStorage();
    });

    // ===== 13q-1: susunan Sheet =====
    const specs = await page.evaluate(() => sheetSpecs(getActiveProject()).map(s => ({
      kind: s.kind, id: s.id, file: s.file, cols: s.cols, rows: s.rows, width: s.width, height: s.height,
      labels: s.panels.map(p => p.label), filled: s.panels.map(p => Boolean(p.img)), meta: s.meta, notes: s.notes
    })));
    assert.deepEqual(specs.map(s => s.kind), ['character', 'product', 'location'], `${tag}: 3 Sheet`);
    const [ch, pr, lo] = specs;
    assert.equal(ch.cols * ch.rows, 9, `${tag}: Character Sheet 3x3`);
    assert.equal(ch.width / ch.height, 0.75, `${tag}: Character Sheet potret 3:4`);
    assert.deepEqual(ch.labels, /* 13t-1: kisi dari slot foto */ ['FACE · FRONT', 'FACE · LEFT', 'FACE · RIGHT', 'UPPER BODY · FRONT', 'CLOSE-UP · EXPRESSION', 'DETAIL · OUTFIT', 'FULL BODY · FRONT', 'FULL BODY · SIDE', 'FULL BODY · BACK'], `${tag}: label Character Sheet`);
    assert.deepEqual(ch.filled, [true, true, false, true, false, false, false, false, true], `${tag}: panel karakter hanya dari foto yang ada`);
    assert.deepEqual(ch.meta.map(m => m[0]), ['NAME', 'GENDER', 'HEIGHT', 'WEIGHT'], `${tag}: strip metadata`);
    assert.equal(ch.meta[2][1], 'Not provided', `${tag}: tinggi tidak ditebak`);
    assert.equal(ch.meta[3][1], 'Not provided', `${tag}: berat tidak ditebak`);
    assert.ok(ch.notes.some(n => n.includes('rekonstruksi, bukan foto asli')), `${tag}: catatan rekonstruksi badan penuh`);
    assert.equal(pr.cols * pr.rows, 6, `${tag}: Product Sheet 3x2`);
    assert.deepEqual(pr.labels, ['FRONT', 'SIDE', 'THREE-QUARTER', 'BACK', 'TOP / CAP', 'DETAIL'], `${tag}: label Product Sheet (bawah diganti tutup yang terlihat)`);
    assert.deepEqual(pr.filled, [true, false, false, true, true, false], `${tag}: sisi produk tak terlihat dibiarkan kosong`);
    assert.equal(lo.cols * lo.rows, 4, `${tag}: Location Sheet 2x2`);
    assert.equal(lo.width, lo.height, `${tag}: Location Sheet persegi 1:1`);
    assert.deepEqual(lo.labels, ['UTARA (NORTH)', 'TIMUR (EAST)', 'SELATAN (SOUTH)', 'BARAT (WEST)'], `${tag}: label Location Sheet`);
    assert.deepEqual(lo.filled, [true, false, false, true], `${tag}: UTARA dari foto wide, panel lain tanpa foto kosong`);

    // Gambar Sheet: PNG dengan ukuran benar, drawImage hanya untuk panel berfoto.
    const drawn = await page.evaluate(async () => {
      const original = CanvasRenderingContext2D.prototype.drawImage;
      let calls = 0;
      CanvasRenderingContext2D.prototype.drawImage = function (...args) { calls += 1; return original.apply(this, args); };
      try {
        const out = [];
        for (const spec of sheetSpecs(getActiveProject())) {
          calls = 0;
          const url = await composeSheet(spec);
          const img = await loadSheetImage(url);
          out.push({ id: spec.id, png: url.startsWith('data:image/png'), w: img.width, h: img.height, calls, filled: spec.filled });
        }
        return out;
      } finally { CanvasRenderingContext2D.prototype.drawImage = original; }
    });
    drawn.forEach(d => {
      assert.ok(d.png, `${tag}: ${d.id} berupa PNG`);
      assert.equal(d.calls, d.filled, `${tag}: ${d.id} hanya menggambar panel yang berfoto (${d.calls} dari ${d.filled})`);
    });
    assert.deepEqual(drawn.map(d => [d.w, d.h]), [[1500, 2000], [1800, 1400], [1600, 1600]], `${tag}: ukuran Sheet`);

    // Produk hanya disebut: tanpa Product Sheet. Tanpa foto: tanpa Sheet.
    const edge = await page.evaluate(() => {
      const copy = JSON.parse(JSON.stringify(getActiveProject()));
      copy.product.kind = 'disebut';
      const mention = sheetSpecs(copy).map(s => s.kind);
      copy.character.setImages = []; copy.character.images = []; copy.locationImages = [];
      return { mention, none: sheetSpecs(copy).length };
    });
    assert.deepEqual(edge.mention, ['character', 'location'], `${tag}: produk disebut tanpa Product Sheet`);
    assert.equal(edge.none, 0, `${tag}: tanpa foto tanpa Sheet`);

    // Tombol Gabung dan pratinjau di Langkah 1 dan 2.
    await page.evaluate(() => goToStep(1));
    await page.evaluate(() => { document.getElementById('product-sheet-adv').open = true; }); // P13x: Gabung ada di Cara lanjutan
    await page.locator('[data-sheet-merge="product"] button').click();
    await page.locator('[data-sheet-preview="product"] .sheet-preview img').waitFor();
    assert.ok(await page.locator('[data-sheet-preview="product"] [data-sheet-download]').isVisible(), `${tag}: tombol unduh Product Sheet`);
    assert.match(await page.locator('[data-sheet-preview="product"]').textContent(), /3 dari 6 panel berisi foto/, `${tag}: jumlah panel produk`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 1 tanpa scroll horizontal`);
    await page.evaluate(() => goToStep(2));
    await page.evaluate(() => { document.getElementById('identity-extra').open = true; }); // P13x: Gabung ada di Cara lanjutan
    await page.locator('[data-sheet-merge="character"] button').click();
    await page.locator('[data-sheet-preview="character"] .sheet-preview img').waitFor();
    assert.match(await page.locator('[data-sheet-preview="character"]').textContent(), /4 dari 9 panel berisi foto/, `${tag}: jumlah panel karakter`);
    assert.match(await page.locator('[data-sheet-preview="character"]').textContent(), /tidak menjamin wajah atau produk 100% sama/, `${tag}: tanpa klaim 100% sama`);
    await page.evaluate(() => mergeSheet('location'));
    await page.locator('[data-sheet-preview="location"] .sheet-preview img').waitFor({ state: 'attached' });
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 2 tanpa scroll horizontal`);
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-sheet-preview="character"] [data-sheet-download]').click()]);
    assert.equal(download.suggestedFilename(), 'CHAR_01-character-sheet.png', `${tag}: nama file Character Sheet`);
    // Slot satu-satu tetap ada.
    assert.ok(await page.locator('#identity-set-wrap').count() === 1 && await page.locator('#location-photos-grid').count() === 1, `${tag}: slot foto tetap ada`);

    // ZIP: 3 Sheet di folder utama, foto sumber di foto-sumber/.
    const zipNames = await page.evaluate(async () => (await flowZipEntries(getActiveProject())).map(f => f.name));
    assert.deepEqual(zipNames.filter(n => !n.includes('/')), ['CHAR_01-character-sheet.png', 'PROD_01-product-sheet.png', 'LOC_01-location-sheet.png'], `${tag}: ZIP berisi 3 Sheet`);
    assert.ok(zipNames.filter(n => n.includes('/')).every(n => n.startsWith('foto-sumber/')) && zipNames.length > 3, `${tag}: foto sumber di folder foto-sumber`);

    // ===== 13q-2: durasi per adegan =====
    await page.evaluate(() => goToStep(6));
    assert.deepEqual(await page.evaluate(() => CLIP_SECONDS), [4, 6, 8, 10], `${tag}: pilihan 4/6/8/10, tanpa 15`);
    assert.equal(await page.locator('[data-clip-picker="0"] [data-clip-sec]').count(), 4, `${tag}: 4 pilihan durasi per adegan`);
    assert.match(await page.locator('[data-clip-words="0"]').textContent(), /14 sampai 21 kata/, `${tag}: patokan 8 detik bawaan`);
    const clickClip = async (index, sec) => {
      await page.evaluate(i => showMobileScene(i), index);
      await page.locator(`#storyboard-film-sheet .film-scene.is-active [data-clip-picker="${index}"] [data-clip-sec="${sec}"]`).click();
    };
    await clickClip(0, 4);
    await clickClip(2, 10);
    const timeline = await page.evaluate(() => ({ ranges: getActiveProject().storyboard.map(s => s.duration), total: storyboardTotalSec(getActiveProject()) }));
    assert.deepEqual(timeline.ranges, ['00:00 - 00:04', '00:04 - 00:12', '00:12 - 00:22', '00:22 - 00:30'], `${tag}: timeline adegan mengikuti durasi`);
    assert.equal(timeline.total, 30, `${tag}: total 4+8+10+8 = 30 detik`);
    const summary = await page.locator('#storyboard-summary').textContent();
    assert.ok(summary.includes('±30 detik') && summary.includes('4 sampai 10 detik per adegan'), `${tag}: ringkasan durasi: ${summary.replace(/\s+/g, ' ')}`);
    await page.evaluate(() => showMobileScene(2));
    assert.match(await page.locator('[data-clip-words="2"]').textContent(), /18 sampai 27 kata/, `${tag}: patokan 10 detik`);
    assert.equal(await page.locator('[data-clip-picker="2"] [data-clip-sec="10"]').getAttribute('aria-pressed'), 'true', `${tag}: 10 detik terpilih`);

    // Dialog melebihi patokan: peringatan, teks tidak dipotong.
    const long = words(15);
    await page.evaluate(([text]) => { const p = getActiveProject(); p.storyboard[0].dialogue = text; p.storyboard[2].dialogue = text.split(' ').slice(0, 14).join(' ') + ' ' + text; renderStoryboard(); showMobileScene(0); }, [long]);
    assert.match(await page.locator('[data-dialog-warn="0"]').textContent(), /Melebihi patokan 4 detik \(8 sampai 13 kata\)/, `${tag}: peringatan dialog 4 detik`);
    assert.equal(await page.evaluate(() => getActiveProject().storyboard[0].dialogue), long, `${tag}: dialog tidak dipotong`);
    assert.equal(await page.locator('[data-dialog-warn="2"]').count(), 1, `${tag}: 29 kata di 10 detik juga diberi peringatan`);
    await page.evaluate(([text]) => { const p = getActiveProject(); p.storyboard[2].dialogue = text; renderStoryboard(); }, [words(25)]);
    assert.equal(await page.locator('[data-dialog-warn="2"]').count(), 0, `${tag}: 25 kata di 10 detik aman`);
    assert.equal(await page.evaluate(n => dialogueTiming(n, 8).status, words(22)), 'long', `${tag}: 22 kata di 8 detik melebihi patokan`);
    assert.equal(await page.evaluate(n => dialogueTiming(n, 6).status, words(16)), 'ok', `${tag}: 16 kata di 6 detik aman`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 6 tanpa scroll horizontal`);

    // Cek render menerima durasi campuran; backup membawa durasi; durasi aneh kembali 8.
    const pre = await page.evaluate(() => { const p = getActiveProject(); p.storyboard[0].dialogue = 'kata satu dua tiga empat lima enam tujuh delapan sembilan'; return preflightItems(p).find(i => i.id === 'duration'); });
    assert.equal(pre.state, 'pass', `${tag}: cek durasi lolos untuk 4/8/10 detik: ${pre.note}`);
    const backup = await page.evaluate(() => {
      const p = readBackupProject(JSON.parse(JSON.stringify(getActiveProject())), 'uji-backup');
      const odd = JSON.parse(JSON.stringify(getActiveProject()));
      odd.storyboard[1].clipSec = 15;
      normalizeSceneDurations(odd);
      return { secs: p.storyboard.map(clipSecOf), odd: clipSecOf(odd.storyboard[1]), oddRange: odd.storyboard[1].duration };
    });
    assert.deepEqual(backup.secs, [4, 8, 10, 8], `${tag}: backup membawa durasi adegan`);
    assert.equal(backup.odd, 8, `${tag}: durasi 15 dari data lama kembali ke 8`);
    assert.equal(backup.oddRange, '00:04 - 00:12', `${tag}: rentang adegan dinormalkan`);

    // ===== 13q-3: kredit dari jumlah detik =====
    await page.evaluate(() => goToStep(3));
    assert.equal(await page.locator('[data-credit-calc="360p"]').textContent(), '30 detik × 1 = ± 30 kredit', `${tag}: kredit 360p dari jumlah detik`);
    assert.equal(await page.locator('[data-credit-calc="720p"]').textContent(), '30 detik × 3 = ± 90 kredit', `${tag}: kredit 720p dari jumlah detik`);
    await page.evaluate(() => goToStep(7));
    const credit = await page.evaluate(() => ({
      total: document.querySelector('[data-flow-credit-total]').textContent,
      low: document.querySelector('[data-flow-credit-total-low]').textContent,
      sec: document.querySelector('[data-flow-total-sec]').textContent,
      dates: [...document.querySelectorAll('[data-flow-date]')].map(el => el.textContent),
      plan: document.querySelector('[data-plan-date]').textContent
    }));
    assert.deepEqual([credit.total, credit.low, credit.sec], ['90', '30', '30'], `${tag}: kredit Render dari 30 detik`);
    assert.ok(credit.dates.every(d => d === '11 Desember 2026') /* 13y-1: kredit dicek ulang 11 Des 2026 */, `${tag}: tanggal cek kredit bertahun: ${credit.dates.join(' | ')}`);
    assert.equal(credit.plan, '28 November 2026', `${tag}: tanggal harga paket tidak ikut berubah`);
    await page.evaluate(() => setSceneClipSec(1, 6));
    assert.equal(await page.locator('[data-flow-credit-total-low]').first().textContent().then(t => t), '30', `${tag}: angka Render diperbarui saat Langkah 7 dirender ulang`);
    await page.evaluate(() => goToStep(7));
    assert.equal(await page.locator('[data-flow-credit-total-low]').first().textContent(), '28', `${tag}: 4+6+10+8 = 28 detik = ± 28 kredit 360p`);
    assert.ok(await page.locator('[data-flow-clip-sec="2"]').textContent().then(t => t.includes('10 detik')), `${tag}: kartu Render menyebut durasi Flow per adegan`);

    // ===== 13q-1: Langkah 7 hanya meminta 3 Sheet =====
    await page.locator('[data-sheet-list] li img').first().waitFor();
    const render = await page.evaluate(() => ({
      count: document.querySelector('[data-sheet-total]').textContent,
      sheets: [...document.querySelectorAll('[data-sheet-list] li')].map(li => li.dataset.sheetId),
      visible: [...document.querySelectorAll('#render-materials-list li[data-material]')].filter(li => li.checkVisibility()).map(li => li.dataset.material),
      note: document.querySelector('[data-sheet-flow-note]').textContent,
      optionalOpen: document.querySelector('[data-material-optional]')?.open
    }));
    assert.equal(render.count, '3 Sheet untuk diunggah ke Flow', `${tag}: judul 3 Sheet`);
    assert.deepEqual(render.sheets, ['CHAR_01', 'PROD_01', 'LOC_01'], `${tag}: daftar Sheet`);
    assert.deepEqual(render.visible, ['sheet', 'sheet', 'sheet'], `${tag}: yang terlihat hanya 3 Sheet`);
    assert.ok(render.note.startsWith('Unggah ketiga Sheet ini di Flow sebagai Bahan/Ingredients.') && render.note.includes('Sheet itu tidak bisa diandalkan'), `${tag}: penjelasan Sheet di Render`);
    assert.equal(render.optionalOpen, false, `${tag}: foto satu-satu di lipatan tertutup`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 7 tanpa scroll horizontal`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa panggilan AI`);
    await context.close();
    console.log(`P13q ${tag}: lulus`);
  }
} finally {
  await browser.close();
}
