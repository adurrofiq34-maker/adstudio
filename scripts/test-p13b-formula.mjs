// Uji P13b bagian 1 (P8-2 di roadmap, analisis Aksara 7 Des 2026): Template formula viral.
// Lima blok berlabel + Catatan akhir di setiap prompt adegan, saklar per blok untuk semua
// adegan dan per adegan, teks lokasi dan kunci realisme dipindah ke bloknya (tidak dobel),
// mode gambar dulu, dan backup. Bawaan mati, jadi proyek lama tidak berubah.
// Tanpa API Key dan tanpa Flow. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaGrup, bukaLanjutan } from './grup-v4.mjs';

const LABELS = ['01 Global Style:', '02 Camera Movement:', '03 Setting:', '04 Anti-AI:', '05 Camera Instruction:', 'End Note:'];
const HAND = 'only two hands, each with five fingers, correct anatomy, no extra limbs';
const SKIN = 'natural skin texture true to the character reference, keep the natural variation in skin tone, no added blemishes, no smoothing or airbrushed plastic skin';
const STYLE = 'natural lighting, photorealistic';
const IMAGE_FIRST = 'Start from the uploaded scene image as the first frame';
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
      still: proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i)),
      activity: proj.storyboard.map((_, i) => sceneActivityClause(proj, i)),
      background: proj.storyboard.map((_, i) => backgroundLockClause(proj, i))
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

  // ===== Bawaan mati: prompt sama seperti sebelum P13b =====
  const before = await allPrompts();
  const txtBefore = await formulaText();
  assert.equal(await page.evaluate(() => formulaOf(getActiveProject()).on), false, 'template bawaan mati');
  for (const kind of ['copy', 'flow', 'still']) {
    before[kind].forEach((text, i) => LABELS.forEach(label => assert.ok(!text.includes(label), `${kind} adegan ${i + 1} tanpa blok saat mati`)));
  }

  // ===== Langkah 6: nyalakan lewat panel =====
  await page.evaluate(() => goToStep(6));
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await bukaGrup(page, '#formula-panel-6');
  assert.equal(await page.locator('#formula-panel-6 [data-formula-count]').textContent(), 'Mati', 'panel menulis Mati');
  await page.locator('#formula-on').check();
  assert.equal(await page.evaluate(() => getActiveProject().formula.on), true, 'saklar tersimpan di proyek');
  assert.equal(await page.locator('#formula-panel-6 [data-formula-blocks] input').count(), 6, 'enam saklar blok');
  assert.equal(await page.locator('#formula-panel-6 [data-formula-count]').textContent(), '6 dari 6');
  const count = await page.evaluate(() => getActiveProject().storyboard.length);
  assert.equal(await page.locator('[data-formula-chip]').count(), count * 6, 'tombol blok di setiap kartu adegan');
  assert.equal(await page.locator('[data-formula-preview]').count(), count, 'pratinjau prompt lengkap di setiap adegan');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal di 375px saat formula menyala');

  // ===== Semua prompt memuat kelima blok + Catatan akhir, tanpa teks dobel =====
  let p = await allPrompts();
  const txtOn = await formulaText();
  for (let i = 0; i < count; i++) {
    for (const kind of ['copy', 'flow']) {
      const text = p[kind][i];
      LABELS.forEach(label => assert.equal(countOf(text, label), 1, `${kind} adegan ${i + 1}: ${label} sekali`));
      // Urutan blok tetap 01 sampai Catatan akhir.
      const at = LABELS.map(label => text.indexOf(label));
      assert.deepEqual([...at].sort((a, b) => a - b), at, `${kind} adegan ${i + 1}: blok berurutan`);
      // Lokasi dan kunci realisme hanya di dalam bloknya.
      const setting = text.indexOf('03 Setting:');
      const anti = text.indexOf('04 Anti-AI:');
      assert.equal(countOf(text, p.activity[i]), 1, `${kind} adegan ${i + 1}: kalimat lokasi sekali`);
      assert.ok(text.indexOf(p.activity[i]) > setting && text.indexOf(p.activity[i]) < anti, `${kind} adegan ${i + 1}: lokasi di dalam 03 Setting`);
      assert.ok(!text.includes(p.background[i]), `${kind} adegan ${i + 1}: kunci latar lama tidak diulang di luar blok`);
      assert.equal(countOf(text, HAND), 1, `${kind} adegan ${i + 1}: kunci tangan sekali`);
      assert.equal(countOf(text, SKIN), 1, `${kind} adegan ${i + 1}: kunci kulit sekali`);
      assert.ok(text.indexOf(HAND) > anti && text.indexOf(SKIN) > anti, `${kind} adegan ${i + 1}: tangan dan kulit di dalam 04 Anti-AI`);
      assert.equal(countOf(text, STYLE), 1, `${kind} adegan ${i + 1}: gaya foto sekali`);
      assert.ok(text.indexOf(STYLE) > text.indexOf('01 Global Style:'), `${kind} adegan ${i + 1}: gaya foto di dalam 01`);
      assert.ok(!text.includes('9:16 vertical video aesthetic'), `${kind} adegan ${i + 1}: penanda rasio sheet pindah ke 01`);
      assert.equal(countOf(text.toLowerCase(), 'no on-screen text'), 1, `${kind} adegan ${i + 1}: larangan teks layar sekali`);
      assert.ok(txtOn.includes(p.copy[i]), `Prompt Formula .txt memuat prompt berformula adegan ${i + 1}`);
    }
    // Dialog Flow tetap di depan blok.
    assert.ok(p.flow[i].indexOf('saying:') < p.flow[i].indexOf('01 Global Style:'), `flow adegan ${i + 1}: dialog sebelum blok`);
    // Gambar scene (foto diam): tanpa gerak kamera dan tanpa 30fps.
    assert.ok(!p.still[i].includes('02 Camera Movement:') && !p.still[i].includes('30fps'), `gambar scene adegan ${i + 1}: tanpa gerak kamera`);
    ['01 Global Style:', '03 Setting:', '04 Anti-AI:', '05 Camera Instruction:', 'End Note:'].forEach(label =>
      assert.ok(p.still[i].includes(label), `gambar scene adegan ${i + 1}: ${label}`));
  }
  assert.notEqual(txtOn, txtBefore, 'Prompt Formula .txt ikut berubah');
  assert.equal(await page.locator('[data-formula-preview="0"]').textContent(), p.copy[0], 'pratinjau sama dengan prompt yang disalin');

  // ===== Matikan satu blok untuk semua adegan =====
  await page.locator('#formula-block-antiAi').uncheck();
  p = await allPrompts();
  for (let i = 0; i < count; i++) {
    for (const kind of ['copy', 'flow', 'still']) assert.ok(!p[kind][i].includes('04 Anti-AI:'), `${kind} adegan ${i + 1}: 04 hilang`);
    assert.ok(!p.copy[i].includes('micro-expressions'), `adegan ${i + 1}: tambahan Anti-AI hilang`);
    // Kunci P3 tetap ada, sekali, di luar blok.
    assert.equal(countOf(p.copy[i], HAND), 1, `adegan ${i + 1}: kunci tangan P3 tetap ada`);
    assert.equal(countOf(p.copy[i], SKIN), 1, `adegan ${i + 1}: kunci kulit P3 tetap ada`);
    assert.ok(p.copy[i].indexOf(HAND) < p.copy[i].indexOf('01 Global Style:'), `adegan ${i + 1}: kunci tangan kembali ke badan prompt`);
  }
  assert.equal(await page.locator('#formula-panel-6 [data-formula-count]').textContent(), '5 dari 6');
  assert.equal(await page.locator('[data-formula-chip="antiAi"]').count(), 0, 'tombol blok yang mati tidak tampil di kartu adegan');
  await page.locator('#formula-block-antiAi').check();

  await page.locator('#formula-block-setting').uncheck();
  p = await allPrompts();
  for (let i = 0; i < count; i++) {
    assert.ok(!p.copy[i].includes('03 Setting:'), `adegan ${i + 1}: 03 hilang`);
    assert.equal(countOf(p.copy[i], p.activity[i]), 1, `adegan ${i + 1}: kalimat lokasi kembali ke badan prompt`);
    assert.ok(p.copy[i].includes(p.background[i]), `adegan ${i + 1}: kunci latar P13a kembali`);
  }
  await page.locator('#formula-block-setting').check();

  // Catatan akhir mati: larangan teks layar tetap ada sebagai kalimat sendiri.
  await page.locator('#formula-block-endNote').uncheck();
  p = await allPrompts();
  for (let i = 0; i < count; i++) {
    for (const kind of ['copy', 'flow']) {
      assert.ok(!p[kind][i].includes('End Note:'), `${kind} adegan ${i + 1}: Catatan akhir hilang`);
      assert.equal(countOf(p[kind][i].toLowerCase(), 'no on-screen text'), 1, `${kind} adegan ${i + 1}: larangan teks layar tetap sekali`);
    }
  }
  await page.locator('#formula-block-endNote').check();

  // ===== Matikan blok di satu adegan saja =====
  await page.locator('[data-formula-chip="camera"]').first().click();
  assert.equal(await page.locator('[data-formula-chip="camera"]').first().getAttribute('aria-pressed'), 'false', 'tombol blok adegan 01 jadi mati');
  p = await allPrompts();
  assert.ok(!p.copy[0].includes('02 Camera Movement:'), 'adegan 01 tanpa 02');
  assert.ok(!p.flow[0].includes('02 Camera Movement:'), 'flow adegan 01 tanpa 02');
  for (let i = 1; i < count; i++) assert.ok(p.copy[i].includes('02 Camera Movement:'), `adegan ${i + 1} tetap punya 02`);
  assert.deepEqual(await page.evaluate(() => getActiveProject().formula.sceneOff[0]), ['camera'], 'blok mati per adegan tersimpan');

  // ===== Mode gambar dulu =====
  await page.locator('#formula-image-first').check();
  p = await allPrompts();
  p.flow.forEach((text, i) => assert.equal(countOf(text, IMAGE_FIRST), 1, `flow adegan ${i + 1}: kalimat frame awal`));
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('[data-image-first-note="missing"]').count(), count, 'Langkah 7: pengingat buat gambar scene dulu');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 tanpa scroll horizontal di 375px');

  // ===== Backup: formula ikut; backup lama tanpa formula tetap mati =====
  const backup = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    const kept = readBackupProject(raw, 'proj-uji').formula;
    delete raw.formula;
    return { kept, old: readBackupProject(raw, 'proj-lama').formula };
  });
  assert.equal(backup.kept.on, true, 'backup membawa saklar formula');
  assert.equal(backup.kept.imageFirst, true, 'backup membawa mode gambar dulu');
  assert.deepEqual(backup.kept.sceneOff[0], ['camera'], 'backup membawa blok mati per adegan');
  assert.equal(backup.old, undefined, 'backup lama tanpa formula');
  assert.equal(await page.evaluate(() => formulaOf({}).on), false, 'proyek tanpa formula = mati');

  // ===== Matikan lagi: prompt kembali persis seperti semula =====
  await page.evaluate(() => { const proj = getActiveProject(); proj.formula.on = false; proj.formula.imageFirst = false; });
  const after = await allPrompts();
  for (const kind of ['copy', 'flow', 'still']) assert.deepEqual(after[kind], before[kind], `${kind}: kembali sama seperti sebelum formula`);

  // Paling akhir, karena mengosongkan Suasana lagi belum membersihkan teks lama (temuan P13a terpisah).
  await page.evaluate(() => { const proj = getActiveProject(); proj.formula.on = true; proj.formula.sceneOff = []; goToStep(6); });
  // ===== Ubah satu kata di Location Sheet: blok 03 semua adegan lokasi utama ikut =====
  await page.evaluate(() => goToStep(2));
  await bukaGrup(page, '#loc-adv');
  await page.locator('#loc-mood').fill('calm and homey');
  await page.evaluate(() => goToStep(6));
  p = await allPrompts();
  const main = p.activity.map((a, i) => [a, i]).filter(([a]) => a.includes('calm and homey mood')).map(([, i]) => i);
  assert.ok(main.length >= 3, 'suasana baru ikut kalimat lokasi adegan lokasi utama');
  main.forEach(i => assert.ok(p.copy[i].slice(p.copy[i].indexOf('03 Setting:')).includes('calm and homey mood'), `adegan ${i + 1}: suasana baru di 03 Setting`));
  p.copy.forEach((text, i) => assert.equal(countOf(text, p.activity[i]), 1, `adegan ${i + 1}: kalimat lokasi baru sekali`));


  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P13b formula lolos: bawaan mati dan prompt lama utuh, 5 blok + Catatan akhir di salin/Flow/Formula .txt/gambar scene (tanpa gerak kamera), lokasi dan kunci realisme pindah ke 03 dan 04 tanpa dobel, suasana Location Sheet ikut, blok mati di semua adegan (kunci P3 tetap) dan per adegan, mode gambar dulu, backup, 375px.');
} finally {
  await browser.close();
}
