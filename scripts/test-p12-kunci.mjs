// Uji P12a-3 (tinjauan reel 3 Des 2026): kunci karakter dan lokasi. Sekali dikunci, semua
// prompt adegan memuat teks kunci yang sama kata per kata; kunci hanya berubah lewat
// Ubah kunci; lokasi tersimpan bisa dimuat di proyek lain dan ikut backup JSON.
// Tanpa API Key dan tanpa Flow. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaGrup, bukaLanjutan } from './grup-v4.mjs';

const SETTING = 'a bamboo hut in the middle of green rice fields';
const PROPS = 'a woven pandan mat and a clay teapot';
const LIGHTING = 'warm golden hour light';
const LOC = `${SETTING}, with ${PROPS}, ${LIGHTING}`;
const WALK = 'walking casually along a quiet tree-lined sidewalk';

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
  // 13y-1 (K3): Scripta tidak lagi di trotoar; adegan 02 dipindah ke Jalan santai di sini supaya
  // aktivitas pindah tempat yang ditahan kunci lokasi tetap teruji.
  await page.evaluate(() => setSceneActivity(1, 'jalan-santai'));
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const allPrompts = () => page.evaluate(() => {
    const proj = getActiveProject();
    let copied = '';
    const original = copyTextValue;
    copyTextValue = text => { copied = text; };
    copyAllPrompts();
    copyTextValue = original;
    return {
      sheet: proj.character.sheet,
      lock: proj.locks?.character || '',
      stored: proj.storyboard.map(s => s.visualPrompt),
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s)),
      still: proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i)),
      copied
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

  // ===== Langkah 2: kartu Lokasi (latar, properti, pencahayaan) =====
  await page.evaluate(() => goToStep(2));
  await page.locator('#char-bg').fill(SETTING);
  await bukaGrup(page, '#loc-adv');
  await page.locator('#loc-props').fill(PROPS);
  await page.locator('#loc-lighting').fill(LIGHTING);
  assert.equal(await page.locator('#location-text').textContent(), LOC, 'teks lokasi Inggris dari tiga kolom');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 tanpa scroll horizontal di 375px');

  // ===== Kunci karakter dan lokasi =====
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await page.locator('#character-lock-row').getByRole('button', { name: 'Kunci karakter' }).click();
  await page.locator('#location-lock-row').getByRole('button', { name: 'Kunci lokasi' }).click();
  assert.equal(await page.locator('[data-lock-state="character"]').textContent(), 'Karakter terkunci', 'karakter terkunci');
  assert.equal(await page.locator('[data-lock-state="location"]').textContent(), 'Lokasi terkunci', 'lokasi terkunci');
  for (const id of ['#char-hair', '#char-outfit', '#char-gender', '#btn-photo-fill', '#char-bg', '#loc-props', '#loc-lighting']) {
    assert.equal(await page.locator(id).isDisabled(), true, `${id} terkunci`);
  }
  assert.equal(await page.locator('#character-sheet-text').getAttribute('readonly'), '', 'Character Sheet hanya bisa dibaca');
  assert.equal(await page.locator('#character-presets button').first().isDisabled(), true, 'preset terkunci');
  assert.equal(await page.locator('#char-ethnicity').isDisabled(), true, 'etnis terkunci');
  assert.equal(await page.locator('#char-voice').isDisabled(), false, 'karakter suara tetap bisa diubah');

  // Preset, perpustakaan, dan kolom tidak bisa mengubah teks kunci.
  const guarded = await page.evaluate(() => {
    const proj = getActiveProject();
    const before = proj.character.sheet;
    applyCharacterPreset('ibu-muda');
    document.getElementById('char-hair').value = 'Hijab pashmina warna dusty pink';
    updateCharacterSheetPreview();
    syncCharacterSheetManual('A different person');
    return { before, after: proj.character.sheet, lock: proj.locks.character };
  });
  assert.equal(guarded.after, guarded.before, 'preset dan kolom tidak mengubah karakter terkunci');
  assert.equal(guarded.lock, guarded.before, 'teks kunci sama dengan Character Sheet');
  await page.evaluate(() => { document.getElementById('char-hair').value = getActiveProject().character.hair; });

  // ===== Semua prompt adegan memuat teks kunci yang identik =====
  await page.evaluate(() => {
    const proj = getActiveProject();
    // Satu prompt ditulis tangan tanpa blok karakter, satu lagi salinan AI yang sedikit beda.
    proj.storyboard[3].visualPrompt = 'Close-up of the creator laughing, vertical 9:16';
    proj.storyboard[2].visualPrompt = `${proj.locks.character.replace('photorealistic', 'photo-realistic')}, medium shot smiling at the camera, vertical 9:16`;
    saveToStorage();
  });
  await page.evaluate(() => goToStep(6));
  let p = await allPrompts();
  const LOCK = p.lock;
  assert.ok(LOCK.length > 40, 'teks kunci karakter tersimpan');
  // Gambar scene tanpa foto karakter memang menulis "Character: <sheet>" sekali lagi (perilaku lama).
  p.still.forEach((prompt, i) => assert.ok(prompt.includes(LOCK), `gambar scene ${i + 1}: teks kunci karakter`));
  [...p.copy, ...p.flow, ...p.still].forEach((prompt, i) => {
    if (i < p.copy.length + p.flow.length) assert.equal(countOf(prompt, LOCK), 1, `prompt ${i + 1}: teks kunci karakter tepat sekali`);
    assert.ok(prompt.includes(`background locked to ${LOC} for the whole clip`), `prompt ${i + 1}: lokasi kunci`);
    assert.ok(!prompt.includes(WALK), `prompt ${i + 1}: aktivitas pindah tempat ditahan`);
    assert.ok(!prompt.includes('photo-realistic'), `prompt ${i + 1}: salinan karakter yang beda diganti teks kunci`);
  });
  // Adegan 01-02 (prompt susunan aplikasi) ikut kalimat lokasi; 03-04 ditulis tangan, lokasinya dari kunci latar.
  p.copy.slice(0, 2).forEach((prompt, i) => assert.ok(prompt.includes(`set in ${LOC}`), `adegan ${i + 1}: kalimat lokasi kunci`));
  assert.ok(p.copy[3].startsWith(`${LOCK}, Close-up of the creator laughing`), 'prompt tulisan tangan diawali teks kunci');
  assert.equal(countOf(p.copied, LOCK), 4, 'Salin semua: keempat adegan memuat teks kunci');
  const formula = await formulaText();
  assert.ok(countOf(formula, `background locked to ${LOC}`) >= 4, 'Prompt Formula: lokasi kunci di semua adegan');

  // ===== Indikator Terkunci di Langkah 6 dan 7 =====
  assert.equal(await page.locator('#lock-indicator-6').isVisible(), true, 'indikator Langkah 6 tampil');
  assert.equal(await page.locator('#lock-indicator-6 [data-lock-indicator]').count(), 2, 'Langkah 6: karakter dan lokasi terkunci');
  assert.equal(await page.locator('select[data-activity-select="1"]').inputValue(), 'latar', 'adegan 02 memakai lokasi kunci');
  assert.equal(await page.locator('select[data-activity-select="1"] option[value="jalan-santai"]').isDisabled(), true, 'aktivitas pindah tempat dimatikan');
  assert.equal(await page.locator('select[data-activity-select="1"] option[value="duduk"]').isDisabled(), false, 'duduk di lokasi kunci tetap bisa');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal di 375px');
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('#lock-indicator-7 [data-lock-indicator]').count(), 2, 'Langkah 7: karakter dan lokasi terkunci');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 tanpa scroll horizontal di 375px');

  // ===== Ubah satu kata lewat Ubah kunci: semua prompt ikut =====
  await page.evaluate(() => goToStep(2));
  await page.locator('#character-lock-row').getByRole('button', { name: 'Ubah kunci' }).click();
  assert.equal(await page.locator('#character-sheet-text').getAttribute('readonly'), null, 'Ubah kunci membuka Character Sheet');
  assert.equal(await page.locator('#char-hair').isDisabled(), false, 'Ubah kunci membuka kolom karakter');
  assert.ok(LOCK.includes('cream'), 'teks kunci memuat kata yang akan diganti');
  const NEW_LOCK = LOCK.replace('cream', 'sage green');
  await page.locator('#character-sheet-text').fill(NEW_LOCK);
  await page.locator('#character-lock-row').getByRole('button', { name: 'Kunci karakter' }).click();
  await page.evaluate(() => goToStep(6));
  p = await allPrompts();
  assert.equal(p.lock, NEW_LOCK, 'teks kunci baru tersimpan');
  [...p.copy, ...p.flow, ...p.still].forEach((prompt, i) => {
    assert.ok(countOf(prompt, NEW_LOCK) >= 1 && (i >= p.copy.length + p.flow.length || countOf(prompt, NEW_LOCK) === 1), `prompt ${i + 1}: memakai teks kunci baru`);
    assert.ok(!prompt.includes(LOCK), `prompt ${i + 1}: teks kunci lama hilang`);
  });
  p.stored.slice(0, 3).forEach((prompt, i) => assert.ok(prompt.includes(NEW_LOCK), `kotak prompt adegan ${i + 1} ikut diganti`));

  // ===== Buka kunci lokasi: aktivitas yang ditahan kembali =====
  await page.evaluate(() => goToStep(2));
  await page.locator('#location-lock-row').getByRole('button', { name: 'Ubah kunci' }).click();
  assert.equal(await page.locator('#loc-props').isDisabled(), false, 'Ubah kunci membuka kolom lokasi');
  p = await allPrompts();
  assert.ok(p.copy[1].includes(WALK), 'adegan 02 kembali jalan santai setelah kunci lokasi dibuka');

  // ===== Lokasi tersimpan: simpan, muat di proyek lain =====
  await page.locator('#location-lock-row').getByRole('button', { name: 'Simpan lokasi' }).click();
  assert.equal(await page.locator('#loc-lib-count').textContent(), '1', 'satu lokasi tersimpan');
  assert.ok(await page.evaluate(() => localStorage.getItem('svr_location_library_v1').includes('clay teapot')), 'lokasi tersimpan di perangkat');
  await page.evaluate(() => createNewProject());
  await page.evaluate(() => goToStep(2));
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  assert.equal(await page.locator('#loc-props').inputValue(), '', 'proyek baru belum memakai lokasi');
  assert.equal(await page.locator('[data-lock-state]').count(), 0, 'proyek baru belum terkunci');
  await page.locator('#location-card').getByRole('button', { name: 'Lokasi tersimpan (1)' }).click();
  assert.equal(await page.locator('#loc-library-modal').isVisible(), true, 'daftar lokasi terbuka');
  assert.ok(await noHorizontalScroll(), 'daftar lokasi tanpa scroll horizontal di 375px');
  await page.locator('#loc-library-list').getByRole('button', { name: 'Pakai lokasi' }).click();
  assert.equal(await page.locator('#loc-library-modal').isVisible(), false, 'daftar lokasi tertutup');
  assert.equal(await page.locator('#char-bg').inputValue(), SETTING, 'latar dimuat');
  assert.equal(await page.locator('#loc-props').inputValue(), PROPS, 'properti dimuat');
  assert.equal(await page.locator('#location-text').textContent(), LOC, 'teks lokasi sama di proyek lain');
  await page.locator('#location-lock-row').getByRole('button', { name: 'Kunci lokasi' }).click();
  assert.ok(await page.evaluate(loc => [0, 1, 2, 3].every(i => sceneActivityClause(getActiveProject(), i).endsWith(`set in ${loc}`) && sceneBackground(getActiveProject(), i) === loc), LOC), 'proyek lain memakai lokasi kunci');
  const blocked = await page.evaluate(id => { applyLocationFromLibrary(id); return getActiveProject().location.props; }, await page.evaluate(() => locationLibrary[0].id));
  assert.equal(blocked, PROPS, 'lokasi terkunci tidak ditimpa dari daftar');

  // ===== Backup JSON: lokasi tersimpan dan kunci ikut =====
  const backup = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())])
    .then(([d]) => d.path()).then(path => readFile(path, 'utf8')).then(JSON.parse);
  assert.equal(backup.locationLibrary.length, 1, 'lokasi tersimpan ikut backup');
  assert.equal(backup.locationLibrary[0].lighting, LIGHTING, 'isi lokasi ikut backup');
  assert.ok(backup.projects.some(proj => proj.locks?.character === NEW_LOCK), 'kunci karakter ikut backup');
  assert.ok(backup.projects.some(proj => proj.locks?.location === LOC), 'kunci lokasi ikut backup');
  await page.evaluate(() => deleteLocationFromLibrary(locationLibrary[0].id));
  assert.equal(await page.evaluate(() => locationLibrary.length), 0, 'lokasi tersimpan dikosongkan');
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => locationLibrary.length === 1);
  assert.ok(await page.evaluate(lock => projects.filter(proj => proj.locks?.character === lock).length === 2, NEW_LOCK), 'impor memulihkan kunci karakter');
  // Impor ulang tidak menggandakan lokasi yang sama.
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => projects.length === 6);
  assert.equal(await page.evaluate(() => locationLibrary.length), 1, 'lokasi yang sama tidak digandakan');
  // Backup lama tanpa lokasi dan kunci tetap bisa diimpor.
  const legacy = { ...backup, locationLibrary: undefined, projects: backup.projects.map(proj => ({ ...proj, locks: undefined, location: undefined })) };
  await page.locator('#backup-file-input').setInputFiles({ name: 'lama.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) });
  await page.waitForFunction(() => projects.length === 8);

  // ===== Muat ulang: kunci dan lokasi bertahan =====
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 8);
  const kept = await page.evaluate(lock => {
    const proj = projects.find(item => item.locks?.character === lock && item.storyboard.length);
    activeProjectId = proj.id;
    loadActiveProjectIntoUI();
    return { lib: locationLibrary.length, prompt: realisticScenePrompt(proj, 3), locked: document.querySelectorAll('[data-lock-state]').length };
  }, NEW_LOCK);
  assert.equal(kept.lib, 1, 'lokasi tersimpan bertahan setelah muat ulang');
  assert.ok(kept.prompt.startsWith(NEW_LOCK), 'kunci karakter bertahan setelah muat ulang');
  assert.equal(kept.locked, 1, 'status kunci tampil lagi setelah muat ulang');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P12 kunci lolos: kartu Lokasi, kunci karakter dan lokasi (teks identik di salin, Flow, Formula, gambar scene; prompt tangan dan salinan AI), penjaga preset dan kolom, Ubah kunci satu kata, aktivitas ditahan lalu kembali, indikator Langkah 6 dan 7, lokasi tersimpan di proyek lain, backup lama dan baru, muat ulang, 375px.');
} finally {
  await browser.close();
}
