// Uji P13a (P8-1 di roadmap, analisis Aksara 7 Des 2026): sistem tiga sheet.
// Character, Location, dan Product Sheet dikunci kata per kata ke setiap prompt adegan.
// Location Sheet jadi lokasi bawaan; adegan yang sengaja pindah tempat tetap memakai
// lokasinya sendiri. Product Sheet dikunci walau tanpa foto produk.
// Tanpa API Key dan tanpa Flow. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaGrup } from './grup-v4.mjs';

const SETTING = 'a bamboo hut in the middle of green rice fields';
const PROPS = 'a woven pandan mat and a clay teapot';
const PROPS_NEW = 'a woven pandan mat and a brass teapot';
const LIGHTING = 'warm golden hour light';
const MOOD = 'calm and homey';
const LOC = `${SETTING}, with ${PROPS}, ${LIGHTING}, ${MOOD} mood`;
const LOC_NEW = LOC.replace('clay teapot', 'brass teapot');
const WALK = 'walking casually along a quiet tree-lined sidewalk';
const SHEET = 'amber glass dropper bottle 30 ml; front label "Glow Serum" in gold letters; black rubber dropper cap';

const countOf = (text, part) => text.split(part).length - 1;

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
  const allPrompts = () => page.evaluate(() => {
    const proj = getActiveProject();
    return {
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s)),
      still: proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i))
    };
  });
  const formulaText = () => page.evaluate(() => {
    let text = '';
    const orig = URL.createObjectURL;
    URL.createObjectURL = blob => { blob.text().then(t => { text = t; }); return 'blob:x'; };
    downloadPromptFormulaTxt();
    URL.createObjectURL = orig;
    return new Promise(r => setTimeout(() => r(text), 300));
  });

  // ===== Langkah 2: Location Sheet dari empat kolom, termasuk Suasana =====
  await page.evaluate(() => goToStep(2));
  await page.locator('#char-bg').fill(SETTING);
  await bukaGrup(page, '#loc-adv');
  await page.locator('#loc-props').fill(PROPS);
  await page.locator('#loc-lighting').fill(LIGHTING);
  await page.locator('#loc-mood').fill(MOOD);
  assert.equal(await page.locator('#location-text').textContent(), LOC, 'Location Sheet memuat latar, properti, cahaya, dan suasana');
  assert.equal(await page.evaluate(() => getActiveProject().location.mood), MOOD, 'suasana tersimpan di proyek');
  // Location Sheet tampil di luar grup lanjutan, jadi terlihat walau grupnya ditutup.
  await page.locator('#loc-adv > summary').click();
  // 13y-3: deskripsi lokasi (teks) pindah ke Cara lanjutan bersama properti, cahaya, dan suasana.
  assert.equal(await page.locator('#location-text').isVisible(), false, 'deskripsi lokasi teks ikut tertutup di Cara lanjutan');
  // Rapikan UX: Location Sheet opsional, dilipat sendiri dan tertutup di proyek tanpa foto lokasi.
  assert.equal(await page.locator('[data-sheet-copy="location"]').isVisible(), false, 'Location Sheet terlipat bawaan');
  await page.locator('#location-photo-adv > summary').click();
  assert.equal(await page.locator('[data-sheet-copy="location"]').isVisible(), true, 'jalur Location Sheet terlihat setelah lipatannya dibuka');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 tanpa scroll horizontal di 375px');

  // Contoh Scripta: adegan 02 dipindah ke Jalan santai (pindah tempat) di sini; sejak 13y-1 (K3)
  // contoh bawaan seluruhnya di lokasi utama.
  await page.evaluate(() => setSceneActivity(1, 'jalan-santai'));
  const activities = await page.evaluate(() => getActiveProject().storyboard.map((_, i) => sceneActivityId(getActiveProject(), i)));
  assert.equal(activities[1], 'jalan-santai', 'adegan 02 sengaja pindah tempat');
  const MAIN = activities.map((id, i) => [id, i]).filter(([id]) => id !== 'jalan-santai').map(([, i]) => i);
  assert.equal(MAIN.length, 3, 'tiga adegan di lokasi utama');

  // ===== Location Sheet di semua adegan lokasi bawaan; adegan override tidak =====
  let p = await allPrompts();
  for (const kind of ['copy', 'flow', 'still']) {
    MAIN.forEach(i => assert.ok(p[kind][i].includes(`background locked to ${LOC} for the whole clip`), `${kind} adegan ${i + 1}: Location Sheet`));
    assert.ok(!p[kind][1].includes(LOC), `${kind} adegan 02: tidak memakai Location Sheet`);
    assert.ok(p[kind][1].includes(WALK), `${kind} adegan 02: tetap jalan santai`);
  }
  const overrideBefore = { copy: p.copy[1], flow: p.flow[1], still: p.still[1] };

  // Ubah satu kata di Location Sheet: semua adegan lokasi bawaan ikut, adegan override tetap.
  await bukaGrup(page, '#loc-adv');
  await page.locator('#loc-props').fill(PROPS_NEW);
  assert.equal(await page.locator('#location-text').textContent(), LOC_NEW, 'Location Sheet berganti satu kata');
  p = await allPrompts();
  for (const kind of ['copy', 'flow', 'still']) {
    MAIN.forEach(i => {
      assert.ok(p[kind][i].includes(LOC_NEW), `${kind} adegan ${i + 1}: kata baru ikut`);
      assert.ok(!p[kind][i].includes('clay teapot'), `${kind} adegan ${i + 1}: kata lama hilang`);
    });
    assert.equal(p[kind][1], overrideBefore[kind], `${kind} adegan 02 override tidak berubah`);
  }
  const formula = await formulaText();
  assert.ok(countOf(formula, `background locked to ${LOC_NEW}`) >= 3, 'Prompt Formula: Location Sheet di adegan lokasi bawaan');

  // Dengan kunci lokasi semua adegan pindah ke lokasi utama (perilaku P12 tetap).
  await page.locator('#location-lock-row').getByRole('button', { name: 'Kunci lokasi' }).click();
  assert.equal(await page.locator('#loc-mood').isDisabled(), true, 'kolom suasana ikut terkunci');
  p = await allPrompts();
  p.copy.forEach((prompt, i) => assert.ok(prompt.includes(`background locked to ${LOC_NEW}`), `terkunci adegan ${i + 1}: Location Sheet`));
  await page.locator('#location-lock-row').getByRole('button', { name: 'Ubah kunci' }).click();
  assert.equal(await page.locator('#loc-mood').isDisabled(), false, 'Ubah kunci membuka kolom suasana');

  // Bug 1.7.0: Suasana dikosongkan setelah prompt adegan tersinkron, teks lama tertinggal
  // karena kalimat baru adalah awal kalimat lama.
  const hop = async () => {
    await page.evaluate(() => { goToStep(6); goToStep(2); });
    await bukaGrup(page, '#loc-adv');
  };
  await hop();
  assert.ok(await page.evaluate(() => getActiveProject().storyboard.some(s => (s.visualPrompt || '').includes('homey mood'))), 'suasana tersimpan di prompt adegan');
  await page.locator('#loc-mood').fill('');
  await hop();
  assert.equal(await page.locator('#location-text').textContent(), LOC_NEW.replace(`, ${MOOD} mood`, ''), 'Location Sheet tanpa suasana');
  assert.ok(await page.evaluate(() => getActiveProject().storyboard.every(s => !(s.visualPrompt || '').includes('homey'))), 'prompt tersimpan tanpa suasana lama');
  p = await allPrompts();
  for (const kind of ['copy', 'flow', 'still']) p[kind].forEach((prompt, i) => assert.ok(!prompt.includes('homey'), `${kind} adegan ${i + 1}: suasana lama hilang`));
  await page.locator('#loc-mood').fill(MOOD);
  await hop();
  assert.equal(await page.locator('#location-text').textContent(), LOC_NEW, 'suasana kembali');

  // ===== Product Sheet tanpa foto dikunci ke semua adegan =====
  await page.evaluate(() => goToStep(1));
  await page.evaluate(() => setProductKind('fisik'));
  await bukaGrup(page, '#product-sheet-wrap >> xpath=ancestor::details[1]');
  await page.locator('#prod-sheet').fill(SHEET);
  await page.locator('#prod-sheet').dispatchEvent('input');
  await page.locator('#prod-sheet').dispatchEvent('change');
  assert.equal(await page.evaluate(() => getActiveProject().product.sheet), SHEET, 'Product Sheet tersimpan');
  assert.equal(await page.evaluate(() => (getActiveProject().productImages || []).filter(img => img.dataUrl).length), 0, 'tanpa foto produk');
  const PRODUCT_LOCK = `product appearance locked to this product sheet: ${SHEET}; keep the same label text, cap, and colors in every clip`;
  p = await allPrompts();
  [...p.copy, ...p.flow].forEach((prompt, i) => {
    assert.equal(countOf(prompt, PRODUCT_LOCK), 1, `prompt ${i + 1}: Product Sheet tepat sekali`);
    assert.ok(prompt.includes('"Glow Serum" in gold letters'), `prompt ${i + 1}: detail label sama`);
  });
  p.still.forEach((prompt, i) => {
    assert.ok(prompt.includes(PRODUCT_LOCK), `gambar scene ${i + 1}: Product Sheet`);
    assert.ok(!prompt.includes('Product details:'), `gambar scene ${i + 1}: tidak ditulis dua kali`);
  });

  // Ubah detail label di Product Sheet: semua prompt ikut.
  const SHEET_NEW = SHEET.replace('gold letters', 'silver letters');
  await page.locator('#prod-sheet').fill(SHEET_NEW);
  await page.locator('#prod-sheet').dispatchEvent('change');
  p = await allPrompts();
  [...p.copy, ...p.flow, ...p.still].forEach((prompt, i) => {
    assert.ok(prompt.includes('"Glow Serum" in silver letters'), `prompt ${i + 1}: detail label baru`);
    assert.ok(!prompt.includes('gold letters'), `prompt ${i + 1}: detail label lama hilang`);
  });

  // Aplikasi: kalimat kunci tanpa label dan tutup. Cukup disebut: tidak dikunci.
  await page.evaluate(() => setProductKind('aplikasi'));
  p = await allPrompts();
  p.copy.forEach((prompt, i) => assert.ok(prompt.includes(`product appearance locked to this product sheet: ${SHEET_NEW}; keep it exactly the same in every clip`), `aplikasi adegan ${i + 1}: Product Sheet`));
  await page.evaluate(() => setProductKind('disebut'));
  p = await allPrompts();
  [...p.copy, ...p.flow, ...p.still].forEach((prompt, i) => assert.ok(!prompt.includes('product appearance locked'), `disebut prompt ${i + 1}: produk tidak dikunci`));

  // ===== Panel tiga sheet di Langkah 6 =====
  await page.evaluate(() => goToStep(6));
  assert.equal(await page.locator('#sheet-panel-6').isVisible(), true, 'panel tiga sheet tampil');
  assert.equal(await page.locator('#sheet-panel-6 [data-sheet-count]').textContent(), '2 dari 2', 'produk tidak tampil: dua sheet');
  await bukaGrup(page, '#sheet-panel-6');
  assert.match(await page.locator('[data-sheet-block="Product Sheet"]').textContent(), /Tidak dipakai/, 'Product Sheet tidak dipakai untuk produk disebut');
  await page.evaluate(() => setProductKind('fisik'));
  await page.evaluate(() => goToStep(6));
  await bukaGrup(page, '#sheet-panel-6');
  assert.equal(await page.locator('#sheet-panel-6 [data-sheet-count]').textContent(), '3 dari 3', 'tiga sheet terisi');
  const texts = await page.locator('#sheet-panel-body [data-sheet-text]').allTextContents();
  const sheet = await page.evaluate(() => getActiveProject().character.sheet);
  assert.deepEqual(texts, [sheet, LOC_NEW, SHEET_NEW], 'panel menampilkan teks yang masuk ke prompt');
  assert.match(await page.locator('[data-sheet-block="Location Sheet"]').textContent(), /Dipakai di 3 dari 4 adegan/, 'jumlah adegan lokasi bawaan');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 dengan panel terbuka tanpa scroll horizontal di 375px');
  await page.locator('[data-sheet-block="Product Sheet"]').getByRole('button', { name: 'Ubah di Langkah 1' }).click();
  assert.equal(await page.evaluate(() => currentStep), 1, 'tombol ubah membuka Langkah 1');

  // ===== Lokasi tersimpan dan backup JSON membawa suasana =====
  await page.evaluate(() => goToStep(2));
  await page.locator('#location-lock-row').getByRole('button', { name: 'Simpan lokasi' }).click();
  assert.equal(await page.evaluate(() => locationLibrary[0].mood), MOOD, 'suasana ikut lokasi tersimpan');
  await page.evaluate(() => createNewProject());
  await page.evaluate(() => goToStep(2));
  assert.equal(await page.locator('#loc-mood').inputValue(), '', 'proyek baru tanpa suasana');
  await page.evaluate(() => applyLocationFromLibrary(locationLibrary[0].id));
  assert.equal(await page.locator('#loc-mood').inputValue(), MOOD, 'suasana dimuat ke proyek lain');
  assert.equal(await page.locator('#location-text').textContent(), LOC_NEW, 'Location Sheet sama di proyek lain');
  const backup = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())])
    .then(([d]) => d.path()).then(path => readFile(path, 'utf8')).then(JSON.parse);
  assert.equal(backup.locationLibrary[0].mood, MOOD, 'suasana lokasi tersimpan ikut backup');
  assert.ok(backup.projects.every(proj => proj.location?.mood === MOOD), 'suasana proyek ikut backup');
  await page.evaluate(() => { locationLibrary = []; persistLocationLibrary(); });
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => locationLibrary.length === 1);
  assert.equal(await page.evaluate(() => locationLibrary[0].mood), MOOD, 'impor memulihkan suasana');
  assert.ok(await page.evaluate(mood => projects.filter(proj => proj.location?.mood === mood).length === 4, MOOD), 'impor memulihkan suasana proyek');

  // Proyek lama tanpa suasana: Location Sheet sama seperti sebelum P13a.
  const legacy = await page.evaluate(() => buildLocationText({ character: { bg: 'a quiet library' }, location: { props: 'tall bookshelves', lighting: 'soft daylight' } }));
  assert.equal(legacy, 'a quiet library, with tall bookshelves, soft daylight', 'proyek lama tanpa suasana tidak berubah');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P13a tiga sheet lolos: Location Sheet (empat kolom, suasana, terlihat di luar grup), adegan lokasi bawaan ikut satu kata dan override tetap (salin, Flow, Formula, gambar scene), kunci lokasi, Product Sheet tanpa foto (fisik, aplikasi, disebut, ganti detail label), panel tiga sheet di Langkah 6, lokasi tersimpan dan backup membawa suasana, proyek lama, 375px.');
} finally {
  await browser.close();
}
