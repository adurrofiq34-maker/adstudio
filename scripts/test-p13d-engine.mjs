// Uji P13d bagian 1 (P8-6 di roadmap): pemilih engine video Flow / Kling / Higgsfield / Seedance.
// Ganti engine hanya mengubah teks prompt dan panduan, render tetap di tool masing-masing.
// Flow bawaan dan prompt Flow sama persis seperti sebelumnya. Biaya hanya ditulis untuk Flow,
// engine lain tanpa angka (belum terverifikasi). Catatan perbandingan tampil, backup membawa engine.
// Tanpa API Key dan tanpa engine video apa pun. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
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
  assert.equal(await page.evaluate(() => 'engine' in getActiveProject()), false, 'proyek lama tidak mendapat field baru');
  const flowBefore = await prompts();
  const txtFlow = await formulaText();
  for (const text of [...flowBefore.copy, ...flowBefore.flow]) {
    Object.values(EMPHASIS).forEach(part => assert.ok(!text.includes(part), 'Flow tanpa penekanan engine lain'));
  }
  assert.ok(flowBefore.flow.every(text => text.startsWith('@')), 'Flow tetap memanggil karakter lewat @');
  assert.ok(txtFlow.includes('PROMPT FORMULA UNTUK GOOGLE FLOW') && !txtFlow.includes('Engine video:'), 'file .txt Flow tetap');

  // ===== Render hanya menampilkan engine aktif (P13aa: pemilih cukup di Storyboard) =====
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('#step-7 [data-engine-picker]').count(), 0, 'Render tanpa pemilih engine kedua');
  assert.ok((await page.locator('#engine-render-line').innerText()).includes('Google Flow'), 'Render menyebut engine aktif');
  assert.equal(await page.locator('#flow-setup-progress').innerText(), '0 dari 4 selesai', 'persiapan Flow tetap 4 langkah');
  assert.equal(await page.locator('[data-setup="engine"]').isVisible(), false, 'langkah umum tersembunyi saat Flow');
  assert.ok((await page.locator('#step-7 h1').innerText()).includes('Google Flow'), 'judul Flow');
  await page.locator('#engine-render-line button').click();
  assert.equal(await page.evaluate(() => currentStep), 6, 'tombol Ganti di Storyboard membuka Storyboard');
  assert.equal(await page.locator('#sb-adv').evaluate(el => el.open), true, 'Cara lanjutan Storyboard terbuka');
  const picker = '#engine-line-6 [data-engine-picker]';
  assert.equal(await page.locator(`${picker} [data-engine]`).count(), 4, '4 pilihan engine');
  assert.equal(await page.locator(`${picker} [data-engine="flow"]`).getAttribute('aria-pressed'), 'true', 'Flow aktif');
  await page.locator('#engine-notes details summary').click();
  const notes = await page.locator('#engine-notes').innerText();
  ['Paling realistis', 'Paling stabil', 'Paling sinematik', '6 dari 7 studi kasus Aksara', 'belum diuji sendiri oleh adstudio'].forEach(part =>
    assert.ok(notes.includes(part), `catatan perbandingan memuat "${part}"`));
  assert.equal(await page.locator('[data-engine-row]').count(), 4, 'baris perbandingan 4 engine');
  assert.match(await page.locator('[data-engine-cost="flow"]').innerText(), /3 kredit per detik/, 'biaya Flow tampil');
  for (const id of ['kling', 'higgsfield', 'seedance']) {
    const cost = await page.locator(`[data-engine-cost="${id}"]`).innerText();
    assert.ok(cost.includes('Belum kami verifikasi'), `${id}: biaya ditulis belum terverifikasi`);
    // P13f: tanggal pengecekan boleh ada, angka biaya tetap tidak.
    assert.match(cost, /dicek \d{1,2} \w+ \d{4}/, `${id}: tanggal pengecekan biaya tampil`);
    assert.ok(!/\d/.test(cost.replace(/dicek \d{1,2} \w+ \d{4}/, '')), `${id}: tanpa angka biaya`);
  }
  assert.equal(await noHorizontalScroll(), true, '375px tanpa scroll horizontal (Flow)');

  // ===== Ganti ke tiap engine: prompt menyesuaikan =====
  for (const id of ['kling', 'higgsfield', 'seedance']) {
    await page.evaluate(() => goToStep(6));
    await page.locator(`${picker} [data-engine="${id}"]`).click();
    assert.equal(await page.locator(`${picker} [data-engine="${id}"]`).getAttribute('aria-pressed'), 'true', `${id} aktif`);
    const engineNow = await page.evaluate(() => engineOf(getActiveProject()).name);
    assert.ok((await page.locator('#engine-notes [data-engine-current]').innerText()).startsWith(engineNow), `${id}: catatan engine aktif`);
    await page.evaluate(() => goToStep(7));
    const now = await prompts();
    now.copy.forEach((text, i) => {
      assert.ok(text.includes(EMPHASIS[id]), `${id}: prompt salin adegan ${i + 1} diberi penekanan`);
      assert.notEqual(text, flowBefore.copy[i], `${id}: prompt salin adegan ${i + 1} berubah`);
    });
    now.flow.forEach((text, i) => {
      assert.ok(text.startsWith(REFERENCE), `${id}: adegan ${i + 1} memanggil karakter lewat foto acuan`);
      assert.ok(!/(^|\s)@\w/.test(text), `${id}: adegan ${i + 1} tanpa nama @ Flow`);
      assert.ok(text.includes(EMPHASIS[id]), `${id}: prompt Langkah 7 adegan ${i + 1} diberi penekanan`);
    });
    assert.deepEqual(now.still, flowBefore.still, `${id}: prompt gambar scene tidak berubah`);
    const setupVisible = await page.locator('[data-setup="engine"]').isVisible();
    assert.equal(setupVisible, true, `${id}: langkah persiapan umum tampil`);
    for (const key of ['project', 'character', 'settings']) {
      assert.equal(await page.locator(`[data-setup="${key}"]`).isVisible(), false, `${id}: persiapan khusus Flow (${key}) disembunyikan`);
    }
    assert.equal(await page.locator('#flow-setup-progress').innerText(), '0 dari 2 selesai', `${id}: progres persiapan 2 langkah`);
    const engineName = await page.evaluate(() => engineOf(getActiveProject()).name);
    assert.ok((await page.locator('#step-7 h1').innerText()).includes(engineName), `${id}: judul Langkah 7 ikut engine`);
    assert.equal(await page.locator('#engine-open-link').getAttribute('href'), await page.evaluate(() => engineOf(getActiveProject()).url), `${id}: tautan situs resmi`);
    const sceneText = await page.locator('#flow-scenes').innerText();
    assert.ok(!sceneText.includes('x1 ·'), `${id}: pengingat scene tanpa setelan khusus Flow`);
    assert.ok((await page.locator('#engine-render-line').innerText()).includes(engineName), `${id}: Render menyebut engine aktif`);
    assert.equal(await noHorizontalScroll(), true, `${id}: 375px tanpa scroll horizontal`);
  }

  // Kling menenangkan kamera di formula, Higgsfield tidak mengubah gerak kamera format vlog
  const camera = await page.evaluate(() => {
    const proj = getActiveProject();
    const out = {};
    proj.engine = 'kling';
    out.kling = formulaCameraMove(proj, 0);
    proj.engine = 'higgsfield';
    out.higgs = formulaCameraMove(proj, 0);
    const format = proj.formatId;
    proj.formatId = 'vlog-candid';
    out.higgsVlog = formulaCameraMove(proj, 0);
    out.higgsVlogEmphasis = engineEmphasis(proj);
    proj.formatId = format;
    proj.engine = 'seedance';
    return out;
  });
  assert.ok(camera.kling.startsWith('steady camera'), 'Kling: gerak kamera tenang');
  assert.ok(camera.higgs.startsWith('smooth cinematic camera'), 'Higgsfield: gerak kamera sinematik');
  assert.ok(camera.higgsVlog.startsWith('handheld follow camera'), 'Higgsfield + vlog: gerak kamera HP tetap');
  assert.ok(camera.higgsVlogEmphasis.includes('keep the handheld phone feel') && !camera.higgsVlogEmphasis.includes('shallow depth'), 'Higgsfield + vlog: hanya cahaya dan warna');

  // File .txt dan Langkah 6 ikut engine
  const txtSeedance = await formulaText();
  assert.ok(txtSeedance.includes('PROMPT FORMULA UNTUK SEEDANCE') && txtSeedance.includes('Engine video: Seedance'), '.txt ikut engine');
  assert.ok(txtSeedance.includes(EMPHASIS.seedance), '.txt memuat penekanan engine');
  await page.evaluate(() => goToStep(6));
  assert.equal(await page.locator('#engine-line-6 [data-engine="seedance"]').getAttribute('aria-pressed'), 'true', 'Langkah 6 menampilkan engine aktif');
  assert.ok((await page.locator('#storyboard-summary').innerText()).includes('biaya cek di Seedance'), 'ringkasan tanpa kredit Flow');
  assert.equal(await page.locator('#mobile-next-label').innerText(), 'Lanjut ke Seedance', 'bilah HP ikut engine');
  assert.ok((await page.locator('.film-prompt .film-label-strong').first().innerText()).includes('Seedance'), 'label prompt Langkah 6 ikut engine');
  // Ganti dari Langkah 6
  await page.locator('#engine-line-6 [data-engine="kling"]').click();
  assert.equal(await page.evaluate(() => getActiveProject().engine), 'kling', 'ganti engine dari Langkah 6');
  assert.equal(await noHorizontalScroll(), true, 'Langkah 6 375px tanpa scroll horizontal');

  // ===== Backup membawa engine, backup lama tetap Flow =====
  const [backupDl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())]);
  const backup = JSON.parse(readFileSync(await backupDl.path(), 'utf8'));
  assert.equal(backup.projects[0].engine, 'kling', 'backup menyimpan engine');
  const sanitized = await page.evaluate(raw => {
    const old = { ...raw.projects[0] };
    delete old.engine;
    const bad = { ...raw.projects[0], engine: 'veo-api' };
    return {
      kept: engineOf(readBackupProject(raw.projects[0], "uji-1")).id,
      old: engineOf(readBackupProject(old, "uji-2")).id,
      bad: engineOf(readBackupProject(bad, "uji-3")).id
    };
  }, backup);
  assert.deepEqual(sanitized, { kept: 'kling', old: 'flow', bad: 'flow' }, 'impor backup: engine dibawa, lama dan rusak jadi Flow');

  // ===== Kembali ke Flow: prompt persis seperti semula =====
  await page.locator('#engine-line-6 [data-engine="flow"]').click();
  assert.deepEqual(await prompts(), flowBefore, 'kembali ke Flow, prompt sama persis');
  assert.equal(await formulaText(), txtFlow, 'kembali ke Flow, file .txt sama persis');
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('#flow-setup-progress').innerText(), '0 dari 4 selesai', 'persiapan Flow kembali 4 langkah');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-p13d-engine: semua lulus');
} finally {
  await browser.close();
}
