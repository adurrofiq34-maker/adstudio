// Uji P13c bagian 1 (P8-4 di roadmap): Voice Sheet dan audio.
// Voice Sheet di Langkah 5 mendeteksi kata sulit di dialog dan memberi saran ejaan; ejaan
// yang diisi ikut ke prompt Flow di adegan yang mengucapkannya (perluasan P3(f) nama produk).
// Langkah 7: ringkasan suara, checklist 5 layer audio per proyek, setting ElevenLabs, etika.
// Tanpa API Key dan tanpa Flow. Butuh: npm run build.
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
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const flowPrompts = () => page.evaluate(() => getActiveProject().storyboard.map(scene => buildFlowPrompt(getActiveProject(), scene)));

  // ===== Voice Sheet kosong: prompt sama seperti sebelum P13c =====
  const before = await flowPrompts();
  assert.ok(before[1].includes('Pronunciation guide: Scripta, pronounced SKRIP-ta.'), 'cara baca nama produk tetap seperti dulu');
  assert.ok(!before.some(p => p.includes('Blueprint, pronounced')), 'tanpa ejaan Voice Sheet sebelum diisi');

  // ===== Langkah 5: kata sulit dari data contoh Scripta =====
  await page.evaluate(() => goToStep(5));
  await page.locator('#voice-sheet-card').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#voice-sheet-card').isVisible(), true, 'kartu Voice Sheet tampil di Langkah 5');
  // P13r: kata sulit selain nama produk ada di lipatan tertutup.
  assert.equal(await page.evaluate(() => document.getElementById('voice-more').open), false, 'lipatan kata sulit tertutup');
  await page.locator('#voice-more > summary').click();
  const rows = await page.locator('[data-voice-row]').evaluateAll(els => els.map(el => el.dataset.voiceRow));
  assert.equal(rows[0], 'produk', 'baris pertama nama produk');
  assert.ok(rows.includes('blueprint') && rows.includes('link') && rows.includes('carousel'), `kata sulit terdeteksi: ${rows.join(', ')}`);
  assert.ok(!rows.includes('scripta'), 'nama produk tidak dobel sebagai kata sulit');
  assert.equal(await page.locator('#voice-product-sound').inputValue(), 'SKRIP-ta', 'baris produk memakai field Langkah 1');
  assert.ok((await page.locator('[data-voice-suggest="blueprint"]').textContent()).includes('BLU-print'), 'saran ejaan Blueprint muncul');

  // Pakai saran: ejaan masuk ke prompt Flow di adegan yang mengucapkannya saja.
  await page.locator('[data-voice-suggest="blueprint"]').click();
  assert.equal(await page.locator('[data-voice-input="blueprint"]').inputValue(), 'BLU-print', 'saran terisi ke kolom');
  let prompts = await flowPrompts();
  assert.ok(prompts[1].includes('Pronunciation guide: Scripta, pronounced SKRIP-ta; Blueprint, pronounced BLU-print.'), 'ejaan Blueprint ikut di prompt adegan 2');
  assert.ok(!prompts[0].includes('Blueprint, pronounced') && !prompts[3].includes('Blueprint, pronounced'), 'adegan lain tidak membawa ejaan Blueprint');

  // Ketik ejaan sendiri untuk kata tanpa saran.
  await page.locator('[data-voice-input="carousel"]').fill('KE-ro-sel');
  // Baris produk menulis ke field Langkah 1 yang sama.
  await page.locator('#voice-product-sound').fill('SKRIP-tah');
  assert.equal(await page.evaluate(() => getActiveProject().product.pronunciation), 'SKRIP-tah', 'baris produk mengubah Cara baca Langkah 1');
  await page.locator('#voice-product-sound').fill('SKRIP-ta');

  // Singkatan dan angka campur huruf terdeteksi, singkatan dieja per huruf.
  await page.evaluate(() => {
    const proj = getActiveProject();
    proj.script = `${proj.script}\n\nSudah terdaftar BPOM dan bisa COD, hasilnya 5x lebih cepat.`;
    saveToStorage();
    updateScriptUI();
  });
  const bpom = await page.locator('[data-voice-suggest="bpom"]').textContent();
  assert.ok(bpom.includes('be-pe-o-em'), `BPOM dieja per huruf: ${bpom}`);
  assert.ok(await page.locator('[data-voice-row="5x"]').count() === 1, 'angka campur huruf terdeteksi');
  assert.ok(await page.locator('[data-voice-suggest="cod"]').count() === 1, 'COD diberi saran');

  // Tambah kata manual, lalu hapus.
  await page.evaluate(() => { document.getElementById('voice-more').open = true; });
  await page.locator('#voice-add-word').fill('Hyaluronic');
  await page.locator('#voice-add-word').press('Enter');
  await page.locator('[data-voice-input="hyaluronic"]').fill('hai-a-lu-RO-nik');
  assert.ok(await page.evaluate(() => voiceSheetOf(getActiveProject()).some(e => e.word === 'Hyaluronic' && e.sound === 'hai-a-lu-RO-nik')), 'kata manual tersimpan');
  await page.locator('[data-voice-row="hyaluronic"] button', { hasText: 'Hapus' }).click();
  assert.equal(await page.locator('[data-voice-row="hyaluronic"]').count(), 0, 'kata manual bisa dihapus');
  assert.equal(await noHorizontalScroll(), true, 'Langkah 5 tanpa scroll horizontal di 375px');

  // Kembalikan naskah contoh supaya storyboard tetap cocok.
  await page.evaluate(() => {
    const proj = getActiveProject();
    proj.script = proj.script.replace(/\n\nSudah terdaftar BPOM[^\n]*$/, '');
    saveToStorage();
  });

  // ===== Langkah 7: audio =====
  await page.evaluate(() => { goToStep(7); document.getElementById('after-render-adv').open = true; document.querySelectorAll('#step-7 details.r7-fold').forEach(d => { d.open = true; }); });
  await page.locator('#audio-panel').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#audio-panel').isVisible(), true, 'bagian Audio dan suara tampil');
  // Handoff Flow, caption, dan panduan A/B tetap ada, Audio di antara scene dan caption.
  const order = await page.evaluate(() => ['flow-setup-title', 'flow-scenes', 'audio-panel', 'caption-panel', 'ab-guide']
    .map(id => document.getElementById(id)).map((el, i, all) => i === 0 || (all[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) > 0));
  assert.deepEqual(order, [true, true, true, true, true], 'urutan Flow, scene, audio, caption, A/B');
  const summary = await page.locator('#audio-voice-summary').textContent();
  assert.ok(summary.includes('Blueprint = BLU-print') && summary.includes('Scripta = SKRIP-ta'), 'ringkasan Voice Sheet di Langkah 7');

  const layers = await page.locator('#audio-layers .audio-layer-text strong').allTextContents();
  assert.deepEqual(layers, ['1. Dialog', '2. Ambience', '3. Musik', '4. SFX dan foley', '5. Room tone'], '5 layer audio');
  assert.equal(await page.locator('#audio-layer-progress').textContent(), '0 dari 5 selesai');
  await page.locator('label[for="audio-layer-dialog"]').click();
  await page.locator('label[for="audio-layer-roomtone"]').click();
  assert.equal(await page.locator('#audio-layer-progress').textContent(), '2 dari 5 selesai', 'centang layer audio');
  assert.deepEqual(await page.evaluate(() => getActiveProject().finishing.audio),
    { dialog: true, ambience: false, musik: false, sfx: false, roomtone: true }, 'centang tersimpan per proyek');

  // Setting ElevenLabs mengikuti Karakter suara, etika tampil.
  await page.locator('#audio-panel details summary').click();
  const eleven = await page.locator('[data-eleven="a"]').textContent();
  assert.ok(/Stability\s*\d+-\d+%/.test(eleven) && /Similarity\s*\d+-\d+%/.test(eleven) && /Style\s*\d+-\d+%/.test(eleven), 'tiga slider ElevenLabs');
  const ethics = await page.locator('#audio-ethics').textContent();
  assert.ok(ethics.includes('suaramu sendiri') && ethics.includes('izin'), 'peringatan etika clone suara');
  assert.equal(await noHorizontalScroll(), true, 'Langkah 7 tanpa scroll horizontal di 375px');

  // Tanpa em dash di teks baru.
  const newText = await page.evaluate(() => ['voice-sheet-card', 'audio-panel'].map(id => document.getElementById(id).textContent).join(' '));
  assert.ok(!newText.includes('\u2014'), 'tanpa em dash');

  // ===== Tersimpan setelah reload dan selamat lewat backup =====
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  assert.ok(await page.evaluate(() => voiceSheetOf(getActiveProject()).some(e => e.word.toLowerCase() === 'carousel' && e.sound === 'KE-ro-sel')), 'Voice Sheet tersimpan setelah reload');
  const restored = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    raw.voiceSheet.push({ word: 'x"y', sound: 'bad"\nquote' }, 'bukan objek');
    raw.finishing.audio.musik = 'ya';
    return readBackupProject(raw, 'uji');
  });
  assert.ok(restored.voiceSheet.some(e => e.word === 'Blueprint' && e.sound === 'BLU-print'), 'Voice Sheet ikut backup');
  assert.ok(restored.voiceSheet.every(e => !/["\n]/.test(e.word + e.sound)), 'tanda kutip dan baris baru dibersihkan');
  assert.deepEqual(restored.finishing.audio, { dialog: true, ambience: false, musik: false, sfx: false, roomtone: true }, 'checklist audio ikut backup, nilai aneh jadi false');
  const old = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    delete raw.voiceSheet; delete raw.finishing;
    const proj = readBackupProject(raw, 'lama');
    return { sheet: voiceSheetOf(proj), audio: ensureFinishingState(proj).audio };
  });
  assert.deepEqual(old.sheet, [], 'backup lama tanpa Voice Sheet tetap kosong');
  assert.deepEqual(Object.values(old.audio), [false, false, false, false, false], 'backup lama tanpa checklist audio');

  assert.deepEqual(errors, [], 'tanpa error JavaScript');
  console.log('test-p13c-voice: semua lulus');
} finally {
  await browser.close();
}
