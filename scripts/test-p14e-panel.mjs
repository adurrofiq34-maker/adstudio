// Uji 1.37.0 (14 Des 2026), menggantikan uji panel 1.35.1:
// (a) deteksi grid Sheet (strip tulisan, celah putih + label, tanpa grid = bagi rata dengan peringatan);
// (b) sebelum Sheet hanya satu baris penanda, tiga kartu langkah berjejer di desktop dan bertumpuk di HP;
// (c) Sheet diunggah: kisi 9 sudut terisi panel dengan urutan dan nama yang sama dengan Sheet, tanpa scroll horizontal;
// (d) Ubah per sudut: ganti dengan foto sendiri, kembalikan ke panel Sheet; foto depan tidak berubah;
// (e) ZIP: panel/ satu file per sudut sesuai isi petak, tanpa duplikat di foto-sumber, daftar Isi ZIP cocok;
// (f) data lama: samping kiri pindah ke 03 Wajah samping (tetap ada setelah muat ulang), close-up ke Foto dari versi lama.
// Tanpa API Key, tanpa permintaan keluar. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const TINY = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

// Nama berkas dari central directory ZIP (tanpa kompresi, buatan buildStoredZip).
function zipEntries(buf) {
  const out = [];
  for (let i = 0; i < buf.length - 46; i++) {
    if (buf.readUInt32LE(i) !== 0x02014b50) continue;
    const size = buf.readUInt32LE(i + 20);
    const nameLen = buf.readUInt16LE(i + 28);
    const offset = buf.readUInt32LE(i + 42);
    const name = buf.slice(i + 46, i + 46 + nameLen).toString('utf8');
    const dataStart = offset + 30 + buf.readUInt16LE(offset + 26) + buf.readUInt16LE(offset + 28);
    out.push({ name, data: buf.slice(dataStart, dataStart + size) });
    i += 45 + nameLen;
  }
  return out;
}
const pngSize = data => ({ w: data.readUInt32BE(16), h: data.readUInt32BE(20) });

// Menggambar Sheet buatan di halaman. Hasil: dataUrl + kotak panel sebenarnya (pecahan 0..1).
const DRAW_SHEET = ({ W, H, strip, lines, captions, plain }) => {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
  const truth = [];
  if (plain) {
    for (let i = 0; i < 40; i++) { x.fillStyle = `hsl(${i * 37} 60% 50%)`; x.fillRect((i * 97) % W, (i * 53) % H, W * 0.3, H * 0.3); }
    return { dataUrl: c.toDataURL('image/png'), truth };
  }
  const top = strip ? Math.round(H * 0.1) : 0;
  if (strip) {
    x.fillStyle = '#222';
    for (let i = 0; i < 4; i++) x.fillRect(W * 0.06 + i * W * 0.22, top * 0.35, W * 0.16, top * 0.25);
  }
  const gw = W / 3, gh = (H - top) / 3;
  const colors = ['#c0392b', '#2471a3', '#1e8449', '#7d3c98', '#b9770e', '#117864', '#922b21', '#1a5276', '#6e2c00'];
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) {
    const cx = k * gw, cy = top + r * gh;
    truth.push({ x: cx / W, y: cy / H, w: gw / W, h: gh / H });
    x.fillStyle = colors[r * 3 + k];
    // "Orang": kepala + badan di tengah panel, menyisakan celah putih di tepi panel.
    const bodyTop = cy + gh * 0.1, bodyBottom = cy + gh * (captions ? 0.78 : 0.92);
    x.beginPath(); x.ellipse(cx + gw / 2, bodyTop + gh * 0.1, gw * 0.12, gh * 0.1, 0, 0, Math.PI * 2); x.fill();
    x.fillRect(cx + gw * 0.3, bodyTop + gh * 0.18, gw * 0.4, bodyBottom - bodyTop - gh * 0.18);
    if (captions) { x.fillStyle = '#333'; x.fillRect(cx + gw * 0.25, cy + gh * 0.88, gw * 0.5, gh * 0.04); }
  }
  if (lines) {
    x.fillStyle = '#9a9a9a';
    const t = Math.max(3, Math.round(W * 0.004));
    if (strip) x.fillRect(0, top - t / 2, W, t);
    for (let i = 1; i < 3; i++) { x.fillRect(i * gw - t / 2, top, t, H - top); x.fillRect(0, top + i * gh - t / 2, W, t); }
  }
  return { dataUrl: c.toDataURL('image/png'), truth };
};

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const outside = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/deepseek|generativelanguage|gemini\.google/.test(req.url())) outside.push(req.url()); });
    await page.route(/deepseek|gemini\.google|generativelanguage/, route => route.abort());
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); const p = getActiveProject(); p.character.lock = null; p.characterLock = null; goToStep(2); });
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

    // ===== (a) deteksi grid =====
    const cases = [
      { name: 'strip + garis', W: 1200, H: 1600, strip: true, lines: true },
      { name: 'celah putih + label', W: 900, H: 1200, captions: true },
      { name: 'Sheet 4K dengan garis', W: 2304, H: 3072, lines: true }
    ];
    for (const sheet of cases) {
      const result = await page.evaluate(async ([draw, sheet]) => {
        const { dataUrl, truth } = (0, eval)(`(${draw})`)(sheet);
        const cut = await cutSheetPanels(dataUrl);
        return { truth, fallback: cut.fallback, panels: cut.panels.map(p => ({ n: p.n, w: p.w, h: p.h })), grid: await (async () => {
          const img = await loadSheetImage(dataUrl);
          const s = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
          const c = document.createElement('canvas');
          c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
          const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height);
          return detectSheetGrid(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height).cells;
        })() };
      }, [DRAW_SHEET.toString(), sheet]);
      assert.equal(result.fallback, false, `${tag} ${sheet.name}: grid terbaca, tidak dibagi rata`);
      assert.equal(result.panels.length, 9, `${tag} ${sheet.name}: 9 panel`);
      assert.deepEqual(result.panels.map(p => p.n), ['01', '02', '03', '04', '05', '06', '07', '08', '09'], `${tag} ${sheet.name}: panel bernomor 01 sampai 09`);
      result.grid.forEach((cell, i) => {
        const t = result.truth[i];
        // Kotak potongan berada di dalam panel sebenarnya (toleransi 2,5%) dan menutup orangnya.
        assert.ok(cell.x >= t.x - 0.025 && cell.x + cell.w <= t.x + t.w + 0.025, `${tag} ${sheet.name}: panel ${i + 1} lebar pas (${JSON.stringify(cell)} vs ${JSON.stringify(t)})`);
        assert.ok(cell.y >= t.y - 0.025 && cell.y + cell.h <= t.y + t.h + 0.025, `${tag} ${sheet.name}: panel ${i + 1} tinggi pas (${JSON.stringify(cell)} vs ${JSON.stringify(t)})`);
        assert.ok(cell.w > t.w * 0.8 && cell.h > t.h * (sheet.captions ? 0.7 : 0.8), `${tag} ${sheet.name}: panel ${i + 1} tidak terpotong terlalu kecil`);
        if (sheet.strip && i < 3) assert.ok(cell.y >= 0.095, `${tag} ${sheet.name}: strip tulisan dilewati`);
        if (sheet.captions) assert.ok(cell.y + cell.h <= t.y + t.h * 0.89, `${tag} ${sheet.name}: label di bawah panel ${i + 1} dilewati`);
      });
      // Panel dipotong dari gambar ukuran asli, bukan dari gambar analisis kecil.
      assert.ok(result.panels[0].w > sheet.W / 3 * 0.85, `${tag} ${sheet.name}: resolusi panel mengikuti Sheet (${result.panels[0].w}px)`);
    }
    const plain = await page.evaluate(async draw => {
      const { dataUrl } = (0, eval)(`(${draw})`)({ W: 600, H: 800, plain: true });
      const cut = await cutSheetPanels(dataUrl);
      return { fallback: cut.fallback, count: cut.panels.length };
    }, DRAW_SHEET.toString());
    assert.deepEqual(plain, { fallback: true, count: 9 }, `${tag}: gambar tanpa grid dibagi rata 3 x 3 dan ditandai`);

    // ===== (b) sebelum Sheet: satu baris, bukan 9 petak kosong; tiga langkah berjejer di desktop =====
    assert.equal(await page.locator('[data-angle-wait]').count(), 1, `${tag}: sebelum Sheet hanya satu baris penanda`);
    assert.equal(await page.locator('.angle-tile').count(), 0, `${tag}: sebelum Sheet tidak ada petak kosong`);
    assert.equal(await page.locator('#identity-extra, [data-sheet-panels-fill]').count(), 0, `${tag}: lipatan Cara lanjutan dan tombol Isi dari panel sudah tidak ada`);
    const steps = await page.locator('.identity-layout > .identity-step').evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) }; }));
    assert.equal(steps.length, 3, `${tag}: tiga kartu langkah`);
    if (viewport.width >= 900) {
      assert.ok(steps.every(s => s.top === steps[0].top), `${tag}: tiga langkah sejajar (${JSON.stringify(steps)})`);
      assert.ok(steps.every(s => s.h === steps[0].h), `${tag}: tiga langkah sama tinggi`);
    } else {
      assert.ok(steps[1].top > steps[0].top && steps[2].top > steps[1].top, `${tag}: di HP langkah bertumpuk`);
    }
    await page.locator('[data-angle-manual]').click();
    await page.waitForSelector('.angle-tile >> nth=8');
    assert.equal(await page.locator('.angle-tile[data-angle-src="empty"]').count(), 9, `${tag}: Isi sendiri per sudut membuka 9 petak kosong`);

    // ===== (c) Sheet diunggah: 9 petak terisi panel, urutan sama dengan Sheet =====
    const sheetUrl = await page.evaluate(draw => (0, eval)(`(${draw})`)({ W: 1200, H: 1600, strip: true, lines: true }).dataUrl, DRAW_SHEET.toString());
    const sheetPng = Buffer.from(sheetUrl.split(',')[1], 'base64');
    await page.locator('#identity-photo-0').setInputFiles({ name: 'depan.png', mimeType: 'image/png', buffer: Buffer.from(TINY, 'base64') });
    await page.waitForFunction(() => getActiveProject().character.setImages?.some(img => img.id === 'set-front'));
    const frontBefore = await page.evaluate(() => getActiveProject().character.setImages.find(img => img.id === 'set-front').dataUrl);
    await page.locator('#sheet-upload-character').setInputFiles({ name: 'character-sheet.png', mimeType: 'image/png', buffer: sheetPng });
    await page.waitForFunction(() => document.querySelectorAll('.angle-tile[data-angle-src="sheet"]').length === 9);
    const labels = await page.locator('.angle-tile .angle-label').allTextContents();
    assert.deepEqual(labels, ['01. Wajah depan', '02. Wajah tiga perempat', '03. Wajah samping', '04. Setengah badan depan', '05. Setengah badan tiga perempat',
      '06. Setengah badan samping', '07. Badan penuh depan', '08. Badan penuh tiga perempat', '09. Badan penuh belakang'], `${tag}: petak sama persis dengan panel Sheet`);
    assert.equal(await page.locator('#angle-count').innerText(), '9 dari 9', `${tag}: hitungan 9 dari 9`);
    const note = await page.locator('[data-sheet-panel-note]').innerText();
    assert.ok(note.includes('potongan Character Sheet') && note.includes('foto wajah depan') && note.includes('panel/'), `${tag}: catatan jujur soal panel`);
    assert.equal(await page.locator('[data-sheet-panels-fallback]').count(), 0, `${tag}: Sheet rapi tanpa peringatan bagi rata`);
    assert.ok(await page.locator('[data-sheet-merge="character"]').isHidden(), `${tag}: Sheet susunan tidak tampil bila ada Sheet unggahan`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 2 dengan 9 sudut tanpa scroll horizontal`);
    const cols = await page.locator('.angle-tile').evaluateAll(els => new Set(els.slice(0, 3).map(el => Math.round(el.getBoundingClientRect().top))).size);
    assert.equal(cols, 1, `${tag}: kisi 3 kolom (3 petak pertama sebaris)`);
    for (const box of await page.locator('.angle-ubah').evaluateAll(els => els.map(el => el.getBoundingClientRect().height))) assert.ok(box >= 44, `${tag}: tombol Ubah minimal 44px`);
    await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/sudut-${viewport.width}.png` : undefined, fullPage: false, clip: undefined }).catch(() => {});

    // ===== (d) Ubah: ganti dengan foto sendiri, lalu kembalikan ke panel. Foto depan tetap =====
    await page.locator('[data-angle-ubah="set-face-side"]').click();
    await page.waitForSelector('[data-angle-actions="set-face-side"]');
    assert.equal(await page.locator('[data-angle-ubah="set-face-side"]').getAttribute('aria-expanded'), 'true', `${tag}: tombol Ubah aktif`);
    assert.equal(await page.locator('[data-angle-actions] [data-identity-generate]').count(), 0, `${tag}: tanpa API Key tidak ada tombol Buat dengan Gemini`);
    assert.equal(await page.locator('[data-angle-restore]').count(), 0, `${tag}: Kembalikan hanya muncul setelah diganti`);
    await page.locator('#angle-file').setInputFiles({ name: 'samping.png', mimeType: 'image/png', buffer: Buffer.from(TINY, 'base64') });
    await page.waitForSelector('.angle-tile[data-angle-tile="set-face-side"][data-angle-src="own"]');
    assert.equal(await page.locator('[data-angle-tile="set-face-side"] .angle-src').innerText(), 'Foto sendiri', `${tag}: label sumber foto sendiri`);
    await page.locator('[data-angle-ubah="set-face-side"]').click();
    await page.locator('[data-angle-restore]').click();
    await page.waitForSelector('.angle-tile[data-angle-tile="set-face-side"][data-angle-src="sheet"]');
    assert.equal(await page.evaluate(() => getActiveProject().character.setImages.find(img => img.id === 'set-front').dataUrl), frontBefore, `${tag}: foto depan tidak diubah`);
    await page.locator('[data-angle-ubah="set-back"]').click();
    await page.locator('#angle-file').setInputFiles({ name: 'belakang.png', mimeType: 'image/png', buffer: Buffer.from(TINY, 'base64') });
    await page.waitForSelector('.angle-tile[data-angle-tile="set-back"][data-angle-src="own"]');

    // ===== (e) ZIP: satu file per sudut di panel/, tanpa duplikat di foto-sumber =====
    await page.evaluate(() => goToStep(7));
    await page.waitForSelector('[data-zip-contents]');
    assert.ok((await page.locator('[data-zip-contents]').innerText()).includes('9 sudut karakter, satu file per sudut'), `${tag}: daftar isi ZIP menyebut 9 sudut`);
    const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadFlowImagesZip())]);
    const entries = zipEntries(readFileSync(await download.path()));
    const names = entries.map(e => e.name);
    assert.ok(names.includes('CHAR_01-character-sheet.png'), `${tag}: ZIP memuat Character Sheet utuh`);
    assert.equal(pngSize(entries.find(e => e.name === 'CHAR_01-character-sheet.png').data).w, 1200, `${tag}: Sheet di ZIP tetap ukuran asli`);
    const panelNames = names.filter(n => n.startsWith('panel/'));
    assert.deepEqual(panelNames, ['panel/01-wajah-depan.png', 'panel/02-wajah-tiga-perempat.png', 'panel/03-wajah-samping.png', 'panel/04-setengah-badan-depan.png',
      'panel/05-setengah-badan-tiga-perempat.png', 'panel/06-setengah-badan-samping.png', 'panel/07-badan-penuh-depan.png', 'panel/08-badan-penuh-tiga-perempat.png',
      'panel/09-badan-penuh-belakang.png'], `${tag}: folder panel/ berisi 9 file berurutan`);
    assert.equal(pngSize(entries.find(e => e.name === 'panel/09-badan-penuh-belakang.png').data).w, 1, `${tag}: sudut 09 memakai foto sendiri, bukan panel`);
    const p03 = pngSize(entries.find(e => e.name === 'panel/03-wajah-samping.png').data);
    assert.ok(p03.w > 340 && p03.w <= 400, `${tag}: sudut 03 kembali ke panel Sheet (${p03.w}px)`);
    // Foto depan (set-wajah-depan) memang tetap di foto-sumber; sudut 02 sampai 09 tidak.
    assert.ok(!names.some(n => n.startsWith('foto-sumber/') && /set-(badan-penuh|wajah-tiga|wajah-samping|setengah)/.test(n)), `${tag}: sudut tidak diulang di foto-sumber (${names.filter(n => n.startsWith('foto-sumber/')).join(', ')})`);
    assert.ok(names.some(n => /^kartu-karakter-.*\.txt$/.test(n)), `${tag}: Kartu Karakter tetap ikut ZIP`);
    const listed = await page.locator('[data-zip-contents] code').allTextContents();
    const topLevel = [...new Set(names.map(n => n.includes('/') ? n.slice(0, n.indexOf('/') + 1) : n))].sort();
    assert.deepEqual([...listed].sort(), topLevel, `${tag}: daftar Isi ZIP sama persis dengan isi ZIP`);

    // ===== (f) proyek lama: samping kiri pindah ke 03, close-up masuk Foto dari versi lama =====
    await page.evaluate(async tiny => {
      const proj = getActiveProject();
      proj.sheetUploads = [];
      await replaceOwnerImages(imageOwner('sheet-upload', proj.id), []);
      const old = [
        { id: 'set-front', label: 'Potret wajah depan', dataUrl: `data:image/png;base64,${tiny}` },
        { id: 'set-left', label: 'Samping kiri', dataUrl: `data:image/png;base64,${tiny}` },
        { id: 'set-expression', label: 'Close-up wajah', dataUrl: `data:image/png;base64,${tiny}` },
        { id: 'set-half-front', label: 'Setengah badan depan', dataUrl: `data:image/png;base64,${tiny}`, source: 'sheet-panel' }
      ];
      await replaceOwnerImages(castSetOwner(proj.id, 'a'), old);
      proj.character.setImages = old;
      saveToStorage();
    }, TINY);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length >= 1 && getActiveProject().character.setImages?.length);
    await page.evaluate(() => { dismissSampleNotice?.(); goToStep(2); });
    const migrated = await page.evaluate(() => getActiveProject().character.setImages.map(img => img.id).sort());
    assert.deepEqual(migrated, ['set-expression', 'set-face-side', 'set-front', 'set-half-front'], `${tag}: samping kiri pindah ke wajah samping`);
    await page.waitForSelector('.angle-tile >> nth=8');
    assert.equal(await page.locator('[data-angle-tile="set-face-side"]').getAttribute('data-angle-src'), 'own', `${tag}: sudut 03 berisi foto lama`);
    assert.equal(await page.locator('[data-angle-tile="set-half-front"]').getAttribute('data-angle-src'), 'sheet', `${tag}: salinan panel lama tetap berlabel Dari Sheet`);
    assert.equal(await page.locator('[data-legacy-photo]').count(), 1, `${tag}: close-up ada di Foto dari versi lama`);
    assert.ok(await page.locator('[data-sheet-merge="character"]').isVisible(), `${tag}: tanpa Sheet unggahan, Sheet susunan tampil`);
    // Muat ulang sekali lagi: foto pindahan tidak hilang.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length >= 1 && getActiveProject().character.setImages?.length);
    assert.equal(await page.evaluate(() => Boolean(getActiveProject().character.setImages.find(img => img.id === 'set-face-side')?.dataUrl)), true, `${tag}: foto pindahan tetap ada setelah muat ulang`);
    await page.evaluate(() => { dismissSampleNotice?.(); });
    for (const n of [1, 2, 3, 4, 5, 6, 7]) await page.evaluate(step => goToStep(step), n);

    assert.deepEqual(outside, [], `${tag}: tanpa permintaan keluar`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('Uji 1.37.0 sudut lolos: Sheet dipotong jadi 9 panel, kisi 9 sudut sama dengan Sheet, Ubah mengganti dan mengembalikan per sudut, ZIP satu file per sudut tanpa duplikat, data lama dipindah tanpa hilang.');
} finally {
  await browser.close();
}
