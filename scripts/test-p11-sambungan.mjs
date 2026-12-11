// Uji P11 (3 Des 2026): kesinambungan antar adegan. Posisi akhir adegan (endFrame)
// menjadi posisi awal adegan berikutnya di prompt yang disalin, Flow, dan Formula.
// AI dipalsukan, tanpa API sungguhan. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaAturAdegan } from './grup-v4.mjs';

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

  // ===== Contoh Scripta: tersambung tanpa API Key =====
  // 13y-1 (K3): Scripta tidak lagi berjalan di trotoar. Adegan 02 dipindah ke Jalan santai di sini
  // supaya sambungan pindah lokasi (match cut) tetap teruji.
  const scripta = await page.evaluate(() => {
    setSceneActivity(1, 'jalan-santai');
    const proj = getActiveProject();
    return {
      ends: proj.storyboard.map(s => s.endFrame),
      prompts: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      still: buildSceneImagePrompt(proj, 1)
    };
  });
  assert.ok(scripta.ends.every(Boolean), 'keempat adegan contoh punya posisi akhir');
  assert.ok(!scripta.prompts[0].includes('opens in the exact pose'), 'adegan 01 tidak menyambung dari mana pun');
  assert.ok(scripta.prompts[1].includes(`opens in the exact pose the previous clip ended on (${scripta.ends[0]})`), 'adegan 02 dibuka dari akhir adegan 01');
  // Adegan 01 di meja, 02 di trotoar: sambungan berupa match cut, lokasi tetap milik adegan 02.
  assert.ok(scripta.prompts[1].includes('match cut'), 'pindah lokasi memakai match cut');
  assert.ok(!scripta.prompts[3].includes('match cut'), 'lokasi sama tanpa match cut');
  assert.ok(scripta.prompts[0].includes(`the clip ends on ${scripta.ends[0]}, ready to cut`), 'adegan 01 ditutup dengan posisi akhirnya');
  assert.ok(scripta.prompts[3].includes(`the video ends on ${scripta.ends[3]}`), 'adegan terakhir jadi gambar penutup');
  assert.ok(scripta.prompts.every(p => p.includes('consistent lighting, time of day, and color tone')), 'cahaya dan warna dikunci di semua adegan');
  assert.ok(scripta.prompts.every(p => p.endsWith('no on-screen text, no subtitles, no watermark')), 'penjaga teks layar tetap di ujung');
  assert.ok(!scripta.still.includes('the clip opens') && scripta.still.includes(`same pose the previous scene ended on: ${scripta.ends[0]}`), 'gambar scene memotret momen awal, bukan kalimat klip');

  // ===== Langkah 6: kotak sambungan dan suntingan langsung =====
  await page.evaluate(() => goToStep(6));
  await page.waitForSelector('.film-link', { state: 'attached' });
  assert.equal(await page.locator('.film-link').count(), 4, 'kotak sambungan di keempat adegan');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal di 375px');
  await bukaAturAdegan(page, 0);
  const field = page.locator('textarea[aria-label="Posisi akhir scene 1"]');
  await field.fill('raising the phone toward the lens with both hands, wide surprised eyes');
  const linked = await page.evaluate(() => ({
    line: document.querySelector('[data-continuity-from="1"]').textContent,
    prompt: realisticScenePrompt(getActiveProject(), 1),
    flow: buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[1])
  }));
  assert.ok(linked.line.startsWith('Dibuka dari akhir adegan 01: raising the phone'), 'baris sambungan adegan 02 ikut berubah saat diketik');
  assert.ok(linked.prompt.includes('(raising the phone toward the lens with both hands, wide surprised eyes)'), 'prompt adegan 02 ikut suntingan');
  assert.ok(linked.flow.includes('opens in the exact pose'), 'prompt Google Flow ikut tersambung');
  assert.ok(linked.prompt.includes('the smartphone is a matte black phone'), 'HP di posisi akhir tetap dikunci warnanya');

  await field.fill('');
  assert.ok((await page.locator('[data-continuity-from="1"]').textContent()).includes('belum tersambung'), 'posisi akhir kosong ditandai belum tersambung');
  assert.ok(!(await page.evaluate(() => realisticScenePrompt(getActiveProject(), 1))).includes('opens in the exact pose'), 'tanpa posisi akhir, tidak ada kalimat sambungan');

  // ===== Storyboard AI: endFrame dibaca, yang kosong diisi cadangan =====
  const board = await page.evaluate(async () => {
    const proj = getActiveProject();
    apiSettings.deepseek = 'uji';
    let system = '';
    requestText = async (sys) => {
      system = sys;
      return JSON.stringify({ scenes: [0, 1, 2, 3].map(i => ({ visualPrompt: 'a person', dialogue: 'halo', onScreenText: 'teks', cameraNotes: 'catatan', handPosition: 'both hands relaxed below the frame', endFrame: i === 1 ? '' : `end pose ${i}.` })) });
    };
    await buildStoryboardFor(proj);
    return { system, ends: proj.storyboard.map(s => s.endFrame) };
  });
  assert.ok(board.system.includes('"endFrame"') && board.system.includes('Kesinambungan antar scene'), 'sutradara diminta posisi akhir');
  assert.equal(board.ends[0], 'end pose 0', 'endFrame dari AI dipakai tanpa titik di ujung');
  assert.ok(board.ends[1] && board.ends[1] !== '', 'endFrame kosong diisi cadangan');

  // ===== Tanpa API Key: cadangan menyambung ke pose adegan berikutnya =====
  const fallback = await page.evaluate(() => {
    const proj = getActiveProject();
    fallbackStoryboardFor(proj);
    return proj.storyboard.map((s, i) => ({ end: s.endFrame, nextHands: proj.storyboard[i + 1]?.handPosition }));
  });
  fallback.slice(0, -1).forEach((s, i) => assert.ok(s.end.startsWith(s.nextHands), `cadangan adegan ${i + 1} berakhir di pose adegan ${i + 2}`));

  // ===== Backup dan proyek lama =====
  const backup = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.storyboard[0].endFrame = 'kept pose';
    const restored = readBackupProject(JSON.parse(JSON.stringify(proj)), 'p11');
    const legacy = JSON.parse(JSON.stringify(proj));
    legacy.storyboard.forEach(s => delete s.endFrame);
    return { kept: restored.storyboard[0].endFrame, legacy: realisticScenePrompt(legacy, 1) };
  });
  assert.equal(backup.kept, 'kept pose', 'posisi akhir ikut backup');
  assert.ok(!backup.legacy.includes('opens in the exact pose') && backup.legacy.includes('consistent lighting'), 'proyek lama tetap jalan tanpa sambungan');

  // Prompt Formula ikut membawa sambungan, tanpa em dash.
  const formula = await page.evaluate(() => {
    // Tunggu isi blob benar-benar terbaca; jeda tetap 50 ms kadang kurang saat semua tes jalan beruntun.
    let reading = Promise.resolve('');
    const orig = URL.createObjectURL;
    URL.createObjectURL = blob => { reading = blob.text(); return 'blob:x'; };
    downloadPromptFormulaTxt();
    URL.createObjectURL = orig;
    return reading;
  });
  assert.ok(formula.includes('opens in the exact pose the previous clip ended on'), 'Prompt Formula memuat sambungan');
  assert.ok(!/\u2014/.test(formula), 'Prompt Formula tanpa em dash');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P11 lolos: posisi akhir menyambung ke adegan berikutnya (salin, Flow, Formula, gambar scene), match cut saat pindah lokasi, suntingan langsung, AI dan cadangan, backup, proyek lama, 375px.');
} finally {
  await browser.close();
}
