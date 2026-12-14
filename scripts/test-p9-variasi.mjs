// Uji P9 (3 Des 2026): gaya pose, karakter suara, nada per adegan, dan sudut cerita naskah.
// AI dipalsukan, tanpa API sungguhan. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaGrup } from './grup-v4.mjs';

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

  // ===== Gaya pose =====
  await page.evaluate(() => goToStep(2));
  assert.equal(await page.locator('#char-pose-style').inputValue(), 'campuran', 'proyek baru memakai gaya Campuran variatif');
  assert.equal(await page.locator('#char-pose-style option').count(), 6, 'enam gaya pose');
  assert.equal(await page.locator('#char-voice option').count(), 9, 'sembilan pilihan karakter suara');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 tanpa scroll horizontal di 375px');

  const poses = await page.evaluate(() => {
    const out = {};
    for (const style of POSE_STYLES) {
      getActiveProject().character.poseStyle = style.id;
      out[style.id] = buildPosePrompts();
    }
    return out;
  });
  const all = Object.values(poses).flat();
  assert.equal(new Set(all).size, all.length, 'keempat pose berbeda di setiap gaya');
  assert.ok(poses.dinamis[1].includes('walking confidently toward the camera'), 'gaya dinamis: berjalan');
  assert.ok(poses.ekspresif[0].includes('surprised reaction'), 'gaya ekspresif: reaksi kaget');
  assert.ok(poses.lifestyle[0].includes('side profile'), 'gaya lifestyle: profil samping');
  assert.ok(poses.natural[0].includes('looking directly at camera'), 'gaya natural tetap pose bawaan');
  // Scripta adalah aplikasi: pose 03 memegang HP dengan layar menghadap kamera di semua gaya.
  for (const [id, list] of Object.entries(poses)) {
    assert.ok(/smartphone/.test(list[2]) && /screen facing the camera/.test(list[2]), `${id}: pose 03 memegang HP aplikasi`);
  }

  // Proyek lama tanpa poseStyle tetap memakai pose bawaan (foto lama tetap cocok).
  const legacy = await page.evaluate(() => {
    const proj = getActiveProject();
    delete proj.character.poseStyle;
    return resolvePose(POSE_DEFINITIONS[0], proj).promptSuffix === POSE_DEFINITIONS[0].promptSuffix;
  });
  assert.ok(legacy, 'proyek lama tetap pose natural');

  // Barang fisik: produk yang dipegang, bukan HP. Cukup disebut: tangan kosong.
  const kinds = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.character.poseStyle = 'ekspresif';
    const sheet = proj.product.sheet;
    proj.product.kind = 'fisik';
    proj.product.sheet = 'a small glass jar of chili sauce with a red lid';
    const fisik = resolvePose(POSE_DEFINITIONS[2], proj);
    proj.product.kind = 'disebut';
    const disebut = resolvePose(POSE_DEFINITIONS[2], proj);
    proj.product.kind = 'aplikasi';
    proj.product.sheet = sheet;
    return { fisik, disebut };
  });
  assert.ok(kinds.fisik.promptSuffix.includes('front label facing the camera') && !/phone/.test(kinds.fisik.promptSuffix), 'fisik: memegang produk');
  assert.ok(kinds.disebut.promptSuffix.includes('nothing held'), 'disebut: tangan kosong');

  await bukaGrup(page, '#char-adv');
  // 13y-3: kartu pose ada di Cara lanjutan Langkah 2.
  await bukaGrup(page, '#char-result-adv');
  await page.locator('#char-pose-style').selectOption('dinamis');
  assert.equal(await page.evaluate(() => getActiveProject().character.poseStyle), 'dinamis', 'gaya pose tersimpan');
  assert.ok(await page.locator('#character-poses-grid').getByText('02. Berjalan sudut rendah').first().isVisible(), 'label kartu pose ikut gaya');

  // ===== Karakter suara =====
  const voiceDesc = await page.locator('#char-voice-desc').textContent();
  assert.ok(voiceDesc.includes('santai gaul'), `ikut format Ulasan gaya kreator = santai gaul: ${voiceDesc}`);
  await page.evaluate(() => { document.getElementById('cast-voice-adv').open = true; });
  await page.locator('#char-voice').selectOption('dramatis');
  const flow = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.flow = undefined;
    return proj.storyboard.map(scene => buildFlowPrompt(proj, scene));
  });
  flow.forEach((prompt, i) => assert.ok(prompt.includes('expressive storyteller voice'), `Flow scene ${i + 1} membawa karakter suara`));
  assert.ok(flow[0].includes('confiding tone'), 'Scripta scene 1 nada curhat');
  assert.ok(flow[3].includes('call-to-action energy'), 'Scripta scene 4 nada ajakan');
  assert.ok(!flow.some(prompt => /calm natural pace/.test(prompt)), 'tidak ada arahan suara tenang bawaan');

  // ===== Nada per adegan di Langkah 6 =====
  await page.evaluate(() => goToStep(6));
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(1).click();
  const toneSelect = page.locator('select[aria-label="Nada bicara scene 2"]');
  assert.ok(await toneSelect.isVisible(), 'pilihan nada tampil di HP');
  assert.equal(await toneSelect.inputValue(), 'antusias', 'nada Scripta scene 2 tampil');
  await toneSelect.selectOption('berbisik');
  const whisper = await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[1]));
  assert.ok(whisper.includes('half-whisper'), 'nada pilihan masuk ke prompt Flow');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal di 375px');

  // Storyboard AI: toneId dibaca, id asing diganti arc bawaan; aturan variasi visual dikirim.
  const board = await page.evaluate(async () => {
    const proj = getActiveProject();
    apiSettings.deepseek = 'uji';
    let system = '';
    requestText = async (sys) => {
      system = sys;
      return JSON.stringify({ scenes: [0, 1, 2, 3].map(i => ({ visualPrompt: 'a person', dialogue: 'halo', onScreenText: 'teks', cameraNotes: 'catatan', handPosition: 'both hands relaxed below the frame', toneId: i === 0 ? 'kaget' : 'asing' })) });
    };
    await buildStoryboardFor(proj);
    return { system, tones: proj.storyboard.map(s => s.toneId) };
  });
  assert.ok(board.system.includes('"toneId"') && board.system.includes('Variasi visual'), 'sutradara diminta nada dan variasi visual');
  assert.ok(board.system.includes('Gaya pose karakter'), 'gaya pose dikirim ke sutradara');
  assert.equal(board.tones[0], 'kaget', 'toneId dari AI dipakai');
  assert.ok(board.tones.slice(1).every(id => id && id !== 'asing'), 'toneId asing diganti arc bawaan');

  // ===== Sudut cerita naskah =====
  await page.evaluate(() => goToStep(5));
  assert.equal(await page.locator('#script-angle').inputValue(), 'acak', 'bawaan sudut acak');
  assert.ok(await noHorizontalScroll(), 'Langkah 5 tanpa scroll horizontal di 375px');
  const angles = await page.evaluate(async () => {
    const proj = getActiveProject();
    const seen = [];
    requestText = async (sys) => { seen.push(sys); return 'Satu dua tiga.'; };
    const used = [];
    for (let i = 0; i < 12; i++) { await writeScriptFor(proj, true); used.push(proj.scriptAngleUsed); }
    return { used, first: seen[0] };
  });
  angles.used.forEach((id, i) => { if (i) assert.notEqual(id, angles.used[i - 1], `tulis ulang ${i + 1} memakai sudut lain`); });
  assert.ok(new Set(angles.used).size >= 4, `sudut bervariasi: ${angles.used.join(', ')}`);
  assert.ok(angles.first.includes('Sudut cerita wajib') && angles.first.includes('Hai guys'), 'aturan sudut dan larangan sapaan klise');

  await page.locator('#script-angle').selectOption('mitos');
  const fixed = await page.evaluate(() => scriptPromptsFor(getActiveProject()).systemPrompt);
  assert.ok(fixed.includes('Mitos lawan fakta'), 'sudut pilihan dipakai');
  assert.ok((await page.locator('#script-angle-desc').textContent()).includes('anggapan umum'), 'keterangan sudut tampil');

  // Sudut hitung-hitungan tidak dipilih bila harga kosong.
  const noPrice = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.scriptAngle = 'acak';
    proj.product.price = '';
    return Array.from({ length: 60 }, () => pickScriptAngle(proj).id);
  });
  assert.ok(!noPrice.includes('hitung'), 'tanpa harga, sudut hitung-hitungan dilewati');

  // Setiap format punya arahan naskah dan suara bawaan.
  const formats = await page.evaluate(() => FORMAT_MODES.map(mode => ({ id: mode.id, hint: Boolean(mode.scriptHint), voice: VOICE_PROFILES.some(v => v.id === mode.voice) })));
  formats.forEach(f => assert.ok(f.hint && f.voice, `${f.id}: arahan naskah dan suara bawaan`));

  // ===== Backup =====
  const back = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.scriptAngle = 'plot';
    return readBackupProject(JSON.parse(JSON.stringify(proj)), 'p9');
  });
  assert.equal(back.character.poseStyle, 'dinamis', 'gaya pose lolos backup');
  assert.equal(back.character.voice, 'dramatis', 'karakter suara lolos backup');
  assert.equal(back.scriptAngle, 'plot', 'sudut cerita lolos backup');
  assert.equal(back.storyboard[0].toneId, 'kaget', 'nada adegan lolos backup');
  const formula = await page.evaluate(() => {
    let text = '';
    const orig = URL.createObjectURL;
    URL.createObjectURL = blob => { blob.text().then(t => { text = t; }); return 'blob:x'; };
    downloadPromptFormulaTxt();
    URL.createObjectURL = orig;
    return new Promise(r => setTimeout(() => r(text), 50));
  });
  assert.ok(formula.includes('Karakter suara: Dramatis pencerita') && formula.includes('Nada bicara: Kaget atau heboh'), 'Prompt Formula memuat suara dan nada');
  assert.ok(!/\u2014/.test(formula), 'Prompt Formula tanpa em dash');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P9 lolos: 6 gaya pose (semua jenis produk, proyek lama tetap), 9 karakter suara, nada per adegan (Langkah 6, Flow, Formula), sudut cerita acak tanpa berulang, arahan naskah tiap format, backup, 375px.');
} finally {
  await browser.close();
}
