// Uji P4: rentang usia 50+, preset aktivitas baru, dan regenerasi penuh Character Sheet
// saat preset diganti A -> B -> A, termasuk storyboard hasil AI yang menyalin sheet
// dengan sedikit beda (koma). Bug lama: "A trendy, expressive Gen Z ..." tertinggal di
// prompt scene setelah pindah ke preset lain. AI ditiru di halaman, tanpa API sungguhan.
// Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const HANDS = 'only two hands, each with five fingers, correct anatomy, no extra limbs';
const SKIN = 'natural skin texture true to the character reference, keep the natural variation in skin tone, no added blemishes, no smoothing or airbrushed plastic skin';
const count = (text, part) => text.split(part).length - 1;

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

  // Nilai kolom preset masuk ke prompt dalam padanan bahasa Inggrisnya (P5).
  const presets = await page.evaluate(() => CHARACTER_PRESETS.map(p => ({ ...p, hair: CHARACTER_TEXT_EN[p.hair], outfit: CHARACTER_TEXT_EN[p.outfit] })));
  const byId = Object.fromEntries(presets.map(p => [p.id, p]));

  // 1. Preset baru ada, setiap kolomnya terisi dan nilai dropdown-nya benar-benar ada.
  for (const id of ['food-vlogger', 'fitness-creator', 'ibu-lansia-kue']) assert.ok(byId[id], `preset ${id} ada`);
  const optionCheck = await page.evaluate(() => CHARACTER_PRESETS.map(p => ({
    id: p.id,
    missing: [['char-gender', 'gender'], ['char-age', 'age'], ['char-style', 'style'], ['char-skin', 'skin']]
      .filter(([el, key]) => ![...document.getElementById(el).options].some(o => o.value === p[key])).map(([, key]) => key),
    empty: ['label', 'hair', 'outfit', 'bg'].filter(key => !String(p[key] || '').trim())
  })));
  optionCheck.forEach(({ id, missing, empty }) => {
    assert.deepEqual(missing, [], `${id}: nilai dropdown ${missing.join(', ')} tersedia`);
    assert.deepEqual(empty, [], `${id}: kolom ${empty.join(', ')} terisi`);
  });
  const genders = presets.map(p => p.gender);
  assert.ok(genders.filter(g => g === 'Perempuan').length >= 4 && genders.filter(g => g === 'Laki-laki').length >= 4, 'sebaran gender seimbang');

  // 2. Rentang usia 50+ ada dan diterjemahkan dengan sopan, tidak jatuh ke "late 20s".
  const senior = await page.evaluate(() => {
    goToStep(2);
    const option = [...document.getElementById('char-age').options].find(o => o.value === '50+');
    applyCharacterPreset('ibu-lansia-kue');
    const presetSheet = getActiveProject().character.sheet;
    const style = document.getElementById('char-style');
    style.value = 'Gen Z';
    style.dispatchEvent(new Event('change'));
    const genZSheet = getActiveProject().character.sheet;
    return { label: option?.textContent, presetSheet, genZSheet };
  });
  assert.equal(senior.label, '50+ (lansia)', 'opsi 50+ (lansia) tampil');
  assert.ok(senior.presetSheet.includes('in their late 50s to 60s, graceful mature face with natural smile lines'), 'usia 50+ terpetakan');
  assert.ok(!senior.presetSheet.includes('late 20s'), 'usia 50+ tidak jatuh ke late 20s');
  assert.ok(senior.presetSheet.includes('a milk-brown bergo hijab'), 'preset lansia mengisi hijab');
  assert.ok(!senior.genZSheet.includes('Gen Z') && senior.genZSheet.includes('youthful-spirited'), '50+ dengan gaya Gen Z memakai frasa netral');

  // Frasa khas preset lain yang tidak boleh tertinggal di sheet dan prompt scene.
  const PERSONA = { 'Gen Z': 'trendy expressive Gen Z', 'Ibu rumah tangga': 'warm relatable homemaker', 'Profesional': 'smart professional', 'Kasual': 'friendly casual' };
  const leftovers = (text, presetId) => {
    const own = byId[presetId];
    const others = presets.filter(p => p.id !== presetId);
    const found = [];
    others.forEach(p => ['hair', 'outfit'].forEach(key => { if (p[key] !== own[key] && text.includes(p[key])) found.push(p[key]); }));
    Object.entries(PERSONA).forEach(([style, phrase]) => { if (style !== own.style && text.includes(phrase)) found.push(phrase); });
    if (own.style !== 'Gen Z' && text.includes('Gen Z')) found.push('Gen Z');
    return found;
  };

  const switchTo = presetId => page.evaluate(presetId => {
    goToStep(2);
    applyCharacterPreset(presetId);
    goToStep(6);
    const proj = getActiveProject();
    return {
      sheet: proj.character.sheet,
      built: buildEnglishCharacterSheetFromInputs(),
      ethnicity: document.getElementById('char-ethnicity').value,
      stale: proj.storyboardStaleScenes,
      prompts: proj.storyboard.map(s => s.visualPrompt),
      activities: proj.storyboard.map(s => s.activityText),
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s))
    };
  }, presetId);

  const checkState = (label, presetId, s) => {
    const p = byId[presetId];
    assert.equal(s.sheet, s.built, `${label}: sheet dibuat ulang penuh dari kolom`);
    assert.equal(s.ethnicity, 'Indonesian, natural Southeast Asian features', `${label}: kolom etnis kembali ke bawaan`);
    assert.ok(s.sheet.includes(p.hair) && s.sheet.includes(p.outfit), `${label}: sheet memuat rambut dan pakaian preset`);
    assert.deepEqual(leftovers(s.sheet, presetId), [], `${label}: sheet tanpa sisa preset lain`);
    assert.deepEqual(s.stale, [], `${label}: tidak ada scene yang tertinggal`);
    s.prompts.forEach((prompt, i) => {
      assert.ok(prompt.startsWith(s.sheet), `${label}: scene ${i + 1} diawali sheet aktif`);
      assert.equal(count(prompt, s.sheet), 1, `${label}: scene ${i + 1} memuat sheet tepat sekali`);
      assert.deepEqual(leftovers(prompt, presetId), [], `${label}: scene ${i + 1} tanpa sisa preset lain`);
      assert.ok(s.activities[i] && prompt.includes(s.activities[i]), `${label}: scene ${i + 1} memuat aktivitas P2`);
      for (const text of [s.copy[i], s.flow[i]]) {
        assert.ok(text.includes(s.sheet), `${label}: keluaran scene ${i + 1} memuat sheet aktif`);
        assert.equal(count(text, HANDS), 1, `${label}: keluaran scene ${i + 1} memuat kunci tangan P3`);
        assert.equal(count(text, SKIN), 1, `${label}: keluaran scene ${i + 1} memuat kunci kulit P3`);
        assert.deepEqual(leftovers(text, presetId), [], `${label}: keluaran scene ${i + 1} tanpa sisa preset lain`);
      }
    });
  };

  // 3. Jalur tanpa API Key: A -> B -> A.
  await page.evaluate(async () => {
    goToStep(2);
    applyCharacterPreset('mahasiswi-hijab');
    goToStep(6);
    await generateStoryboardFromScript(true);
  });
  for (const [step, id] of [['A', 'mahasiswi-hijab'], ['B', 'fitness-creator'], ['A lagi', 'mahasiswi-hijab']]) {
    checkState(`tanpa API ${step}`, id, await switchTo(id));
  }

  // 4. Jalur AI: storyboard ditulis AI tiruan yang menyalin sheet dengan koma tambahan.
  const ai = await page.evaluate(async () => {
    goToStep(2);
    applyCharacterPreset('cowok-genz');
    const proj = getActiveProject();
    const paraphrased = proj.character.sheet.replace('A trendy expressive Gen Z', 'A trendy, expressive Gen Z');
    const original = window.requestText;
    window.requestText = async () => JSON.stringify({
      scenes: [0, 1, 2, 3].map(i => ({
        visualPrompt: `${paraphrased}, ${sceneActivityClause(proj, i)}, smiling while talking to the camera, vertical 9:16`,
        dialogue: 'Halo semuanya, ini cerita singkat soal produk favoritku.',
        onScreenText: 'Cerita singkat',
        cameraNotes: 'Medium close-up, cahaya alami.',
        handPosition: 'right hand holding the product at chest height, left hand relaxed'
      }))
    });
    apiSettings.deepseek = 'kunci-uji';
    goToStep(6);
    try { await generateStoryboardFromScript(true); }
    finally { apiSettings.deepseek = ''; window.requestText = original; }
    return { sheet: proj.character.sheet, prompts: proj.storyboard.map(s => s.visualPrompt), paraphrased };
  });
  ai.prompts.forEach((prompt, i) => {
    assert.ok(prompt.startsWith(ai.sheet), `AI: scene ${i + 1} dinormalkan ke sheet aktif`);
    assert.ok(!prompt.includes(ai.paraphrased), `AI: scene ${i + 1} tanpa salinan sheet berkoma`);
    assert.ok(prompt.includes('smiling while talking to the camera'), `AI: aksi scene ${i + 1} tetap utuh`);
  });
  for (const [step, id] of [['A', 'cowok-genz'], ['B', 'food-vlogger'], ['C', 'ibu-lansia-kue'], ['A lagi', 'cowok-genz']]) {
    const s = await switchTo(id);
    checkState(`AI ${step}`, id, s);
    s.prompts.forEach((prompt, i) => assert.ok(prompt.includes('smiling while talking to the camera'), `AI ${step}: aksi scene ${i + 1} tetap utuh`));
  }

  // 5. Prompt hasil edit tangan yang tidak lagi diawali blok karakter tidak ditimpa, tapi ditandai.
  const manual = await page.evaluate(() => {
    const proj = getActiveProject();
    const edited = 'Close-up of the product on a wooden table, soft morning light, vertical 9:16';
    proj.storyboard[2].visualPrompt = edited;
    goToStep(2);
    applyCharacterPreset('pekerja-kantor');
    goToStep(6);
    return { edited, prompt: proj.storyboard[2].visualPrompt, stale: proj.storyboardStaleScenes };
  });
  assert.ok(manual.prompt.startsWith(manual.edited.split(',')[0]), 'suntingan tangan scene 3 tetap ada');
  assert.deepEqual(manual.stale, [2], 'scene 3 ditandai masih memakai karakter lama');

  // 6. Proyek lama tanpa catatan sheet storyboard: prompt beda sheet tetap dibereskan.
  const legacy = await page.evaluate(() => {
    goToStep(2);
    applyCharacterPreset('mahasiswi-hijab');
    goToStep(6);
    const proj = getActiveProject();
    const oldSheet = proj.character.sheet;
    applyCharacterPreset('bapak-umkm');
    proj.storyboard.forEach(s => { s.visualPrompt = s.visualPrompt.split(proj.character.sheet).join(oldSheet.replace('A trendy expressive', 'A trendy, expressive')); });
    proj.storyboardSheet = '';
    goToStep(6);
    return { sheet: proj.character.sheet, prompts: proj.storyboard.map(s => s.visualPrompt), stale: proj.storyboardStaleScenes };
  });
  legacy.prompts.forEach((prompt, i) => {
    if (i === 2) return; // scene 3 masih suntingan tangan dari langkah 5
    assert.ok(prompt.startsWith(legacy.sheet), `proyek lama: scene ${i + 1} memakai sheet aktif`);
    assert.ok(!prompt.includes('Gen Z'), `proyek lama: scene ${i + 1} tanpa sisa Gen Z`);
  });

  assert.deepEqual(errors, [], 'tidak ada error JavaScript');
  console.log('Uji preset P4 lolos: usia 50+, 3 preset baru, A -> B -> A tanpa sisa persona (tanpa API dan AI), aktivitas P2 dan kunci P3 tetap.');
} finally {
  await browser.close();
}
