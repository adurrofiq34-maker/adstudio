// Uji P13g (perbaikan peninjauan mendalam 1.12.0, 9 Des 2026):
// 13g-1 Product Sheet dan Custom Background mengubah prompt adegan tanpa Susun ulang scene,
// 13g-2 tombol tanpa preset mereset semua kolom karakter dan Character Sheet,
// 13g-3 FAQ dan durasi landing, 13g-4 judul kredit menyebut resolusi,
// 13g-5 ZIP bahan berisi prompt .txt dan foto, 13g-6 Panduan PDF tertaut dan ikut build.
// Tanpa API Key asli, tanpa engine video, profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const SHEET = 'Botol putih berlabel hijau muda, tutup putih';
const ROOF = 'rooftop garden at sunset';

// Nama file di ZIP tanpa kompresi: baca header lokal satu per satu.
function zipNames(buffer) {
  const names = [];
  let offset = 0;
  while (buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extra = buffer.readUInt16LE(offset + 28);
    names.push(buffer.toString('utf8', offset + 30, offset + 30 + nameLength));
    offset += 30 + nameLength + extra + size;
  }
  return names;
}

// ===== 13g-6: PDF ikut build dan tertaut dengan jalur yang benar =====
const pdf = resolve('dist/panduan/panduan-adstudio.pdf');
assert.ok(existsSync(pdf), 'PDF panduan ikut ke dist/panduan');
assert.ok(statSync(pdf).size > 500 * 1024 && statSync(pdf).size < 25 * 1024 * 1024, 'ukuran PDF wajar dan di bawah batas Cloudflare');
assert.equal(readFileSync(pdf).subarray(0, 5).toString(), '%PDF-', 'file benar-benar PDF');

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});
try {
  // ===== Landing (13g-3, 13g-6) =====
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const landing = await browser.newPage({ viewport });
    await landing.goto(pathToFileURL(resolve('dist/index.html')).href, { waitUntil: 'domcontentloaded' });
    const text = await landing.evaluate(() => document.body.textContent);
    assert.equal(/7 langkah/.test(text), false, 'tidak ada lagi 7 langkah');
    assert.ok(text.includes('alur 6 langkah'), 'FAQ 7 menyebut 6 langkah');
    assert.equal(/3 foto produk/.test(text), false, 'tidak ada lagi 3 foto produk');
    assert.ok(text.includes('sampai 4 foto produk'), 'FAQ 6 menyebut 4 foto produk');
    assert.equal(/15 sampai 60 detik/.test(text), false, 'durasi tanpa ± sudah hilang');
    const durations = text.split('±15, ±30, ±45, atau ±60 detik (bawaan 8 detik per adegan, tiap adegan bisa 4, 6, 8, atau 10 detik)').length - 1;
    assert.equal(durations, 3, 'durasi ± dan durasi aktual di alur, paket, dan FAQ 2');
    const links = await landing.locator('a[href="panduan/panduan-adstudio.pdf"]').evaluateAll(els => els.map(el => ({ text: el.textContent.trim(), resolved: el.href })));
    assert.equal(links.length, 1, 'Panduan PDF tertaut di Termasuk');
    assert.ok(links.some(link => link.text === 'Panduan PDF'), 'judul Panduan PDF bisa diklik');
    links.forEach(link => assert.ok(existsSync(new URL(link.resolved)), 'tautan landing menunjuk file PDF yang ada'));
    assert.equal(await landing.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `landing tidak melebar di ${viewport.width}px`);
    await landing.close();
  }

  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, acceptDownloads: true });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await page.evaluate(() => Boolean(apiSettings.gemini || apiSettings.deepseek)), false, 'uji berjalan tanpa API Key');
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const scenePrompt = index => page.locator(`textarea[aria-label="Prompt visual scene ${index + 1}"]`).inputValue();

  // Proyek baru seperti peninjau: produk fisik, lokasi kamar kos, storyboard dari naskah tanpa API Key.
  await page.evaluate(() => createNewProject());
  await page.locator('#prod-name').fill('Sabun Test');
  await page.locator('label:has(input[name="prod-kind"][value="fisik"])').click();
  await page.evaluate(() => goToStep(2));
  await page.locator('#char-bg').fill('Kamar kos rapi');
  await page.evaluate(() => {
    const p = getActiveProject();
    p.script = 'Kulit kusam setelah seharian di luar?\nCoba Sabun Test.\nBusanya lembut dan wanginya segar.\nCek keranjang kuning sekarang.';
    saveToStorage();
    goToStep(6);
  });
  await page.evaluate(() => generateStoryboardFromScript(true));
  await page.waitForFunction(() => getActiveProject().storyboard.length === 4);
  assert.ok((await page.evaluate(() => getActiveProject().storyboard[2].visualPrompt)).includes('the product "Sabun Test"'), 'adegan 3 memegang produk dengan nama');

  // ===== 13g-1: Product Sheet langsung masuk ke prompt adegan 3 =====
  await page.evaluate(() => goToStep(1));
  await page.evaluate(() => { document.getElementById('product-adv').open = true; });
  assert.ok(await page.locator('[data-live-note="product"]').isVisible(), 'petunjuk prompt diperbarui otomatis di Product Sheet');
  await page.locator('#prod-sheet').fill(SHEET);
  assert.ok((await page.evaluate(() => getActiveProject().storyboard[2].visualPrompt)).includes(`the product (${SHEET})`), 'prompt tersimpan berubah saat mengetik');
  await page.evaluate(() => goToStep(6));
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(2).click();
  assert.ok((await scenePrompt(2)).includes(SHEET), 'kotak prompt adegan 3 memuat Product Sheet tanpa Susun ulang scene');
  assert.equal((await scenePrompt(2)).includes('"Sabun Test"'), false, 'frasa produk lama sudah ditukar');
  // Mengubah lagi: frasa yang tercatat ditukar, bukan ditambah.
  await page.evaluate(() => goToStep(1));
  await page.locator('#prod-sheet').fill('Tube hijau 100 ml');
  await page.evaluate(() => goToStep(6));
  const changedTwice = await scenePrompt(2);
  assert.ok(changedTwice.includes('the product (Tube hijau 100 ml)') && !changedTwice.includes(SHEET), 'Product Sheet kedua menggantikan yang pertama');
  // Render (Langkah 7) memakai prompt yang sama.
  assert.ok(await page.evaluate(() => { const p = getActiveProject(); return buildFlowPrompt(p, p.storyboard[2]).includes('Tube hijau 100 ml'); }), 'prompt Flow memuat Product Sheet');

  // ===== 13g-1: Custom Background masuk ke prompt adegan 1 saat diketik =====
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(0).click();
  await page.getByRole('combobox', { name: 'Aktivitas atau lokasi scene 1' }).selectOption('custom');
  const bgInput = page.getByRole('textbox', { name: 'Latar sendiri adegan 1' });
  await bgInput.click();
  await bgInput.pressSequentially(ROOF);
  assert.ok((await scenePrompt(0)).includes(`set in ${ROOF}`), 'kotak prompt adegan 1 berubah saat mengetik, tanpa klik apa pun');
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Latar sendiri adegan 1', 'kolom tidak kehilangan fokus');
  assert.ok(await page.locator('[data-live-note="custom-bg"]').isVisible(), 'petunjuk prompt diperbarui otomatis di Custom Background');
  await page.locator('textarea[aria-label="Prompt visual scene 1"]').click();
  await page.waitForFunction(roof => (getActiveProject().sceneBackgrounds || [])[0]?.text === roof, ROOF);
  assert.ok((await scenePrompt(0)).includes(`set in ${ROOF}`), 'setelah kolom ditinggalkan latar tetap di prompt');
  assert.equal((await page.evaluate(() => getActiveProject().storyboard[0].visualPrompt)).includes('Kamar kos rapi'), false, 'lokasi utama lama tidak tertinggal di adegan 1');

  // ===== Location Sheet tetap live seperti sebelumnya =====
  await page.evaluate(() => goToStep(2));
  await page.locator('#char-bg').fill('Kamar kos berantakan');
  await page.evaluate(() => goToStep(6));
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(2).click();
  assert.ok((await scenePrompt(2)).includes('Kamar kos berantakan'), 'Location Sheet tetap mengubah prompt adegan 3');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 375px tanpa scroll horizontal');

  // ===== 13g-4: judul kredit menyebut resolusi =====
  const summary = await page.locator('#storyboard-summary').innerText();
  // 13y-1: ringkasan memakai render uji 360p x1 lebih dulu.
  assert.ok(summary.includes('± 32 kredit Flow (360p x1)'), 'ringkasan Storyboard menyebut 360p x1');
  await page.evaluate(() => goToStep(7));
  const render = await page.locator('#step-7').innerText();
  // 13s-2: kotak Flow menghitung dari total durasi adegan proyek dan menyebut resolusinya.
  assert.ok(render.includes('±8 kredit per klip 8 detik'), 'kotak Flow Render menyebut render uji 360p');
  assert.ok((await page.locator('#step-7').textContent()).includes('720p setelah adegan uji terlihat bagus'), '720p tetap ada sebagai lanjutan');
  assert.equal(/±\s?32 kredit\)/.test(render), false, 'tidak ada lagi 32 kredit tanpa resolusi');

  // ===== 13g-5: ZIP bahan selalu ada, berisi prompt .txt, lalu foto =====
  assert.equal(await page.locator('#render-materials').innerText().then(t => t.includes('(ZIP)')), false, 'daftar bahan tidak lagi menulis (ZIP)');
  assert.ok((await page.locator('#render-materials').innerText()).includes('Unduh semua bahan (.zip)'), 'daftar bahan menyebut tombol .zip');
  const zipButton = page.locator('#btn-materials-zip');
  assert.equal((await zipButton.innerText()).trim(), 'Unduh semua bahan (.zip)', 'tombol ZIP tampil walau belum ada foto');
  assert.equal(await page.getByRole('button', { name: 'Unduh semua bahan (.txt)' }).count(), 0, 'tidak ada tombol .txt bernama semua bahan');
  await page.evaluate(() => { document.getElementById('after-render-adv').open = true; document.getElementById('merge-panel').open = true; }); // P13l/13y-3: Gabungkan terlipat di Setelah render
  assert.equal(await page.getByRole('button', { name: 'Unduh prompt saja (.txt)' }).count(), 1, 'tombol .txt bernama Unduh prompt saja');
  let [download] = await Promise.all([page.waitForEvent('download'), zipButton.click()]);
  assert.ok(download.suggestedFilename().endsWith('.zip'), 'tombol mengunduh .zip');
  let names = zipNames(readFileSync(await download.path()));
  assert.deepEqual(names, ['prompt-formula-sabun-test.txt', 'prompt-paket-24-pose.txt', 'kartu-karakter-karakter_sabun_test.txt'], 'tanpa foto: ZIP berisi prompt .txt, prompt Paket 24 pose (14a-5), dan Kartu Karakter (P14d)');
  // Tambah foto produk dan karakter, ZIP ikut memuat fotonya.
  await page.evaluate(async png => {
    const p = getActiveProject();
    const dataUrl = `data:image/png;base64,${png}`;
    p.productImages = [{ id: 'front', dataUrl }, { id: 'back', dataUrl }];
    p.character.images = [{ id: 'closeup', label: 'Close-up', dataUrl }];
    saveToStorage();
    renderFlowWorkbench();
  }, PNG.toString('base64'));
  [download] = await Promise.all([page.waitForEvent('download'), page.locator('#btn-materials-zip').click()]);
  names = zipNames(readFileSync(await download.path()));
  assert.equal(names[0], 'prompt-formula-sabun-test.txt', 'prompt .txt di urutan pertama');
  assert.ok(names.filter(name => /\.png$/.test(name)).length >= 3, 'ZIP berisi foto karakter dan dua foto produk');
  // 13y-4: isi ZIP ditulis sebagai daftar sebelum tombol unduh.
  assert.ok((await page.locator('[data-zip-contents]').innerText()).includes('.txt'), 'daftar isi ZIP menyebut file prompt');
  assert.ok((await page.locator('[data-zip-note]').innerText()).includes('foto-sumber'), 'keterangan isi ZIP menyebut folder foto sumber');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 375px tanpa scroll horizontal');

  // ===== 13g-6: Panduan PDF di studio =====
  const studioLinks = await page.locator('a[data-guide-pdf]').evaluateAll(els => els.map(el => el.href));
  assert.equal(studioLinks.length, 3, 'PDF tertaut di Panduan, Pengaturan API, dan Area pembeli');
  studioLinks.forEach(href => assert.ok(existsSync(new URL(href)), 'tautan studio menunjuk PDF yang ada'));
  await page.evaluate(() => openApiGuide());
  assert.ok(await page.locator('#api-guide-modal a[data-guide-pdf]').isVisible(), 'tautan PDF terlihat di dialog Panduan');
  await page.evaluate(() => closeApiGuide());
  await page.evaluate(() => openBuyerModal());
  assert.ok(await page.locator('#buyer-modal a[data-guide-pdf]').isVisible(), 'tautan PDF terlihat di Area pembeli');
  await page.evaluate(() => closeBuyerModal());

  // ===== 13g-2: tanpa preset mereset semua kolom karakter =====
  await page.evaluate(() => goToStep(2));
  const presetOption = page.locator('#character-presets option', { hasText: 'Mahasiswi berhijab' });
  assert.equal(await presetOption.count(), 1, 'contoh Mahasiswi berhijab ada di menu');
  await page.locator('#character-presets').selectOption('mahasiswi-hijab');
  await page.evaluate(() => { document.getElementById('char-adv').open = true; });
  await page.locator('#char-style').selectOption('Gen Z');
  await page.locator('#char-age').selectOption('Awal 20-an');
  await page.locator('#char-skin').selectOption({ index: 2 });
  const presetSheet = await page.locator('#character-sheet-text').inputValue();
  assert.ok(presetSheet.includes('Gen Z'), 'sebelum reset sheet berisi gaya preset');
  await page.locator('#btn-no-preset').click();
  const initial = await page.evaluate(() => ['char-gender', 'char-age', 'char-style', 'char-skin', 'char-build'].map(id => {
    const select = document.getElementById(id);
    const def = [...select.options].findIndex(option => option.defaultSelected);
    return [id, select.selectedIndex, def >= 0 ? def : 0];
  }));
  initial.forEach(([id, now, def]) => assert.equal(now, def, `${id} kembali ke pilihan awal`));
  for (const id of ['char-hair', 'char-outfit', 'char-face']) assert.equal(await page.locator(`#${id}`).inputValue(), '', `${id} dikosongkan`);
  assert.equal(await page.locator('#char-ethnicity').inputValue(), 'Indonesian, natural Southeast Asian features', 'etnis kembali ke nilai awal');
  const cleanSheet = await page.locator('#character-sheet-text').inputValue();
  for (const word of ['Gen Z', 'neat dark hair', 'casual everyday outfit', 'hijab']) assert.equal(cleanSheet.includes(word), false, `sheet tidak lagi berisi ${word}`);
  assert.equal(await page.evaluate(() => getActiveProject().character.sheet), cleanSheet, 'sheet proyek sama dengan yang tampil');
  await page.locator('#char-age').selectOption('30-an');
  const ageSheet = await page.locator('#character-sheet-text').inputValue();
  assert.equal(ageSheet, cleanSheet.replace('in their late 20s', 'in their 30s'), 'ganti usia hanya mengubah usia');
  await page.locator('#char-hair').fill('Rambut ikal pendek cokelat tua');
  const hairSheet = await page.locator('#character-sheet-text').inputValue();
  assert.ok(hairSheet.includes('hair/headwear: ') && !hairSheet.includes('neat dark hair'), 'rambut mengikuti kolom yang terisi');
  // Storyboard ikut sheet baru walau sheet tanpa pakaian.
  await page.evaluate(() => goToStep(6));
  const synced = await page.evaluate(() => { const p = getActiveProject(); return p.storyboard.every(s => s.visualPrompt.includes(p.character.sheet)); });
  assert.ok(synced, 'semua prompt adegan memakai Character Sheet baru');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 dan 6 375px tanpa scroll horizontal');

  // ===== Proyek lama tanpa catatan frasa produk tetap terbuka dan ikut tersinkron =====
  const legacy = await page.evaluate(() => {
    const proj = JSON.parse(JSON.stringify(getActiveProject()));
    delete proj.storyboardProductPhrase;
    proj.storyboard = proj.storyboard.map(s => ({ ...s, visualPrompt: s.visualPrompt.split(heldProductPhrase(getActiveProject())).join('the product "Sabun Test"') }));
    proj.product.sheet = 'Sabun batang ungu';
    proj.productImages = [];
    const read = readBackupProject(proj, 'lama-13g');
    read.id = 'lama-13g';
    projects.push(read);
    activeProjectId = read.id;
    saveToStorage();
    loadActiveProjectIntoUI();
    goToStep(6);
    return getActiveProject().storyboard[2].visualPrompt;
  });
  assert.ok(legacy.includes('the product (Sabun batang ungu)'), 'proyek lama: frasa produk dikenali dari polanya');

  assert.deepEqual(errors, [], 'tanpa galat halaman');

  // ===== Desktop =====
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => goToStep(7));
  assert.ok(await page.locator('#btn-materials-zip').isVisible(), 'tombol ZIP terlihat di desktop');
  await page.evaluate(() => goToStep(6));
  assert.ok((await page.locator('#storyboard-summary').innerText()).includes('(360p x1)'), 'ringkasan desktop menyebut 360p x1 (13y-1)');
  assert.ok(await noHorizontalScroll(), 'desktop tanpa scroll horizontal');
  assert.deepEqual(errors, [], 'tanpa galat halaman di desktop');
  console.log('Uji P13g lulus.');
} finally {
  await browser.close();
}
