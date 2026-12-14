// Uji P13d, diperbarui di Rapikan UX (keputusan 14 Desember 2026): adstudio hanya menyiapkan
// prompt untuk Google Flow. Pilihan Kling, Higgsfield, dan Seedance dibuang dari tampilan.
// Uji ini memastikan pemilihnya hilang, proyek dan backup lama yang memilih engine lain kembali
// ke Flow, dan ekor penekanan engine lama yang tersimpan di teks adegan dilepas saat disalin.
// Tanpa API Key dan tanpa engine video apa pun. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const EMPHASIS = {
  kling: 'Stability: keep the same face',
  higgsfield: 'Cinematic look:',
  seedance: 'Reference lock: follow the uploaded reference photos'
};
const REFERENCE = "Use the uploaded reference photos for the person's face, hair, and outfit.";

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
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const prompts = () => page.evaluate(() => {
    const proj = getActiveProject();
    return {
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s)),
      still: proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i))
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

  // ===== Bawaan Flow, prompt tanpa penekanan engine =====
  assert.equal(await page.evaluate(() => engineOf(getActiveProject()).id), 'flow', 'engine bawaan Flow');
  assert.equal(await page.evaluate(() => 'engine' in getActiveProject()), false, 'proyek tidak mendapat field engine');
  const flowBefore = await prompts();
  const txtFlow = await formulaText();
  for (const text of [...flowBefore.copy, ...flowBefore.flow]) {
    Object.values(EMPHASIS).forEach(part => assert.ok(!text.includes(part), 'Flow tanpa penekanan engine lain'));
  }
  assert.ok(flowBefore.flow.every(text => text.startsWith('@')), 'Flow tetap memanggil karakter lewat @');
  assert.ok(txtFlow.includes('PROMPT FORMULA UNTUK GOOGLE FLOW') && !txtFlow.includes('Engine video:'), 'file .txt Flow tetap');

  // ===== Tidak ada pemilih engine di mana pun =====
  for (const step of [6, 7]) {
    await page.evaluate(n => goToStep(n), step);
    assert.equal(await page.locator('[data-engine-picker], [data-engine]').count(), 0, `Langkah ${step}: tanpa pemilih engine`);
  }
  for (const sel of ['#engine-line-6', '#engine-notes', '#engine-render-line', '#engine-open-link', '[data-setup="engine"]']) {
    assert.equal(await page.locator(sel).count(), 0, `${sel} sudah dibuang`);
  }
  const bodyText = await page.evaluate(() => document.body.innerText);
  ['Kling', 'Higgsfield', 'Seedance'].forEach(name => assert.ok(!bodyText.includes(name), `teks halaman tidak menyebut ${name}`));
  assert.equal(await page.locator('#flow-setup-progress').innerText(), '0 dari 4 selesai', 'persiapan Flow 4 langkah');
  assert.equal(await page.evaluate(() => { setVideoEngine('kling'); return 'engine' in getActiveProject(); }), false, 'setVideoEngine menolak engine lain');

  // ===== Proyek lama yang memilih engine lain kembali ke Flow =====
  const legacy = await page.evaluate(([tail]) => {
    const proj = getActiveProject();
    proj.engine = 'kling';
    const original = proj.storyboard[0].visualPrompt;
    proj.storyboard[0].visualPrompt = `${original.replace(/[.\s]+$/, '')}. ${tail}.`;
    const out = {
      id: engineOf(proj).id,
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s))
    };
    proj.storyboard[0].visualPrompt = original;
    delete proj.engine;
    return out;
  }, [await page.evaluate(() => engineEmphasis({}, 'kling'))]);
  assert.equal(legacy.id, 'flow', 'proyek lama engine Kling jadi Flow');
  legacy.copy.forEach((text, i) => assert.ok(!text.includes(EMPHASIS.kling), `adegan ${i + 1}: ekor Kling lama dilepas saat disalin`));
  legacy.flow.forEach((text, i) => assert.ok(!text.includes(EMPHASIS.kling), `adegan ${i + 1}: ekor Kling lama dilepas di Render`));
  assert.deepEqual(legacy.copy.slice(1), flowBefore.copy.slice(1), 'adegan lain sama persis dengan Flow');
  assert.ok(legacy.flow.every(text => text.startsWith('@')), 'prompt Langkah 7 tetap memanggil @ Flow');

  // ===== Backup lama dengan engine lain tetap terbaca sebagai Flow =====
  const [backupDl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())]);
  const backup = JSON.parse(readFileSync(await backupDl.path(), 'utf8'));
  const imported = await page.evaluate(raw => ['kling', 'seedance', 'veo-api'].map((engine, i) =>
    engineOf(readBackupProject({ ...raw.projects[0], engine }, `uji-${i}`)).id), backup);
  assert.deepEqual(imported, ['flow', 'flow', 'flow'], 'impor backup: engine apa pun jadi Flow');
  assert.equal(await formulaText(), txtFlow, 'file .txt tetap Flow');
  assert.equal(await noHorizontalScroll(), true, '375px tanpa scroll horizontal');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-p13d-engine: semua lulus');
} finally {
  await browser.close();
}
