// Uji P6c (3 Des 2026): format Vlog candid, rangkaian panjang 8 adegan (64 detik), dan
// penjaga panjang dialog per adegan. Tanpa API Key dan tanpa Flow: yang diperiksa adalah
// teks prompt yang dihasilkan aplikasi. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const HAND = 'only two hands, each with five fingers, correct anatomy, no extra limbs';
const SKIN = 'natural skin texture true to the character reference';
const HIJAB = 'a dusty pink pashmina hijab';
const words = n => Array.from({ length: n }, (_, i) => `kata${i}`).join(' ');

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

  // ===== P6-1: format ke-24, Vlog candid =====
  await page.evaluate(() => goToStep(3));
  // 13y-3: 24 format ada di Cara lanjutan Langkah 3.
  await page.locator('#format-adv > summary').click();
  assert.equal(await page.evaluate(() => FORMAT_MODES.length), 24, '24 format');
  assert.ok(await page.locator('#formats-container h2', { hasText: /^Vlog candid$/ }).isVisible(), 'kartu Vlog candid tampil');
  const desc = await page.evaluate(() => FORMAT_MODES.find(f => f.id === 'vlog-candid').desc);
  assert.ok(desc.includes('CapCut'), 'deskripsi jujur: potongan dirakit sendiri di CapCut');
  assert.ok(!desc.includes('—'), 'tanpa em dash');

  const storyboard = () => page.evaluate(async () => {
    goToStep(6);
    await generateStoryboardFromScript(true);
    const proj = getActiveProject();
    return {
      sheet: proj.character.sheet,
      direction: formatOf(proj).direction,
      durations: proj.storyboard.map(s => s.duration),
      activities: proj.storyboard.map((_, i) => sceneActivityClause(proj, i)),
      prompts: proj.storyboard.map(s => s.visualPrompt),
      out: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s))
    };
  });

  await page.evaluate(() => { goToStep(2); applyCharacterPreset('mahasiswi-hijab'); selectFormat('vlog-candid'); });
  const vlog = await storyboard();
  assert.equal(vlog.prompts.length, 4, 'vlog candid 30 detik: 4 adegan');
  vlog.prompts.forEach((prompt, i) => {
    assert.ok(prompt.includes(vlog.sheet) && prompt.includes(HIJAB), `vlog: scene ${i + 1} karakter aktif (P1)`);
    assert.ok(prompt.includes(vlog.activities[i]), `vlog: scene ${i + 1} aktivitas scene (P2)`);
    assert.ok(prompt.includes(vlog.direction), `vlog: scene ${i + 1} gaya kamera candid`);
    assert.ok(vlog.out[i].includes(HAND) && vlog.out[i].includes(SKIN), `vlog: scene ${i + 1} kunci tangan dan kulit (P3)`);
  });
  assert.ok(vlog.prompts[0].includes('cooking at a home kitchen counter'), 'vlog: scene 1 suasana dapur');
  const vlogScriptPrompt = await page.evaluate(() => scriptPromptsFor(getActiveProject()).systemPrompt);
  assert.ok(vlogScriptPrompt.includes('15 sampai 20 kata'), 'vlog: penulis naskah diberi patokan 15 sampai 20 kata');
  // Layar HP menghadap kamera saat HP disebut di prompt scene.
  const phone = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.storyboard[1].visualPrompt += ', showing her phone to the camera';
    return realisticScenePrompt(proj, 1);
  });
  assert.ok(/screen facing the camera/i.test(phone), 'vlog: kunci layar HP menghadap kamera ikut');

  // ===== P6-7: rangkaian panjang 8 adegan =====
  await page.evaluate(() => goToStep(3));
  const card = page.locator('#duration-options .duration-card', { hasText: '8 adegan' });
  assert.ok(await card.isVisible(), 'pilihan 8 adegan tampil');
  assert.ok((await card.textContent()).includes('±64 detik (8 adegan × 8 detik)'), 'label jujur 64 detik');
  await card.click();
  assert.equal(await page.evaluate(() => sceneCountFor(getActiveProject())), 8, 'rangkaian panjang = 8 adegan');
  assert.ok(await noHorizontalScroll(), 'Langkah 3 tanpa scroll horizontal');

  const prompts = await page.evaluate(() => {
    const proj = getActiveProject();
    return { script: scriptPromptsFor(proj).systemPrompt, board: storyboardPromptsFor(proj).systemPrompt };
  });
  assert.ok(prompts.script.includes('±64 detik') && prompts.script.includes('8 paragraf untuk 8 scene'), 'penulis naskah diminta 8 paragraf, ±64 detik');
  assert.ok(prompts.board.includes('tepat 8 scene'), 'sutradara diminta tepat 8 scene');

  await page.evaluate(text => { getActiveProject().script = text; goToStep(5); }, Array.from({ length: 8 }, () => words(18)).join('\n\n'));
  const long = await storyboard();
  assert.equal(long.prompts.length, 8, '8 adegan terbentuk');
  assert.deepEqual(long.durations, ['00:00 - 00:08', '00:08 - 00:16', '00:16 - 00:24', '00:24 - 00:32', '00:32 - 00:40', '00:40 - 00:48', '00:48 - 00:56', '00:56 - 01:04'], 'rentang waktu sampai 01:04');
  long.prompts.forEach((prompt, i) => {
    assert.ok(prompt.includes(long.sheet), `rangkaian: scene ${i + 1} karakter aktif (P1)`);
    assert.ok(prompt.includes(long.activities[i]), `rangkaian: scene ${i + 1} aktivitas (P2)`);
    assert.ok(long.out[i].includes(HAND) && long.out[i].includes(SKIN), `rangkaian: scene ${i + 1} kunci realisme (P3)`);
    assert.ok(long.flow[i].includes(HIJAB), `rangkaian: prompt Flow scene ${i + 1} karakter aktif`);
  });
  // Pola aktivitas format diulang untuk adegan 5 sampai 8, dan pose berputar.
  assert.equal(long.activities[4], long.activities[0], 'aktivitas adegan 5 mengikuti pola');
  assert.ok(long.prompts[5].includes(await page.evaluate(() => resolvePose(POSE_DEFINITIONS[1], getActiveProject()).promptSuffix)), 'adegan 6 memakai pose 02');
  // Aktivitas adegan 8 bisa diganti sendiri.
  await page.evaluate(() => setSceneActivity(7, 'gym'));
  assert.ok(await page.evaluate(() => getActiveProject().storyboard[7].visualPrompt.includes('between sets in a bright, clean gym')), 'aktivitas adegan 8 bisa diganti');
  assert.equal(await page.locator('#storyboard-scene-tabs button').count(), 8, '8 tombol adegan di HP');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal dengan 8 adegan');

  // Langkah 7: kredit dan checklist karakter.
  await page.evaluate(() => goToStep(7));
  const credit = await page.evaluate(() => ({
    total: document.querySelector('[data-flow-credit-total]').textContent,
    low: document.querySelector('[data-flow-credit-total-low]').textContent,
    count: document.querySelector('[data-flow-scene-count]').textContent,
    note: !document.getElementById('flow-long-character-note').classList.contains('hidden'),
    sceneCards: getActiveProject().flow.scenes.length
  }));
  assert.equal(credit.count, '8', 'Langkah 7: 8 scene');
  assert.equal(credit.total, '192', 'estimasi 720p: 8 × 24 = 192 kredit');
  assert.equal(credit.low, '64', 'estimasi 360p: 8 × 8 = 64 kredit');
  assert.ok(credit.note, 'peringatan daftarkan karakter dulu tampil untuk 8 adegan');
  assert.equal(await page.locator('#flow-scenes article.flow-scene').count(), 8, '8 kartu klip di Langkah 7');

  // Backup menyimpan 8 adegan dan 8 aktivitas.
  const restored = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    const back = readBackupProject(raw, 'uji');
    return { scenes: back.storyboard.length, activities: back.sceneActivities.length, sec: back.durationSec };
  });
  assert.deepEqual(restored, { scenes: 8, activities: 8, sec: 64 }, 'backup memulihkan rangkaian 8 adegan');

  // Kembali ke 30 detik dan susun ulang: 4 adegan, 96 kredit, tanpa peringatan rangkaian.
  await page.evaluate(async () => { selectDuration(30); await generateStoryboardFromScript(true); goToStep(7); });
  const back30 = await page.evaluate(() => ({
    total: document.querySelector('[data-flow-credit-total]').textContent,
    hidden: document.getElementById('flow-long-character-note').classList.contains('hidden')
  }));
  assert.deepEqual(back30, { total: '96', hidden: true }, '30 detik: 96 kredit, peringatan rangkaian tidak tampil');

  // ===== P6-8: penjaga panjang dialog =====
  assert.equal(await page.evaluate(n => dialogueTiming(n).status, words(6)), 'short', '6 kata: terlalu pendek');
  assert.equal(await page.evaluate(n => dialogueTiming(n).status, words(20)), 'ok', '20 kata: tanpa peringatan');
  // 13q-2: batas 8 detik ikut patokan Aksara (14 sampai 21 kata).
  assert.equal(await page.evaluate(n => dialogueTiming(n).status, words(21)), 'ok', '21 kata: masih aman');
  assert.equal(await page.evaluate(n => dialogueTiming(n).status, words(22)), 'long', '22 kata: melebihi patokan 8 detik');
  assert.equal(await page.evaluate(n => dialogueTiming(n).status, words(30)), 'long', '30 kata: terlalu panjang');

  // Langkah 5, sebelum Pecah ke Storyboard.
  await page.evaluate(() => goToStep(5));
  await page.locator('#script-editor').fill([words(6), words(20), words(30), words(18)].join('\n\n'));
  const note = await page.locator('#script-scene-timing .scene-timing-note').textContent();
  assert.ok(note.includes('Scene 1 kurang dari 10 kata') && note.includes('Flow cenderung mengulang'), 'Langkah 5: peringatan pendek');
  assert.ok(note.includes('Scene 3 lebih dari 21 kata') && note.includes('Flow cenderung memotong'), 'Langkah 5: peringatan panjang');
  assert.ok(!note.includes('Scene 2'), 'Langkah 5: 20 kata tanpa peringatan');

  // Langkah 6, di tiap kartu prompt scene.
  await page.evaluate(() => { generateStoryboardFromScript(true); goToStep(6); });
  await page.waitForFunction(() => getActiveProject().storyboard.length === 4);
  const warns = await page.evaluate(() => [0, 1, 2, 3].map(i => document.querySelector(`[data-dialog-warn="${i}"]`)?.textContent || ''));
  assert.ok(warns[0].includes('Terlalu pendek, Flow cenderung mengulang'), 'Langkah 6: scene 1 peringatan pendek');
  assert.equal(warns[1], '', 'Langkah 6: scene 2 (20 kata) tanpa peringatan');
  assert.ok(warns[2].includes('Terlalu panjang, Flow cenderung memotong'), 'Langkah 6: scene 3 peringatan panjang');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P6c lolos: Vlog candid (P1-P3, HP menghadap kamera), rangkaian panjang 8 adegan (64 detik, 192/64 kredit, backup), penjaga dialog (6/20/30 kata di Langkah 5 dan 5).');
} finally {
  await browser.close();
}
