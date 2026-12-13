// Uji 1.35.1 (13 Des 2026): Character Sheet unggahan dipotong jadi 9 panel di browser.
// (a) deteksi grid: Sheet dengan strip tulisan + garis pemisah, Sheet celah putih + label di bawah panel,
//     dan gambar tanpa grid (dibagi rata 3 x 3 dengan peringatan jujur);
// (b) panel tampil di Langkah 2 dengan catatan jujur (potongan Sheet, resolusi ikut Sheet, foto wajah depan
//     tetap acuan utama), tanpa scroll horizontal di HP;
// (c) Isi foto tiap sudut dari panel: petak kosong langsung terisi, petak berisi foto pengguna minta
//     konfirmasi (Isi yang kosong saja / Ya, timpa); foto depan tidak pernah diubah; sumber panel tersimpan;
// (d) ZIP bahan: 1 Character Sheet utuh + folder panel/ berisi 9 PNG + Kartu Karakter; tanpa prompt 24 pose.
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

    // ===== (b) panel tampil di Langkah 2 =====
    const sheetUrl = await page.evaluate(draw => (0, eval)(`(${draw})`)({ W: 1200, H: 1600, strip: true, lines: true }).dataUrl, DRAW_SHEET.toString());
    const sheetPng = Buffer.from(sheetUrl.split(',')[1], 'base64');
    await page.locator('#identity-photo-0').setInputFiles({ name: 'depan.png', mimeType: 'image/png', buffer: Buffer.from(TINY, 'base64') });
    await page.waitForFunction(() => getActiveProject().character.setImages?.some(img => img.id === 'set-front'));
    const frontBefore = await page.evaluate(() => getActiveProject().character.setImages.find(img => img.id === 'set-front').dataUrl);
    await page.locator('#sheet-upload-character').setInputFiles({ name: 'character-sheet.png', mimeType: 'image/png', buffer: sheetPng });
    await page.waitForSelector('[data-sheet-panels="character"] .sheet-panel-grid li >> nth=8');
    assert.equal(await page.locator('[data-sheet-panels="character"] .sheet-panel-grid li').count(), 9, `${tag}: 9 panel tampil`);
    const note = await page.locator('[data-sheet-panel-note]').innerText();
    assert.ok(note.includes('potongan Character Sheet') && note.includes('resolusinya mengikuti Sheet sumber') && note.includes('foto wajah depan'), `${tag}: catatan jujur soal panel`);
    assert.equal(await page.locator('[data-sheet-panels-fallback]').count(), 0, `${tag}: Sheet rapi tanpa peringatan bagi rata`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 2 dengan panel tanpa scroll horizontal`);
    const fillBox = await page.locator('[data-sheet-panels-fill]').boundingBox();
    assert.ok(fillBox.height >= 44, `${tag}: tombol isi panel minimal 44px`);

    // ===== (c) isi petak dari panel, dengan konfirmasi bila petak berisi foto pengguna =====
    await page.locator('#identity-photo-4').setInputFiles({ name: 'belakang.png', mimeType: 'image/png', buffer: Buffer.from(TINY, 'base64') });
    await page.waitForFunction(() => getActiveProject().character.setImages?.some(img => img.id === 'set-back'));
    const userBack = await page.evaluate(() => getActiveProject().character.setImages.find(img => img.id === 'set-back').dataUrl);
    await page.locator('[data-sheet-panels-fill]').click();
    await page.waitForSelector('[data-sheet-panels-confirm]:not([hidden])');
    assert.ok((await page.locator('[data-sheet-panels-confirm]').innerText()).includes('Belakang (full body)'), `${tag}: konfirmasi menyebut petak yang berisi foto`);
    assert.equal(await page.evaluate(() => getActiveProject().character.setImages.length), 2, `${tag}: belum ada yang ditimpa sebelum dijawab`);
    await page.locator('[data-sheet-panels-empty-only]').click();
    await page.waitForFunction(() => getActiveProject().character.setImages.length === 4);
    let set = await page.evaluate(() => getActiveProject().character.setImages.map(({ id, source, dataUrl }) => ({ id, source: source || '', len: dataUrl.length, dataUrl: id === 'set-back' || id === 'set-front' ? dataUrl : '' })));
    const byId = id => set.find(img => img.id === id);
    assert.equal(byId('set-half-front').source, 'sheet-panel', `${tag}: setengah badan depan dari panel 04`);
    assert.equal(byId('set-full-front').source, 'sheet-panel', `${tag}: badan penuh depan dari panel 07`);
    assert.equal(byId('set-back').dataUrl, userBack, `${tag}: Isi yang kosong saja tidak menimpa foto pengguna`);
    assert.equal(byId('set-front').dataUrl, frontBefore, `${tag}: foto depan tidak diubah`);
    await page.locator('[data-sheet-panels-fill]').click();
    await page.waitForSelector('[data-sheet-panels-confirm]:not([hidden])');
    await page.locator('[data-sheet-panels-overwrite]').click();
    await page.waitForFunction(() => getActiveProject().character.setImages.find(img => img.id === 'set-back')?.source === 'sheet-panel');
    set = await page.evaluate(() => getActiveProject().character.setImages.map(({ id, source, dataUrl }) => ({ id, source: source || '', dataUrl: id === 'set-front' ? dataUrl : '' })));
    assert.equal(set.find(img => img.id === 'set-front').dataUrl, frontBefore, `${tag}: Ya, timpa tetap tidak mengubah foto depan`);
    // Sekarang semua petak target berasal dari panel, jadi isi ulang tidak bertanya lagi.
    await page.locator('[data-sheet-panels-fill]').click();
    await page.waitForTimeout(300);
    assert.ok(await page.locator('[data-sheet-panels-confirm]').isHidden(), `${tag}: petak dari panel boleh diisi ulang tanpa konfirmasi`);

    // ===== (d) ZIP bahan =====
    await page.evaluate(() => goToStep(7));
    await page.waitForSelector('[data-zip-contents]');
    assert.ok((await page.locator('[data-zip-contents]').innerText()).includes('panel/'), `${tag}: daftar isi ZIP menyebut folder panel/`);
    const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadFlowImagesZip())]);
    const entries = zipEntries(readFileSync(await download.path()));
    const names = entries.map(e => e.name);
    assert.ok(names.includes('CHAR_01-character-sheet.png'), `${tag}: ZIP memuat Character Sheet utuh`);
    assert.equal(pngSize(entries.find(e => e.name === 'CHAR_01-character-sheet.png').data).w, 1200, `${tag}: Sheet di ZIP tetap ukuran asli`);
    const panelNames = names.filter(n => n.startsWith('panel/'));
    assert.deepEqual(panelNames, ['panel/01-wajah-depan.png', 'panel/02-wajah-tiga-perempat.png', 'panel/03-wajah-samping.png', 'panel/04-setengah-badan-depan.png',
      'panel/05-setengah-badan-tiga-perempat.png', 'panel/06-setengah-badan-samping.png', 'panel/07-badan-penuh-depan.png', 'panel/08-badan-penuh-tiga-perempat.png',
      'panel/09-badan-penuh-belakang.png'], `${tag}: folder panel/ berisi 9 PNG berurutan`);
    entries.filter(e => e.name.startsWith('panel/')).forEach(e => {
      assert.equal(e.data.slice(1, 4).toString(), 'PNG', `${tag}: ${e.name} berkas PNG`);
      const size = pngSize(e.data);
      assert.ok(size.w > 340 && size.w <= 400 && size.h > 400 && size.h <= 480, `${tag}: ${e.name} berukuran panel Sheet (${size.w} x ${size.h})`);
    });
    assert.ok(names.some(n => /^kartu-karakter-.*\.txt$/.test(n)), `${tag}: Kartu Karakter tetap ikut ZIP`);
    assert.ok(!names.includes('prompt-paket-24-pose.txt'), `${tag}: tanpa prompt Paket 24 pose`);
    // Daftar Isi ZIP sama dengan isi ZIP: Kartu Karakter tercantum dan benar-benar ada, dan setiap
    // berkas atau folder di ZIP tercantum di daftar (dan sebaliknya).
    const listed = await page.locator('[data-zip-contents] code').allTextContents();
    const cards = names.filter(n => /^kartu-karakter-.*\.txt$/.test(n));
    assert.equal(cards.length, 1, `${tag}: satu Kartu Karakter di ZIP`);
    assert.ok(listed.includes(cards[0]), `${tag}: Kartu Karakter ${cards[0]} tercantum di daftar Isi ZIP`);
    assert.ok((await page.locator('[data-zip-contents] [data-zip-card]').innerText()).includes('Kartu Karakter'), `${tag}: baris Kartu Karakter berlabel jelas`);
    const topLevel = [...new Set(names.map(n => n.includes('/') ? n.slice(0, n.indexOf('/') + 1) : n))].sort();
    assert.deepEqual([...listed].sort(), topLevel, `${tag}: daftar Isi ZIP sama persis dengan isi ZIP`);
    assert.ok((await page.locator('[data-zip-contents] p').first().innerText()).includes(`(${topLevel.length} item)`), `${tag}: jumlah item di daftar sesuai isi ZIP`);

    // ===== sumber panel tersimpan setelah muat ulang =====
    await page.evaluate(() => saveToStorage());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length >= 1 && getActiveProject().character.setImages?.length);
    await page.evaluate(() => { dismissSampleNotice?.(); goToStep(2); });
    assert.equal(await page.evaluate(() => getActiveProject().character.setImages.find(img => img.id === 'set-back').source), 'sheet-panel', `${tag}: sumber panel tersimpan`);
    await page.waitForSelector('[data-sheet-panels="character"] .sheet-panel-grid li >> nth=8');
    for (const n of [1, 3, 4, 5, 6, 7]) await page.evaluate(step => goToStep(step), n);

    assert.deepEqual(outside, [], `${tag}: tanpa permintaan keluar`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('Uji 1.35.1 panel lolos: Character Sheet dipotong jadi 9 panel (strip dan label dilewati, bagi rata bila grid tidak terbaca), panel mengisi foto tiap sudut dengan konfirmasi, ZIP berisi Sheet utuh + panel/ + Kartu Karakter.');
} finally {
  await browser.close();
}
