// Uji regresi P1 (peninjauan 1 Des 2026): prompt storyboard wajib mengikuti Character Sheet aktif.
// Bug lama: proyek contoh Scripta sudah membawa 4 scene, jadi "Pecah ke Storyboard" memakai prompt
// karakter bawaan dan preset (misalnya hijab) tidak pernah masuk ke prompt scene.
// Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const DEFAULT_OPENING = 'A cheerful Indonesian woman in her late 20s';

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

  // Alur pengguna persis seperti laporan: preset di Langkah 2, lalu Pecah ke Storyboard di Langkah 4.
  const viaPreset = presetId => page.evaluate(async presetId => {
    goToStep(2);
    applyCharacterPreset(presetId);
    goToStep(4);
    await proceedToStoryboard();
    const proj = getActiveProject();
    return { sheet: proj.character.sheet, prompts: proj.storyboard.map(s => s.visualPrompt) };
  }, presetId);

  const cases = [
    ['mahasiswi-hijab', ['a dusty pink pashmina hijab', 'an oversized white shirt and cream culottes']],
    ['ibu-muda', ['a cream slip-on hijab', 'a casual long home dress with a small floral print']],
    ['pekerja-kantor', ['short neat side-parted hair', 'a light blue shirt with rolled-up sleeves', ' man ']]
  ];
  for (const [presetId, ciri] of cases) {
    const { sheet, prompts } = await viaPreset(presetId);
    assert.equal(prompts.length, 4, `${presetId}: tetap 4 scene`);
    prompts.forEach((prompt, i) => {
      assert.ok(prompt.includes(sheet), `${presetId}: scene ${i + 1} memuat Character Sheet aktif`);
      ciri.forEach(text => assert.ok(prompt.includes(text), `${presetId}: scene ${i + 1} memuat "${text.trim()}"`));
      assert.ok(!prompt.includes(DEFAULT_OPENING), `${presetId}: scene ${i + 1} tanpa karakter bawaan`);
    });
    assert.equal(await page.getByRole('textbox', { name: 'Prompt visual scene 1' }).inputValue(), prompts[0], `${presetId}: kotak prompt di layar ikut berubah`);
  }

  // Aksi adegan dari storyboard contoh tetap utuh setelah karakter ditukar.
  const actions = await page.evaluate(() => getActiveProject().storyboard.map(s => s.visualPrompt));
  assert.ok(actions[0].includes('staring at a blank laptop screen'), 'aksi scene 1 tetap ada');
  assert.ok(actions[3].includes('pointing gently downward'), 'aksi scene 4 tetap ada');

  // Kolom manual: ganti warna hijab, prompt ikut berubah (juga prompt gabungan Langkah 6).
  await viaPreset('mahasiswi-hijab');
  const manual = await page.evaluate(async () => {
    goToStep(2);
    const hair = document.getElementById('char-hair');
    hair.value = 'Hijab pashmina warna hijau sage';
    hair.dispatchEvent(new Event('input', { bubbles: true }));
    hair.dispatchEvent(new Event('change', { bubbles: true }));
    goToStep(4);
    await proceedToStoryboard();
    const proj = getActiveProject();
    goToStep(6);
    return {
      sheet: proj.character.sheet,
      prompts: proj.storyboard.map(s => s.visualPrompt),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s))
    };
  });
  assert.ok(manual.sheet.includes('hijau sage'), 'kolom manual memperbarui Character Sheet');
  manual.prompts.forEach((prompt, i) => {
    assert.ok(prompt.includes('hijau sage'), `scene ${i + 1} memakai warna hijab baru`);
    assert.ok(!prompt.includes('dusty pink'), `scene ${i + 1} tanpa warna hijab lama`);
  });
  manual.flow.forEach((prompt, i) => assert.ok(prompt.includes('hijau sage'), `prompt Langkah 6 scene ${i + 1} ikut berubah`));

  // Lewat stepper langsung (tanpa tombol Pecah ke Storyboard) juga ikut tersinkron.
  const viaStepper = await page.evaluate(() => {
    goToStep(2);
    applyCharacterPreset('cowok-genz');
    goToStep(5);
    const proj = getActiveProject();
    return proj.storyboard.every(s => s.visualPrompt.includes(proj.character.sheet));
  });
  assert.ok(viaStepper, 'pindah ke Langkah 5 lewat stepper ikut menyinkronkan karakter');
  assert.equal(await page.locator('#storyboard-stale-note').isHidden(), true, 'tanpa peringatan bila semua scene tersinkron');

  // Prompt yang bagian karakternya sudah diedit manual tidak diubah diam-diam: muncul peringatan.
  const stale = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.storyboard[1].visualPrompt = 'A young man walking in a park, medium shot, vertical 9:16';
    saveToStorage();
    goToStep(2);
    applyCharacterPreset('bapak-umkm');
    goToStep(5);
    return { prompt: proj.storyboard[1].visualPrompt, staleScenes: proj.storyboardStaleScenes };
  });
  assert.equal(stale.prompt, 'A young man walking in a park, medium shot, vertical 9:16', 'suntingan manual tidak ditimpa');
  assert.deepEqual(stale.staleScenes, [1], 'scene 2 ditandai masih memakai karakter lama');
  assert.equal(await page.locator('#storyboard-stale-note').isVisible(), true, 'peringatan karakter lama tampil');
  assert.ok((await page.locator('#storyboard-stale-text').textContent()).includes('scene 2'), 'peringatan menyebut scene 2');

  // Mengedit prompt hingga memuat sheet aktif menghapus peringatan.
  const sheetNow = await page.evaluate(() => getActiveProject().character.sheet);
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(1).click().catch(() => {});
  await page.getByRole('textbox', { name: 'Prompt visual scene 2' }).fill(`${sheetNow}, walking in a park, vertical 9:16`);
  assert.equal(await page.locator('#storyboard-stale-note').isHidden(), true, 'peringatan hilang setelah prompt diperbaiki');

  // Tersimpan setelah muat ulang.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const persisted = await page.evaluate(() => {
    const proj = getActiveProject();
    return proj.storyboardSheet === proj.character.sheet && proj.storyboard.every(s => s.visualPrompt.includes(proj.character.sheet));
  });
  assert.ok(persisted, 'sinkron karakter tersimpan setelah muat ulang');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'tanpa scroll horizontal di 375px');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-preset-storyboard: lulus');
} finally {
  await browser.close();
}
