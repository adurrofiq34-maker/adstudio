// Uji P7b bagian dialog: Tokoh 2 di Langkah 2 (tab, kunci, foto, kemiripan), storyboard
// dua orang (cadangan dan AI tiruan, pembicara tidak bisa tertukar), keluaran prompt
// (salin, Flow, Formula, gambar scene) dengan dua Character Sheet tepat sekali dan posisi
// kiri kanan tetap, Langkah 7 (nama Flow, foto, ZIP), caption, backup, duplikat,
// multi-format, dan ganti pemeran. Tanpa API Key dan tanpa Flow. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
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
  const originalId = await page.evaluate(() => activeProjectId);
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const lastToast = () => page.evaluate(() => document.getElementById('toast-container').lastElementChild?.textContent || '');
  const pick = (name, value) => page.locator(`label:has(input[name="${name}"][value="${value}"])`).click();
  const smallTargets = selector => page.evaluate(sel => [...document.querySelectorAll(sel)]
    .filter(el => el.getClientRects().length)
    .map(el => ({ id: el.id || el.textContent.trim().slice(0, 30), h: el.getBoundingClientRect().height }))
    .filter(item => item.h < 44), selector);
  const outputs = () => page.evaluate(() => {
    const proj = getActiveProject();
    let copied = '';
    const original = copyTextValue;
    copyTextValue = text => { copied = text; };
    copyAllPrompts();
    copyTextValue = original;
    return {
      sheetA: castSheetOf(proj, 'a'),
      sheetB: castSheetOf(proj, 'b'),
      tagA: speakerTag(proj, 'a'),
      tagB: speakerTag(proj, 'b'),
      voiceA: castVoiceEnglish(proj, 'a'),
      voiceB: castVoiceEnglish(proj, 'b'),
      flowName: ensureFlowState(proj).charName,
      flowNameB: ensureFlowState(proj).charNameB,
      lines: proj.storyboard.map(scene => scene.lines),
      hands: proj.storyboard.map(scene => scene.handPosition),
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(scene => buildFlowPrompt(proj, scene)),
      still: proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i)),
      voice: proj.storyboard.map((scene, i) => voiceDirection(proj, scene, i)),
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

  // ===== Langkah 2: tab Tokoh 2 =====
  await page.evaluate(() => goToStep(2));
  await pick('cast-mode', 'duo');
  await page.waitForFunction(() => getActiveProject().cast?.mode === 'duo');
  const outfitA = await page.locator('#char-outfit').inputValue();
  await pick('cast-slot', 'b');
  await page.waitForFunction(() => editSlot() === 'b');
  assert.equal(await page.locator('#char-gender').inputValue(), 'Laki-laki', 'formulir menampilkan Tokoh 2');
  assert.notEqual(await page.locator('#char-outfit').inputValue(), outfitA, 'pakaian Tokoh 2 berbeda');
  assert.equal(await page.locator('#location-card').isVisible(), false, 'lokasi hanya diatur di tab Tokoh 1');
  assert.equal(await page.locator('#location-shared-note').isVisible(), true, 'catatan lokasi bersama tampil');
  assert.equal(await page.locator('#char-pose-style-wrap').isVisible(), false, 'gaya pose hanya untuk Tokoh 1');
  assert.equal(await page.locator('#char-form-title').textContent(), 'Wajah dan penampilan Tokoh 2', 'judul formulir Tokoh 2');
  assert.equal(await page.locator('#character-sheet-title').textContent(), 'Deskripsi Tokoh 2 (teks, bahasa Inggris)', 'judul deskripsi teks Tokoh 2 (13y-1: nama dipisah dari gambar Sheet)');
  assert.equal(await page.locator('#character-poses-grid > *').count(), 2, 'Tokoh 2 cukup 2 pose');
  assert.equal(await page.locator('#btn-generate-char-label').textContent(), 'Buat 2 pose Tokoh 2 dengan Gemini (sekitar US$0,13)', 'tombol buat Tokoh 2');
  assert.ok((await page.locator('#char-voice-desc').textContent()).includes('Tokoh 2 mengikuti skenario wawancara atau tanya jawab'), 'suara Tokoh 2 mengikuti skenario');
  const manualB = await page.evaluate(() => ({ list: buildManualPosePrompts(), sheet: getActiveProject().character2.sheet }));
  assert.equal(manualB.list.length, 2, 'prompt pose manual Tokoh 2 ada 2');
  assert.ok(manualB.list.every(text => text.includes(manualB.sheet)), 'prompt pose Tokoh 2 memakai sheet Tokoh 2');
  assert.ok(manualB.list.every(text => !text.includes('attached product photo')), 'Tokoh 2 tidak memegang produk');
  assert.deepEqual(await smallTargets('#cast-card .mode-tabs label, #cast-card select, #cast-card input[type="text"]'), [], 'target sentuh kartu Pemeran minimal 44px');
  assert.ok(await noHorizontalScroll(), 'tab Tokoh 2 tanpa scroll horizontal di 375px');

  // Kemiripan: jenis kelamin dan pakaian sama memunculkan peringatan.
  await page.locator('#char-gender').selectOption('Perempuan');
  await page.locator('#char-outfit').fill(outfitA);
  assert.equal(await page.locator('#cast-similar-warn').isVisible(), true, 'peringatan tokoh terlalu mirip');
  assert.ok((await page.locator('#cast-similar-warn').textContent()).includes('terlalu mirip'), 'isi peringatan kemiripan');
  await page.evaluate(() => applyCharacterPreset('cowok-genz'));
  assert.equal(await page.locator('#cast-similar-warn').isVisible(), false, 'peringatan hilang setelah dibedakan');
  const characterA = await page.evaluate(() => JSON.stringify(getActiveProject().character));

  // Kunci Tokoh 2 terpisah dari Tokoh 1.
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await page.locator('#character-lock-row').getByRole('button', { name: 'Kunci Tokoh 2' }).click();
  assert.equal(await page.locator('[data-lock-state="character"]').textContent(), 'Tokoh 2 terkunci', 'Tokoh 2 terkunci');
  assert.equal(await page.locator('#char-outfit').isDisabled(), true, 'kolom Tokoh 2 terkunci');
  const lockB = await page.evaluate(() => getActiveProject().locks.character2);
  assert.equal(lockB, await page.evaluate(() => getActiveProject().character2.sheet), 'kunci Tokoh 2 berisi sheet Tokoh 2');
  await pick('cast-slot', 'a');
  assert.equal(await page.locator('#char-outfit').isDisabled(), false, 'Tokoh 1 tetap bisa diubah');
  assert.equal(await page.locator('#character-lock-row').getByRole('button', { name: 'Kunci Tokoh 1' }).count(), 1, 'tombol kunci Tokoh 1 terpisah');
  assert.equal(await page.evaluate(() => getActiveProject().locks.character), '', 'Tokoh 1 belum terkunci');

  // Foto Tokoh 2 (unggah manual) disimpan terpisah dari foto Tokoh 1.
  await pick('cast-slot', 'b');
  await pick('character-mode', 'manual');
  assert.equal(await page.evaluate(() => getActiveProject().character.mode || 'gemini'), 'gemini', 'mode foto Tokoh 1 tidak ikut berubah');
  // P13f: Tokoh 2 masih terkunci, jadi unggah ditolak dengan alasan. Buka kunci, unggah, kunci lagi.
  await page.locator('#character-poses-grid').getByRole('button', { name: 'Unggah foto' }).first().click({ force: true });
  assert.ok((await page.locator('#pose-lock-reason').textContent()).startsWith('Tokoh terkunci, klik Ubah kunci dulu'), 'unggah saat terkunci memberi alasan');
  await page.locator('#character-lock-row').getByRole('button', { name: 'Ubah kunci' }).click();
  for (const [index, id] of [[0, 'closeup'], [1, 'medium']]) {
    await page.locator(`#manual-pose-${index}`).setInputFiles({ name: `${id}.png`, mimeType: 'image/png', buffer: PNG });
    await page.waitForFunction(pose => (getActiveProject().character2.images || []).some(img => img.id === pose && img.dataUrl), id);
  }
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await page.locator('#character-lock-row').getByRole('button', { name: 'Kunci Tokoh 2' }).click();
  assert.equal(await page.evaluate(() => getActiveProject().locks.character2), lockB, 'kunci Tokoh 2 kembali sama');
  assert.equal(await page.evaluate(() => JSON.stringify(getActiveProject().character)), characterA, 'Tokoh 1 tidak tersentuh oleh Tokoh 2');
  await pick('cast-slot', 'a');

  // ===== Langkah 5 dan 6: contoh dialog lalu storyboard cadangan =====
  await page.evaluate(() => goToStep(5));
  await page.locator('#btn-duo-sample').click();
  await page.evaluate(() => proceedToStoryboard());
  await page.waitForFunction(() => getActiveProject().storyboardCast === 'duo' && getActiveProject().storyboard.length === 4);
  const expectedLines = await page.evaluate(() => parseDuoScript(getActiveProject(), getActiveProject().script).blocks);
  let out = await outputs();
  assert.deepEqual(out.lines, expectedLines, 'baris dialog tiap adegan persis dari naskah');
  assert.ok(out.lines.every(lines => lines[0].speaker === 'b' && lines[1].speaker === 'a'), 'urutan pembicara tetap');
  assert.equal(await page.locator('[data-duo-lines]').count(), 4, 'dialog dua orang tampil per adegan');
  assert.ok((await page.locator('#storyboard-intro').textContent()).includes('Rina (kiri) dan Dimas (kanan)'), 'pengantar storyboard menyebut posisi');
  assert.deepEqual(await smallTargets('.film-scene.is-active [data-duo-lines] select'), [], 'pemilih pembicara minimal 44px');
  assert.ok((await page.locator('[data-realism-note="0"]').textContent()).includes('Two people in the same frame.'), 'catatan kunci menyebut blok dua orang');
  assert.ok(await noHorizontalScroll(), 'storyboard dua orang tanpa scroll horizontal');

  const checkOutputs = (o, label) => {
    o.copy.forEach((prompt, i) => {
      assert.ok(prompt.startsWith(`Two people in the same frame. On the left: ${o.sheetA}. On the right: ${o.sheetB}. `), `${label} scene ${i + 1}: blok pemeran di awal`);
      assert.equal(countOf(prompt, o.sheetA), 1, `${label} scene ${i + 1}: sheet Tokoh 1 tepat sekali`);
      assert.equal(countOf(prompt, o.sheetB), 1, `${label} scene ${i + 1}: sheet Tokoh 2 tepat sekali`);
      assert.ok(prompt.includes('each person has only two hands with five fingers each'), `${label} scene ${i + 1}: penjaga tangan dua orang`);
      assert.ok(!prompt.includes('only two hands, each with five fingers'), `${label} scene ${i + 1}: tanpa penjaga tangan satu orang`);
      assert.ok(prompt.includes('the person on the left stays on the left and the person on the right stays on the right'), `${label} scene ${i + 1}: posisi kiri kanan dikunci`);
      assert.ok(prompt.includes('both people keep the same outfits and hairstyles'), `${label} scene ${i + 1}: tampilan kedua tokoh dikunci`);
      assert.ok(!prompt.includes('\u2014'), `${label} scene ${i + 1}: tanpa em dash`);
    });
    o.flow.forEach((prompt, i) => {
      const lines = o.lines[i];
      assert.ok(prompt.startsWith(`@${o.flowName} on the left and @${o.flowNameB} on the right. Two people in the same frame.`), `${label} Flow ${i + 1}: dua nama Flow dan posisi`);
      assert.equal(countOf(prompt, o.sheetA), 1, `${label} Flow ${i + 1}: sheet Tokoh 1 tepat sekali`);
      assert.equal(countOf(prompt, o.sheetB), 1, `${label} Flow ${i + 1}: sheet Tokoh 2 tepat sekali`);
      lines.forEach((line, li) => {
        const tag = line.speaker === 'a' ? o.tagA : o.tagB;
        const voice = line.speaker === 'a' ? o.voiceA : o.voiceB;
        assert.ok(prompt.includes(`${li + 1}) ${tag} ${li === 0 ? 'says' : 'replies'} in natural Indonesian with ${voice}: "${line.text.replace(/"/g, "'")}"`), `${label} Flow ${i + 1}: baris ${li + 1} dengan pembicara, posisi, dan suaranya`);
      });
      assert.ok(prompt.includes('Only the person speaking moves their lips'), `${label} Flow ${i + 1}: hanya yang bicara menggerakkan bibir`);
      assert.ok(prompt.endsWith('No on-screen text, no subtitles.'), `${label} Flow ${i + 1}: tanpa teks layar`);
    });
    o.voice.forEach(text => assert.ok(text.startsWith('Rina: ') && text.includes('; Dimas: '), `${label}: suara per tokoh`));
  };
  checkOutputs(out, 'cadangan');
  assert.ok(out.tagA.startsWith('the woman on the left') && out.tagB.startsWith('the man on the right'), 'penanda pembicara memakai jenis kelamin dan posisi');
  assert.ok(out.hands[2].startsWith('the person on the left: right hand holding') && !out.hands[2].split('the person on the right:')[1].includes('holding'), 'produk hanya dipegang Tokoh 1');
  assert.ok(out.still.every(text => text.includes('Two people in one frame') && text.includes('The person on the right is the exact same person as in the right person reference photo')), 'gambar scene memakai foto acuan Tokoh 2 di kanan');
  assert.ok(out.copied.includes('DIALOG:\nDimas (kanan): ') && out.copied.includes('\nRina (kiri): '), 'salin semua memuat dialog per pembicara');
  const parts = await page.evaluate(() => {
    const proj = getActiveProject();
    const refs = sceneReferenceImages(proj);
    return { a: refs.character.length, b: refs.character2.length };
  });
  assert.deepEqual(parts, { a: 0, b: 1 }, 'satu foto wajah per tokoh untuk gambar scene');

  // Pembicara yang tertukar bisa dibetulkan langsung di Langkah 6 dan ikut ke Flow.
  await page.locator('[data-duo-lines="0"] select').first().selectOption('a');
  let swapped = await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]));
  assert.ok(swapped.includes(`1) ${out.tagA} says`), 'baris 1 pindah ke Tokoh 1 di prompt Flow');
  assert.ok(swapped.includes(`2) ${out.tagA} continues`), 'baris lanjutan pembicara yang sama');
  assert.ok((await lastToast()).includes('sekarang diucapkan Rina'), 'toast ganti pembicara');
  await page.locator('[data-duo-lines="0"] select').first().selectOption('b');
  assert.deepEqual((await outputs()).lines, expectedLines, 'pembicara dikembalikan');

  // Prompt Formula.
  const formula = await formulaText();
  for (const part of ['--- PEMERAN (DUA ORANG, POSISI TETAP) ---', 'Skenario: Wawancara atau tanya jawab', `Tokoh 1, kiri, memegang produk: Rina (@${out.flowName} di Flow)`, `Tokoh 2, kanan: Dimas (@${out.flowNameB} di Flow)`, 'Dialog (Indonesia, urut):\nDimas (kanan): ', 'Nada percakapan:', '2 giliran']) {
    assert.ok(formula.includes(part), `Prompt Formula memuat: ${part}`);
  }
  assert.ok(!formula.includes('--- CHARACTER SHEET (KUNCI KONSISTENSI) ---'), 'Formula dua orang tanpa bagian karakter tunggal');

  // ===== Langkah 7 =====
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('#flow-char-name-b-wrap').isVisible(), true, 'kolom nama Tokoh 2 di Flow tampil');
  assert.equal(await page.locator('#flow-char-name-b').inputValue(), 'dimas_scripta', 'nama Flow Tokoh 2 bawaan');
  assert.equal(await page.locator('#flow-duo-register-step').isVisible(), true, 'langkah daftar Tokoh 2 tampil');
  assert.equal(await page.locator('#flow-register-title').textContent(), '3. Daftarkan kedua tokoh di Flow', 'judul daftar kedua tokoh');
  assert.equal(await page.locator('[data-flow-cast="b"] img').count(), 2, 'foto Tokoh 2 tampil di Langkah 7');
  assert.ok((await page.locator('#flow-scenes').textContent()).includes(`@${out.flowName} dan @dimas_scripta ada di prompt`), 'pengingat menyebut kedua nama Flow');
  const zipNames = await page.evaluate(() => flowDownloadFiles(getActiveProject()).map(file => file.name));
  assert.ok(zipNames.includes('dimas_scripta-01-closeup.jpg') && zipNames.includes('dimas_scripta-02-medium.jpg'), `ZIP memuat foto Tokoh 2: ${zipNames.join(', ')}`);
  await page.locator('#flow-char-name-b').fill(out.flowName);
  assert.equal(await page.evaluate(() => ensureFlowState(getActiveProject()).charNameB), 'dimas_scripta', 'nama Flow Tokoh 2 tidak boleh sama dengan Tokoh 1');
  await page.locator('#flow-char-name-b').fill('Bayu Scripta');
  assert.ok((await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]))).startsWith(`@${out.flowName} on the left and @bayu_scripta on the right.`), 'nama Flow Tokoh 2 baru dipakai prompt');
  assert.deepEqual(await smallTargets('#flow-char-name-b-wrap button, #flow-char-name-b'), [], 'target sentuh nama Tokoh 2 minimal 44px');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 dua orang tanpa scroll horizontal');

  // Caption cadangan tanpa label nama.
  const caption = await page.evaluate(() => fallbackCaptionFor(getActiveProject()).text);
  assert.ok(!caption.includes('Rina:') && !caption.includes('Dimas:'), 'caption tanpa label nama');
  assert.ok(caption.startsWith('Aku udah dua jam bengong'), 'caption dibuka hook dialog');

  // ===== Storyboard AI tiruan: dialog dan pembicara tetap dari naskah =====
  const ai = await page.evaluate(async () => {
    const proj = getActiveProject();
    const seen = {};
    const original = requestText;
    apiSettings.deepseek = 'uji';
    requestText = async (sys, user) => {
      seen.sys = sys;
      seen.user = user;
      return JSON.stringify({ scenes: [0, 1, 2, 3].map(i => ({
        visualPrompt: `${proj.character.sheet}, the person on the left and the person on the right chat in a medium two-shot ${i}, vertical 9:16`,
        handPosition: 'the person on the left: right hand holding the phone; the person on the right: both hands relaxed',
        endFrame: 'the person on the left: smiling; the person on the right: nodding, both looking at the camera',
        dialogue: 'DIALOG SALAH DARI AI',
        onScreenText: `Teks ${i}`, cameraNotes: 'Two-shot', toneId: 'antusias'
      })) });
    };
    try {
      await buildStoryboardFor(proj);
      let short = '';
      requestText = async () => JSON.stringify({ scenes: [{ visualPrompt: 'x' }] });
      try { await buildStoryboardFor(proj); } catch (err) { short = err?.detail || 'error'; }
      return { seen, short };
    } finally { requestText = original; apiSettings.deepseek = ''; }
  });
  assert.equal(ai.short, 'invalid-json', 'jumlah scene AI yang salah ditolak');
  assert.ok(ai.seen.sys.includes('Dialog setiap scene SUDAH DITENTUKAN'), 'AI diberi tahu dialog sudah tetap');
  assert.ok(ai.seen.sys.includes('hanya the person on the left yang memegang HP'), 'AI diberi tahu hanya Tokoh 1 memegang produk');
  assert.ok(ai.seen.user.includes(`- the person on the right: "${expectedLines[0][0].text}"\n- the person on the left: "${expectedLines[0][1].text}"`), 'dialog dikirim ke AI dengan posisi pembicara');
  out = await outputs();
  assert.deepEqual(out.lines, expectedLines, 'dialog AI diabaikan, baris tetap dari naskah');
  assert.ok(await page.evaluate(() => getActiveProject().storyboard.every(scene => scene.dialogue === linesText(scene.lines))), 'dialog adegan dari baris naskah');
  checkOutputs(out, 'AI');
  assert.ok(out.copy[0].includes('Chat in a medium two-shot 0') || out.copy[0].includes('the person on the left and the person on the right chat'), 'aksi AI tetap terpakai');

  // ===== Backup: dua orang ikut, data rusak ditolak dengan aman =====
  const flowBefore = out.flow;
  const backup = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())])
    .then(([d]) => d.path()).then(path => readFile(path, 'utf8')).then(JSON.parse);
  const saved = backup.projects[0];
  assert.equal(saved.cast.mode, 'duo', 'mode pemeran ikut backup');
  assert.equal(saved.storyboardCast, 'duo', 'storyboard dua orang ikut backup');
  assert.equal(saved.character2.images.filter(img => img.dataUrl).length, 2, 'foto Tokoh 2 ikut backup');
  assert.equal(saved.locks.character2, lockB, 'kunci Tokoh 2 ikut backup');
  assert.equal(saved.flow.charNameB, 'bayu_scripta', 'nama Flow Tokoh 2 ikut backup');
  assert.equal(saved.storyboard[0].lines.length, 2, 'baris dialog ikut backup');
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => projects.length === 2);
  const imported = await page.evaluate(() => {
    const proj = getActiveProject();
    return { flow: proj.storyboard.map(scene => buildFlowPrompt(proj, scene)), images: (proj.character2.images || []).filter(img => img.dataUrl).length, duo: isDuo(proj) };
  });
  assert.deepEqual(imported.flow, flowBefore, 'prompt Flow sama persis setelah impor');
  assert.equal(imported.images, 2, 'foto Tokoh 2 kembali setelah impor');
  assert.equal(imported.duo, true, 'mode dua orang kembali setelah impor');

  const broken = JSON.parse(JSON.stringify(backup));
  broken.projects = [{
    ...broken.projects[0],
    cast: { mode: 'trio', scenario: 'tidak-ada', names: { a: '<b>Rina</b>', b: 5 } },
    character2: ['bukan objek'],
    storyboardCast: 'trio',
    storyboard: broken.projects[0].storyboard.map(scene => ({ ...scene, lines: [{ speaker: 'c', text: 'x' }, { speaker: 'a', text: 123 }, null, { speaker: 'b', text: 'ok' }] }))
  }];
  await page.locator('#backup-file-input').setInputFiles({ name: 'rusak.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(broken)) });
  await page.waitForFunction(() => projects.length === 3);
  const safe = await page.evaluate(() => {
    const proj = getActiveProject();
    return { cast: proj.cast, has2: 'character2' in proj, board: proj.storyboardCast || '', lines: proj.storyboard[0].lines, prompt: buildFlowPrompt(proj, proj.storyboard[0]) };
  });
  assert.equal(safe.cast.mode, 'solo', 'mode pemeran asing jadi 1 orang');
  assert.equal(safe.cast.scenario, 'tanya-jawab', 'skenario asing jadi bawaan');
  assert.ok(!safe.cast.names.a.includes('<') && safe.cast.names.b === '', 'nama dibersihkan');
  assert.equal(safe.has2, false, 'Tokoh 2 rusak dibuang');
  assert.equal(safe.board, '', 'jenis storyboard asing dibuang');
  assert.deepEqual(safe.lines, [{ speaker: 'b', text: 'ok' }], 'baris dialog rusak dibuang');
  assert.ok(!safe.prompt.includes('Two people'), 'proyek rusak tetap jalan sebagai 1 orang');

  // ===== Duplikat dan multi-format membawa Tokoh 2 =====
  await page.evaluate(id => duplicateProject(id), originalId);
  await page.waitForFunction(() => projects.length === 4);
  await page.evaluate(id => { activeProjectId = id; loadActiveProjectIntoUI(); multiFormatPick = ['podcast', 'talking-head']; }, originalId);
  await page.evaluate(() => runMultiFormat());
  await page.waitForFunction(() => projects.length === 6 && !multiFormatBusy);
  const multi = await page.evaluate(() => projects.filter(proj => proj.fromMultiFormat).map(proj => ({
    format: proj.formatId,
    duo: isDuoStoryboard(proj),
    lines: proj.storyboard.every(scene => scene.lines.length === 2),
    images: (proj.character2.images || []).filter(img => img.dataUrl).length,
    prompt: realisticScenePrompt(proj, 0)
  })));
  assert.equal(multi.length, 2, 'dua proyek multi-format dibuat');
  multi.forEach(item => {
    assert.ok(item.duo && item.lines, `${item.format}: storyboard dua orang`);
    assert.equal(item.images, 2, `${item.format}: foto Tokoh 2 ikut`);
  });
  assert.ok(multi.find(item => item.format === 'podcast').prompt.includes('the two people sit side by side in front of studio microphones'), 'arah format podcast versi dua orang');
  assert.ok(multi.find(item => item.format === 'talking-head').prompt.includes('talking head shot of two people'), 'arah format talking head versi dua orang');

  // ===== Muat ulang: foto Tokoh 2 duplikat dimuat dari penyimpanan foto =====
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 6);
  await page.waitForFunction(() => projects.filter(proj => (proj.name || '').includes('(salinan)')).every(proj => (proj.character2?.images || []).filter(img => img.dataUrl).length === 2));
  const kept = await page.evaluate(id => {
    activeProjectId = id;
    loadActiveProjectIntoUI();
    goToStep(2);
    return { duo: isDuo(getActiveProject()), panel: !document.getElementById('cast-duo-panel').classList.contains('hidden') };
  }, originalId);
  assert.deepEqual(kept, { duo: true, panel: true }, 'mode dua orang bertahan setelah muat ulang');

  // ===== Ganti pemeran: storyboard lama ditandai lalu disusun ulang =====
  await pick('cast-mode', 'solo');
  await page.evaluate(() => goToStep(6));
  assert.ok((await page.locator('#storyboard-intro').textContent()).includes('disusun untuk dialog 2 orang'), 'Langkah 6 memberi tahu storyboard belum cocok');
  assert.ok((await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]))).includes('Two people'), 'prompt tetap cocok dengan isi storyboard');
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('[data-cast-mismatch]').count(), 1, 'Langkah 7 memberi tahu storyboard belum cocok');
  await page.evaluate(() => { getActiveProject().script = createDefaultScriptaProject().script; goToStep(5); updateScriptUI(); return proceedToStoryboard(); });
  await page.waitForFunction(() => !getActiveProject().storyboardCast && getActiveProject().storyboard.length === 4);
  const solo = await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]));
  assert.ok(solo.startsWith(`@${out.flowName}, `) && !solo.includes('Two people') && !solo.includes('Dialogue in this exact order'), 'kembali ke 1 orang memakai prompt 1 orang');
  assert.equal(await page.evaluate(() => getActiveProject().storyboard.some(scene => 'lines' in scene)), false, 'storyboard 1 orang tanpa baris dialog');

  // ===== Desktop =====
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => { setCastMode('duo'); goToStep(2); });
  const columns = await page.evaluate(() => getComputedStyle(document.querySelector('.cast-names')).gridTemplateColumns.split(' ').length);
  assert.equal(columns, 3, 'desktop: skenario dan dua nama sebaris');
  assert.ok(await noHorizontalScroll(), 'desktop Langkah 2 tanpa scroll horizontal');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P7b dialog lolos: tab Tokoh 2 (formulir, 2 pose, lokasi bersama, suara skenario, kemiripan, kunci terpisah, foto terpisah), storyboard cadangan dan AI tiruan (baris dan pembicara dari naskah, AI salah jumlah ditolak), keluaran salin/Flow/Formula/gambar scene (dua sheet tepat sekali, kiri kanan, tangan dua orang, dialog bernomor dan suara per tokoh), ganti pembicara, produk hanya di Tokoh 1, Langkah 7 (nama Flow, foto, ZIP), caption tanpa label, backup dan data rusak, duplikat, multi-format, muat ulang, ganti pemeran, 375px dan desktop.');
} finally {
  await browser.close();
}
