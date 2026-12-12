// Uji P12a-1 (tinjauan reel 3 Des 2026): product sheet multi-sisi. Foto produk per sisi
// (depan, belakang, tutup, tulisan label) mengunci label dan tutup di setiap prompt adegan,
// ikut ke bahan Langkah 7, dan satu foto saja memunculkan peringatan.
// Gemini dipalsukan, tanpa API sungguhan dan tanpa Flow. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const SHEET = 'white squeeze tube about 100 ml, soft matte plastic; front label reads "GLOWY Daily Cleanser"; back label reads "Gentle foam for oily skin, 100 ml"; white flip-top cap, glossy plastic; colors: white and mint green';
const LOCK = `product appearance locked to the uploaded product reference photos (front, back, cap): ${SHEET}; keep the same label text, cap, and colors in every clip`;
const WARNING = 'Label produk bisa berubah antar adegan. Tambah foto belakang atau tutup.';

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
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    canvas.getContext('2d').fillRect(0, 0, 8, 8);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const upload = (slot, name) => page.locator(`#product-photo-${slot}`).setInputFiles({ name, mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });

  // ===== Langkah 1: empat slot per sisi untuk barang fisik =====
  await page.evaluate(() => { goToStep(1); });
  await page.locator('label:has(input[name="prod-kind"][value="fisik"])').click();
  assert.equal(await page.evaluate(() => productKindOf(getActiveProject().product)), 'fisik', 'jenis produk Barang dipegang');
  const labels = await page.locator('#product-photos-grid .product-slot-label').allTextContents();
  assert.deepEqual(labels, ['Depan', 'Belakang', 'Tutup', 'Tulisan label'], 'slot foto bernama sisi produk');
  assert.ok((await page.locator('#product-photos-help').textContent()).includes('minimal depan dan belakang'), 'bantuan foto menyebut sisi minimal');
  assert.equal(await page.locator('#product-photo-warn').isVisible(), false, 'tanpa foto, belum ada peringatan');

  // Satu foto: peringatan muncul di Langkah 1.
  await upload(0, 'depan.png');
  await page.waitForFunction(() => getActiveProject().productImages?.length === 1);
  assert.equal(await page.locator('#product-photo-warn').isVisible(), true, 'satu foto memunculkan peringatan');
  assert.equal(await page.locator('#product-photo-warn').textContent(), WARNING, 'isi peringatan satu foto');
  assert.ok(await noHorizontalScroll(), 'Langkah 1 tanpa scroll horizontal di 375px');

  // Satu foto: peringatan juga ada di Langkah 7 dan Prompt Formula.
  await page.evaluate(() => goToStep(7));
  assert.ok((await page.locator('#flow-character-thumbs [data-product-warn]').textContent()).includes(WARNING), 'peringatan satu foto di Langkah 7');
  await page.evaluate(() => goToStep(1));

  // Tiga foto: depan, belakang, tutup. Peringatan hilang.
  await upload(1, 'belakang.png');
  await upload(2, 'tutup.png');
  await page.waitForFunction(() => getActiveProject().productImages?.length === 3);
  assert.equal(await page.locator('#product-photo-warn').isVisible(), false, 'tiga foto tanpa peringatan');
  assert.equal(await page.locator('#product-photos-grid img').count(), 3, 'tiga foto tampil');

  // ===== Isi dari foto produk: tiap foto diberi nama sisinya =====
  let payload = null;
  await page.route('https://generativelanguage.googleapis.com/**', route => {
    payload = JSON.parse(route.request().postData());
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: SHEET }] } }] }) });
  });
  await page.evaluate(() => { apiSettings.gemini = 'kunci-uji-lokal'; });
  await page.locator('#btn-describe-product').click();
  // 14a-8 (1.33.0): proyek contoh sudah punya deskripsi, jadi tombol bertanya dulu sebelum mengganti.
  if (await page.locator('#describe-product-confirm').isVisible()) await page.locator('#btn-describe-product-yes').click();
  await page.waitForFunction(sheet => getActiveProject().product.sheet === sheet, SHEET);
  await page.unroute('https://generativelanguage.googleapis.com/**');
  await page.evaluate(() => { apiSettings.gemini = ''; });
  const parts = payload.contents[0].parts;
  assert.equal(parts.filter(part => part.inlineData).length, 3, 'ketiga foto terkirim ke Gemini');
  const texts = parts.filter(part => part.text).map(part => part.text);
  assert.ok(texts[0].includes('front label text') && texts[0].includes('back label text') && texts[0].includes('cap or lid'), 'Gemini diminta label depan, belakang, dan tutup');
  assert.deepEqual(texts.slice(1), ['Photo of the product front:', 'Photo of the product back:', 'Photo of the product cap:'], 'tiap foto diberi nama sisinya');
  assert.equal(await page.locator('#prod-sheet').inputValue(), SHEET, 'Product Sheet terisi dari foto');

  // ===== Prompt tiap adegan memuat kunci produk dari foto =====
  const out = await page.evaluate(() => {
    const proj = getActiveProject();
    fallbackStoryboardFor(proj);
    let copied = '';
    const original = copyTextValue;
    copyTextValue = text => { copied = text; };
    copyAllPrompts();
    copyTextValue = original;
    return {
      prompts: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(scene => buildFlowPrompt(proj, scene)),
      still: buildSceneImagePrompt(proj, 0),
      copied,
      files: flowDownloadFiles(proj).map(file => file.name),
      note: realismNoteText(proj, 0)
    };
  });
  out.prompts.forEach((p, i) => {
    assert.ok(p.includes(LOCK), `adegan ${i + 1}: kunci produk dari foto`);
    assert.ok(p.includes('"GLOWY Daily Cleanser"') && p.includes('white flip-top cap'), `adegan ${i + 1}: label dan tutup dari foto`);
    assert.ok(p.endsWith('no on-screen text, no subtitles, no watermark'), `adegan ${i + 1}: penjaga teks layar tetap di ujung`);
  });
  out.flow.forEach((p, i) => {
    assert.ok(p.includes(LOCK), `Flow adegan ${i + 1}: kunci produk`);
    assert.ok(p.includes('product reference photo'), `Flow adegan ${i + 1}: menyebut foto produk`);
    assert.ok(!p.includes('Product details:'), `Flow adegan ${i + 1}: Product Sheet tidak ditulis dua kali`);
    assert.equal(p.split(SHEET).length - 1, 1, `Flow adegan ${i + 1}: Product Sheet muncul sekali`);
  });
  assert.ok(out.still.includes(LOCK) && !out.still.includes('Product details:'), 'gambar scene memakai kunci produk tanpa dobel');
  assert.ok(out.note.includes('product appearance locked'), 'catatan kunci realisme menyebut kunci produk');

  // ===== Langkah 7: foto produk jadi daftar bahan per sisi =====
  // 13y-2: satu daftar Bahan berisi Sheet, diunggah sekali; tidak lagi daftar foto per adegan.
  assert.ok(out.copied.startsWith('=== BAHAN FLOW ===\nUnggah sekali di awal sebagai Bahan (tombol +): '), 'prompt gabungan dibuka dengan daftar bahan');
  assert.ok(out.copied.split('\n')[1].includes('Product Sheet'), 'daftar bahan menyebut Product Sheet');
  out.files.filter(name => name.startsWith('produk')).forEach(name => assert.match(name, /^produk-(depan|belakang|tutup)\.(png|jpg)$/, 'nama file produk memakai sisi'));
  assert.equal(out.files.filter(name => name.startsWith('produk')).length, 3, 'ZIP berisi tiga foto produk');
  await page.evaluate(() => goToStep(7));
  assert.ok((await page.locator('#flow-character-thumbs').textContent()).includes('Foto produk: depan, belakang, tutup'), 'Langkah 7 menyebut sisi foto produk');
  assert.equal(await page.locator('#flow-character-thumbs [data-product-warn]').count(), 0, 'tiga foto tanpa peringatan di Langkah 7');
  assert.ok((await page.locator('#flow-scenes .flow-scene').first().textContent()).includes('Sheet sudah jadi Bahan'), 'pengingat per scene merujuk ke Bahan bersama (13y-2)');
  assert.equal(await page.locator('#flow-scenes [data-scene-materials]').count(), 0, 'daftar Bahan per adegan sudah dihapus (13y-2)');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 tanpa scroll horizontal di 375px');
  const formula = await page.evaluate(() => {
    let text = '';
    const orig = URL.createObjectURL;
    URL.createObjectURL = blob => { blob.text().then(t => { text = t; }); return 'blob:x'; };
    downloadPromptFormulaTxt();
    URL.createObjectURL = orig;
    return new Promise(r => setTimeout(() => r(text), 300));
  });
  assert.ok(formula.includes('Foto produk: 3 foto (depan, belakang, tutup) (unggah sebagai bahan di Flow)'), 'Prompt Formula menyebut bahan per sisi');
  assert.ok(formula.includes(LOCK), 'Prompt Formula memuat kunci produk');

  // ===== Aplikasi di HP: nama slot umum, kalimat produk lama tetap =====
  const app = await page.evaluate(() => {
    setProductKind('aplikasi');
    const proj = getActiveProject();
    return {
      labels: [...document.querySelectorAll('#product-photos-grid .product-slot-label')].map(el => el.textContent),
      lock: productLockClause(proj),
      flow: buildFlowPrompt(proj, proj.storyboard[0]),
      warn: productPhotoWarning(proj)
    };
  });
  assert.deepEqual(app.labels, ['Foto utama', 'Sisi lain', 'Detail atau kemasan', 'Foto tambahan'], 'aplikasi memakai nama slot umum');
  // P13a: Product Sheet aplikasi ikut dikunci di setiap adegan, tapi tanpa kalimat label dan tutup.
  assert.equal(app.lock, `product appearance locked to this product sheet: ${SHEET}; keep it exactly the same in every clip`, 'aplikasi tanpa kunci label dan tutup');
  assert.ok(app.flow.includes('Show the product exactly as in the uploaded product reference photo'), 'aplikasi tetap menyebut foto produk');
  assert.equal(app.flow.split(SHEET).length - 1, 1, 'Product Sheet aplikasi tepat sekali di prompt Flow');
  assert.ok(!app.flow.includes('Product details:'), 'Product Sheet tidak ditulis dua kali');
  assert.equal(app.warn, '', 'aplikasi tanpa peringatan sisi');
  await page.evaluate(() => setProductKind('fisik'));

  // ===== Backup: slot keempat dan backup lama =====
  const backup = await page.evaluate(() => {
    const pixel = getActiveProject().productImages[0].dataUrl;
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    raw.productImages = [{ id: 'prod-1', label: 'Foto utama', dataUrl: pixel }, { id: 'prod-4', label: 'Tulisan label', dataUrl: pixel }];
    const restored = readBackupProject(raw, 'p12');
    return { ids: restored.productImages.map(img => img.id), labels: restored.productImages.map(img => img.label), lock: productLockClause(restored) };
  });
  assert.deepEqual(backup.ids, ['prod-1', 'prod-4'], 'backup memuat slot depan dan tulisan label');
  assert.deepEqual(backup.labels, ['Depan', 'Tulisan label'], 'label foto lama dibaca ulang sebagai sisi');
  assert.ok(backup.lock.includes('(front, label close-up)'), 'kunci produk dari backup memakai sisi yang ada');

  // Muat ulang: foto per sisi bertahan.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && getActiveProject().productImages?.length === 3);
  assert.ok(await page.evaluate(() => realisticScenePrompt(getActiveProject(), 2).includes('(front, back, cap)')), 'kunci produk bertahan setelah muat ulang');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P12 produk lolos: 4 slot per sisi, peringatan satu foto (Langkah 1, 6), Isi dari foto per sisi, kunci label dan tutup di semua adegan (salin, Flow, Formula, gambar scene), bahan Langkah 7 per sisi, aplikasi tetap, backup, 375px.');
} finally {
  await browser.close();
}
