// Uji P2 (peninjauan 1 Des 2026): aktivitas atau lokasi per scene, tanpa "sitting at a wooden desk"
// yang tertanam di blok karakter. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const DESK = 'sitting at a wooden desk';
const WALK = 'walking casually along a quiet tree-lined sidewalk';
const GYM = 'taking a short break between sets in a bright, clean gym';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, acceptDownloads: true });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = pathToFileURL(resolve('dist/studio/index.html')).href;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);

  const state = () => page.evaluate(() => {
    const proj = getActiveProject();
    return {
      sheet: proj.character.sheet,
      activities: [0, 1, 2, 3].map(i => sceneActivityId(proj, i)),
      prompts: proj.storyboard.map(s => s.visualPrompt),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s))
    };
  });

  // 1. Proyek contoh: blok karakter tanpa lokasi, aktivitas bervariasi, tanpa "sitting at a wooden desk".
  let s = await state();
  assert.ok(!s.sheet.includes(DESK) && !s.sheet.includes('set in'), 'sheet contoh tanpa lokasi tertanam');
  // 13y-1 (K3): Scripta tetap di meja kerjanya, tanpa trotoar. Adegan 2 dipindah ke Jalan santai di
  // sini supaya aktivitas jalan tetap teruji.
  assert.deepEqual(s.activities, ['duduk', 'latar', 'latar', 'latar'], 'contoh Scripta di lokasi utama');
  await page.evaluate(() => setSceneActivity(1, 'jalan-santai'));
  s = await state();
  s.prompts.forEach((p, i) => assert.ok(!p.includes(DESK), `prompt contoh scene ${i + 1} tanpa "${DESK}"`));
  assert.ok(s.prompts[0].includes('sitting at a desk, set in'), 'scene 1 contoh duduk di meja');
  assert.ok(s.prompts[1].includes(WALK), 'scene 2 contoh jalan santai');
  assert.ok(!(await page.evaluate(() => buildEnglishCharacterSheetFromInputs())).includes('set in'), 'pembangun sheet tanpa latar');
  const posePrompts = await page.evaluate(() => buildManualPosePrompts());
  assert.ok(posePrompts.every(p => p.includes('Setting: a warm wooden work desk')), 'foto pose tetap membawa latar favorit');

  // 2. Pilih Jalan santai untuk Scene 1 lewat menu di Langkah 6.
  await page.evaluate(() => goToStep(6));
  assert.equal(await page.locator('#storyboard-film-sheet select[data-activity-select]').count(), 4, 'menu aktivitas di keempat scene');
  assert.ok(await page.locator('#step-6').getByText('bisa kamu edit langsung', { exact: false }).isVisible(), 'petunjuk edit manual tampil');
  const before = await state();
  await page.getByRole('combobox', { name: 'Aktivitas atau lokasi scene 1' }).selectOption('jalan-santai');
  s = await state();
  assert.ok(s.prompts[0].includes(WALK), 'scene 1 memuat aktivitas jalan');
  assert.ok(!s.prompts[0].includes(DESK) && !s.prompts[0].includes('sitting at a desk'), 'scene 1 tanpa duduk di meja');
  assert.ok(s.prompts[0].includes('beside a blank laptop screen'), 'aksi scene 1 tetap utuh');
  assert.equal(s.prompts[1], before.prompts[1], 'scene 2 tidak ikut berubah');
  assert.equal(await page.getByRole('textbox', { name: 'Prompt visual scene 1' }).inputValue(), s.prompts[0], 'kotak prompt di layar ikut berubah');

  // 3. Aktivitas berbeda per scene.
  await page.evaluate(() => { setSceneActivity(2, 'gym'); setSceneActivity(3, 'masak'); });
  s = await state();
  assert.deepEqual(s.activities, ['jalan-santai', 'jalan-santai', 'gym', 'masak']);
  assert.ok(s.prompts[2].includes(GYM) && s.prompts[3].includes('cooking at a home kitchen counter'), 'scene 3 dan 4 punya aktivitas sendiri');
  assert.ok(!s.prompts[2].includes('set in a warm wooden work desk'), 'kalimat latar lama ditukar, bukan ditumpuk');

  // 4. Langkah 7 dan Prompt Formula mencerminkan pilihan.
  await page.evaluate(() => goToStep(7));
  s = await state();
  assert.ok(s.flow[0].includes(WALK) && s.flow[2].includes(GYM), 'prompt gabungan Langkah 7 ikut aktivitas');
  await page.evaluate(() => goToStep(6));
  const download = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadPromptFormulaTxt())]).then(([item]) => item);
  const formula = await readFile(await download.path(), 'utf8');
  assert.ok(formula.includes(WALK) && formula.includes(GYM), 'Prompt Formula .txt ikut aktivitas');

  // 5. Susun ulang (tanpa kunci API) mempertahankan pilihan aktivitas.
  await page.evaluate(() => generateStoryboardFromScript(true));
  s = await state();
  assert.deepEqual(s.activities, ['jalan-santai', 'jalan-santai', 'gym', 'masak'], 'pilihan aktivitas bertahan');
  assert.ok(s.prompts[0].includes(WALK) && s.prompts[2].includes(GYM), 'storyboard baru memakai aktivitas terpilih');
  s.prompts.forEach((p, i) => assert.ok(p.includes(s.sheet), `scene ${i + 1} tetap memuat Character Sheet`));

  // 6. Latar favorit hanya memengaruhi scene "Ikuti latar favorit".
  await page.evaluate(() => setSceneActivity(1, 'latar'));
  await page.evaluate(() => {
    goToStep(2);
    const bg = document.getElementById('char-bg');
    bg.value = 'Teras rumah dengan tanaman hijau';
    bg.dispatchEvent(new Event('input', { bubbles: true }));
    goToStep(6);
  });
  s = await state();
  assert.ok(s.prompts[1].includes('set in Teras rumah dengan tanaman hijau'), 'scene latar mengikuti latar favorit baru');
  assert.ok(!s.prompts[1].includes('set in a warm wooden work desk'), 'latar lama hilang dari scene latar');
  assert.ok(s.prompts[0].includes(WALK) && !s.prompts[0].includes('Teras rumah'), 'scene jalan santai tidak ikut latar');
  assert.ok(!s.sheet.includes('Teras rumah'), 'latar tidak masuk blok karakter');

  // 7. Prompt yang diedit manual: aktivitas baru tetap masuk tanpa error, dan ada peringatan.
  await page.evaluate(() => {
    const proj = getActiveProject();
    proj.storyboard[3].visualPrompt = 'Close-up of the creator laughing, vertical 9:16';
    saveToStorage();
    renderStoryboard();
  });
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(3).click();
  await page.getByRole('combobox', { name: 'Aktivitas atau lokasi scene 4' }).selectOption('gym');
  s = await state();
  assert.ok(s.prompts[3].startsWith(GYM) && s.prompts[3].includes('creator laughing'), 'aktivitas disisipkan di prompt manual');
  assert.ok(await page.locator('#toast-container').getByText('sudah kamu edit', { exact: false }).isVisible(), 'pengguna diberi tahu');

  // 8. Tersimpan setelah muat ulang.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  s = await state();
  assert.deepEqual(s.activities, ['jalan-santai', 'latar', 'gym', 'gym'], 'aktivitas tersimpan');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'tanpa scroll horizontal');
  await page.evaluate(() => goToStep(6));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'tanpa scroll horizontal di Langkah 6');

  // 9. Jalur AI tiruan: kalimat aktivitas dikirim ke AI dan dipasang bila AI melewatkannya.
  let userQuery = '';
  await page.route('https://api.deepseek.com/chat/completions', route => {
    const body = JSON.parse(route.request().postData());
    userQuery = body.messages.map(m => m.content).join('\n');
    const sheet = body.messages.at(-1).content.match(/Character Sheet \(wajib dipakai di setiap visualPrompt\): (.*)/)[1];
    const scenes = [1, 2, 3, 4].map(n => ({ visualPrompt: `${sheet}, scene ${n} action, vertical 9:16`, dialogue: `Dialog ${n}`, onScreenText: `Teks ${n}`, cameraNotes: `Catatan ${n}` }));
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ scenes }) } }] }) });
  });
  await page.evaluate(() => { apiSettings.deepseek = 'kunci-uji-lokal'; apiSettings.textProvider = 'deepseek'; return generateStoryboardFromScript(true); });
  await page.unroute('https://api.deepseek.com/chat/completions');
  assert.ok(userQuery.includes(`- Scene 1: ${WALK}`) && userQuery.includes(`- Scene 3: ${GYM}`), 'aktivitas per scene dikirim ke AI');
  s = await state();
  assert.ok(s.prompts[0].includes(`${s.sheet}, ${WALK}`) && s.prompts[2].includes(GYM), 'aktivitas dipasang di hasil AI');
  assert.ok(s.prompts[1].includes('set in Teras rumah'), 'scene latar di hasil AI');
  await page.evaluate(() => { apiSettings.deepseek = ''; });

  // 10. Proyek lama: sheet Scripta lama dan sheet berformat "set in ..." dimigrasi.
  await page.evaluate(() => {
    const proj = getActiveProject();
    const old = createDefaultScriptaProject();
    proj.character = { ...old.character, sheet: SCRIPTA_LEGACY_SHEET };
    proj.storyboard = old.storyboard.map(scene => ({
      ...scene,
      visualPrompt: scene.visualPrompt.replace(SCRIPTA_DEFAULT_SHEET, SCRIPTA_LEGACY_SHEET).replace(scene.activityText + ', ', ''),
      activityText: undefined
    }));
    delete proj.storyboardSheet;
    delete proj.sceneActivities;
    saveToStorage();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  await page.evaluate(() => goToStep(6));
  s = await state();
  assert.equal(s.sheet, await page.evaluate(() => SCRIPTA_DEFAULT_SHEET), 'sheet Scripta lama dimigrasi');
  s.prompts.forEach((p, i) => {
    assert.ok(!p.includes(DESK), `proyek lama scene ${i + 1} tanpa "${DESK}"`);
    assert.ok(p.includes('set in a warm wooden work desk'), `proyek lama scene ${i + 1} tetap punya latar`);
  });

  const builderSheet = await page.evaluate(() => {
    const character = { bg: 'Dapur rumah minimalis', sheet: 'A friendly casual Indonesian woman in their 30s, warm tan brown skin, hair/headwear: Hijab, wearing Gamis, set in Dapur rumah minimalis, natural lighting, photorealistic, shot on 35mm lens, authentic candid look' };
    migrateCharacterSheet(character);
    return character.sheet;
  });
  assert.ok(!builderSheet.includes('set in') && builderSheet.includes('wearing Gamis, natural lighting'), 'sheet format lama dibuang latarnya');
  const customSheet = await page.evaluate(() => {
    const character = { bg: 'Kafe', sheet: 'My own custom sheet, set in a cafe' };
    migrateCharacterSheet(character);
    return character.sheet;
  });
  assert.equal(customSheet, 'My own custom sheet, set in a cafe', 'sheet tulisan sendiri tidak disentuh');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-scene-activity: lulus');
} finally {
  await browser.close();
}
