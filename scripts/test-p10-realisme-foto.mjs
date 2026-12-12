// Uji P10 (3 Des 2026): prompt foto pose lebih realistis, ciri wajah dan postur di
// Character Sheet, dan Isi dari foto (Gemini dipalsukan). Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaGrup } from './grup-v4.mjs';

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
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
  await page.evaluate(() => goToStep(2));

  // ===== Prompt foto pose =====
  const pose = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.character.poseStyle = 'dinamis';
    return { prompts: buildPosePrompts(), look: PHOTO_LOOK, setting: favoriteSettingOf(proj.character), sheet: proj.character.sheet };
  });
  pose.prompts.forEach((p, i) => {
    assert.ok(p.includes(pose.look), `pose ${i + 1}: ciri foto asli`);
    assert.ok(p.includes('no beauty filter') && p.includes('flyaway hairs'), `pose ${i + 1}: tanpa filter cantik, helai rambut`);
    assert.ok(p.includes(`Setting: ${pose.setting}`), `pose ${i + 1}: latar favorit tetap`);
    assert.ok(p.includes(pose.sheet), `pose ${i + 1}: Character Sheet utuh`);
    assert.ok(!/smartphone camera/.test(p), `pose ${i + 1}: tidak memancing HP di tangan`);
  });
  assert.ok(pose.prompts[0].includes('both eyes in sharp focus') || pose.prompts[0].includes('sharp focus'), 'pose 01: arahan kamera');
  assert.ok(pose.prompts[1].includes('enough open floor space'), 'pose berjalan: ruang gerak di latar');
  assert.ok(pose.prompts[1].includes('feet visible'), 'pose berjalan: arahan kamera seluruh badan');
  assert.ok(pose.prompts.slice(1).every(p => p.includes('facial features, skin tone, body build')), 'pose 02-04 mengunci ciri wajah dan postur');
  const sceneImage = await page.evaluate(() => buildSceneImagePrompt(getActiveProject(), 0));
  assert.ok(sceneImage.includes('no beauty filter'), 'gambar scene ikut ciri foto asli');

  // ===== Ciri wajah dan postur =====
  const scriptaSheet = await page.evaluate(() => [getActiveProject().character.sheet, SCRIPTA_DEFAULT_SHEET]);
  assert.equal(scriptaSheet[0], scriptaSheet[1], 'sheet Scripta tidak berubah tanpa ciri wajah');
  const blank = await page.evaluate(() => {
    const c = { gender: 'Perempuan', age: '30-an', style: 'Kasual', skin: 'Kuning langsat', hair: 'neat black bob', outfit: 'a white shirt' };
    return [buildCharacterSheet(c), buildCharacterSheet({ ...c, face: '', build: '' })];
  });
  assert.equal(blank[0], blank[1], 'kolom kosong tidak mengubah sheet lama');

  await page.locator('#character-presets').selectOption('bapak-umkm');
  assert.equal(await page.locator('#char-build').inputValue(), 'Berisi', 'preset mengisi postur');
  assert.ok((await page.locator('#char-face').inputValue()).includes('kumis'), 'preset mengisi ciri wajah');
  const presetSheet = await page.locator('#character-sheet-text').inputValue();
  assert.ok(presetSheet.includes('full, slightly heavier build') && presetSheet.includes('facial features: round face'), `sheet memuat postur dan wajah: ${presetSheet}`);
  assert.ok(!(await page.evaluate(sheet => looksIndonesian(sheet), presetSheet)), 'sheet preset bahasa Inggris');
  for (const id of await page.evaluate(() => CHARACTER_PRESETS.map(p => p.id))) {
    const ok = await page.evaluate(id => {
      const p = CHARACTER_PRESETS.find(x => x.id === id);
      return Boolean(p.face && CHARACTER_TEXT_EN[p.face] && CHARACTER_BUILD_EN[p.build]);
    }, id);
    assert.ok(ok, `preset ${id}: ciri wajah, terjemahan, dan postur`);
  }

  // Ketikan bahasa Indonesia tanpa API Key: catatan menyebut ciri wajah.
  await bukaGrup(page, '#char-adv');
  await page.locator('#char-face').fill('Wajah lonjong dengan tahi lalat di dagu');
  assert.ok((await page.locator('#character-language-note').textContent()).includes('ciri wajah'), 'catatan terjemahan menyebut ciri wajah');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 tanpa scroll horizontal di 375px');

  // ===== Isi dari foto =====
  assert.ok((await page.locator('#photo-fill-status').textContent()).includes('Gemini API Key'), 'keterangan Isi dari foto tampil');
  // 13ab-3: Isi dari foto membaca foto depan (satu pintu wajah), bukan unggahan terpisah.
  await page.locator('#identity-photo-0').setInputFiles({ name: 'wajah.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
  await page.waitForFunction(() => getActiveProject().character.setImages?.some(img => img.id === 'set-front' && img.dataUrl));
  const upload = () => page.locator('#btn-photo-fill').click();
  await upload();
  assert.ok((await page.locator('#photo-fill-status').textContent()).includes('DeepSeek belum bisa membaca gambar'), 'tanpa Gemini: pesan ramah');

  await page.evaluate(() => {
    apiSettings.gemini = 'uji';
    window.__sent = null;
    describeCharacterPhoto = async dataUrl => {
      window.__sent = dataUrl.slice(0, 20);
      return {
        gender: 'Perempuan', age: 'Awal 20-an', style: 'Gen Z', skin: 'Warna aneh', build: 'Ramping',
        face: 'Wajah tirus, mata besar, alis tebal — tahi lalat di pipi kanan', faceEn: 'slim face, big eyes, thick eyebrows, a mole on the right cheek',
        hair: 'Rambut sebahu cokelat bergelombang', hairEn: 'shoulder-length wavy brown hair',
        outfit: 'Kaos putih dan kardigan hijau', outfitEn: 'a white T-shirt and a green cardigan'
      };
    };
  });
  const skinBefore = await page.locator('#char-skin').inputValue();
  await upload();
  await page.waitForFunction(() => document.getElementById('photo-fill-status').textContent.startsWith('Kolom terisi'));
  assert.ok(await page.evaluate(() => window.__sent.startsWith('data:image/')), 'foto dikirim ke pembaca');
  assert.equal(await page.locator('#char-age').inputValue(), 'Awal 20-an', 'usia terisi');
  assert.equal(await page.locator('#char-style').inputValue(), 'Gen Z', 'gaya terisi');
  assert.equal(await page.locator('#char-build').inputValue(), 'Ramping', 'postur terisi');
  assert.equal(await page.locator('#char-skin').inputValue(), skinBefore, 'pilihan di luar daftar diabaikan');
  assert.ok(!(await page.locator('#char-face').inputValue()).includes('\u2014'), 'em dash dibersihkan');
  const filledSheet = await page.locator('#character-sheet-text').inputValue();
  assert.ok(filledSheet.includes('facial features: slim face, big eyes') && filledSheet.includes('shoulder-length wavy brown hair') && filledSheet.includes('a white T-shirt and a green cardigan'), `sheet memakai terjemahan Inggris: ${filledSheet}`);
  assert.ok(!(await page.evaluate(sheet => looksIndonesian(sheet), filledSheet)), 'sheet dari foto bahasa Inggris');
  assert.equal(await page.evaluate(() => (getActiveProject().character.refImages || []).length), 0, 'tidak membuat foto acuan terpisah');

  // Gagal membaca foto: pesan ramah, kolom tidak berubah.
  await page.evaluate(() => { describeCharacterPhoto = async () => { throw { status: 429 }; }; });
  await upload();
  await page.waitForFunction(() => document.getElementById('photo-fill-status').textContent.startsWith('Batas pemakaian'));
  assert.equal(await page.locator('#char-build').inputValue(), 'Ramping', 'kolom tetap saat gagal');

  // Backup menyimpan ciri wajah dan postur.
  const back = await page.evaluate(() => readBackupProject(JSON.parse(JSON.stringify(getActiveProject())), 'p10').character);
  assert.equal(back.build, 'Ramping', 'postur lolos backup');
  assert.ok(back.face.startsWith('Wajah tirus'), 'ciri wajah lolos backup');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P10 lolos: foto pose realistis (kamera, cahaya, tekstur, ruang gerak), ciri wajah dan postur (9 preset, sheet lama tetap), Isi dari foto (tanpa kunci, terjemahan, acuan wajah, gagal), backup, 375px.');
} finally {
  await browser.close();
}
