// Uji pilihan rasio video (5 Des 2026, dari tinjauan reel sinematik lanskap): proyek
// bisa memilih 9:16 atau 16:9 di Langkah 3, lalu prompt, gambar scene, panduan Flow,
// ekspor, dan backup ikut rasio itu. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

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
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const prompts = () => page.evaluate(() => {
    const proj = getActiveProject();
    return {
      stored: proj.storyboard.map(scene => scene.visualPrompt),
      final: proj.storyboard.map((scene, index) => realisticScenePrompt(proj, index)),
      flow: proj.storyboard.map(scene => buildFlowPrompt(proj, scene)),
      image: buildSceneImagePrompt(proj, 0)
    };
  });

  // 1. Langkah 3: bagian Rasio video, bawaan 9:16.
  await page.evaluate(() => goToStep(3));
  // 13y-3: rasio ada di Cara lanjutan Langkah 3.
  await page.locator('#format-adv > summary').click();
  assert.ok(await page.getByRole('heading', { name: 'Rasio video', exact: true }).isVisible(), 'judul Rasio video');
  const cards = page.locator('#aspect-options .aspect-card');
  assert.deepEqual(await cards.locator('strong').allTextContents(), ['Vertikal 9:16', 'Lanskap 16:9'], 'dua pilihan rasio');
  assert.equal(await cards.nth(0).getAttribute('aria-pressed'), 'true', '9:16 aktif sejak awal');
  const before = await prompts();
  assert.ok(before.final.every(text => text.includes('vertical 9:16')), 'prompt awal vertikal');
  assert.ok(before.image.includes('Create one vertical 9:16 still frame taken from an unedited iPhone video'), 'gambar scene awal vertikal');

  // 2. Pilih 16:9: prompt tersimpan dan prompt akhir ikut berubah tanpa susun ulang.
  await cards.nth(1).click();
  assert.equal(await cards.nth(1).getAttribute('aria-pressed'), 'true', '16:9 aktif');
  assert.equal(await page.evaluate(() => getActiveProject().aspectRatio), '16:9');
  assert.ok(await noHorizontalScroll(), 'Langkah 3 tanpa scroll horizontal di 375px');
  const wide = await prompts();
  assert.ok(wide.stored.every(text => text.includes('horizontal 16:9 widescreen') && !text.includes('vertical 9:16')), 'prompt tersimpan ditandai ulang');
  assert.ok(wide.final.every(text => text.includes('horizontal 16:9 widescreen') && !text.includes('9:16')), 'prompt akhir tanpa sisa 9:16');
  assert.ok(wide.flow.every(text => !text.includes('9:16')), 'prompt Flow tanpa sisa 9:16');
  assert.ok(wide.final[0].includes('16:9 widescreen video aesthetic'), 'penanda di Character Sheet contoh ikut lanskap');
  assert.equal(await page.evaluate(() => getActiveProject().character.sheet.includes('9:16 vertical video aesthetic')), true, 'Character Sheet tersimpan tidak diubah');
  assert.ok(wide.image.includes('Create one horizontal 16:9 widescreen still frame taken from an unedited iPhone video'), 'gambar scene lanskap');

  // 3. Langkah 6: ringkasan, pengantar, dan bingkai gambar scene lanskap.
  await page.evaluate(() => goToStep(6));
  // Ringkasan disembunyikan di HP, jadi yang diperiksa isinya.
  assert.ok((await page.locator('#storyboard-summary').textContent()).includes('16:9Rasio lanskap YouTube dan iklan'), 'ringkasan menampilkan 16:9');
  assert.ok((await page.locator('#storyboard-intro').textContent()).includes('lanskap 16:9'), 'pengantar menyebut lanskap 16:9');
  assert.ok(await page.locator('.scene-frame-box.is-wide').count() > 0, 'bingkai gambar scene lebar');
  const thumb = await page.locator('.film-scene.is-active .scene-frame-thumb').boundingBox();
  assert.ok(thumb && thumb.width > thumb.height, 'bingkai gambar scene melebar');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal di 375px');

  // 4. Langkah 7: panduan Flow dan pengingat cek memakai 16:9.
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('[data-flow-aspect]').first().textContent(), '16:9');
  assert.equal(await page.locator('[data-flow-aspect-row] .is-on').textContent(), '16:9', 'skema Flow menyalakan 16:9');
  assert.ok((await page.locator('[data-flow-aspect-note]').textContent()).includes('sudah 16:9'), 'catatan bawaan Flow');
  assert.ok((await page.locator('#step-7').textContent()).includes('Bahan · 16:9 · 360p · x1'), 'pengingat cek 16:9 (13y-1: 360p x1 dulu)');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 tanpa scroll horizontal di 375px');

  // 5. Ekspor teks dan backup membawa rasio.
  const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadPromptFormulaTxt())]);
  const txt = readFileSync(await download.path(), 'utf8');
  assert.ok(txt.includes('SCENE (LANSKAP 16:9, 8 DETIK PER ADEGAN, TOTAL'), 'ekspor menyebut lanskap');
  assert.ok(!/vertical 9:16/.test(txt), 'ekspor tanpa vertical 9:16');
  const backup = await page.evaluate(() => {
    const proj = getActiveProject();
    return [readBackupProject(JSON.parse(JSON.stringify(proj)), 'a').aspectRatio,
      readBackupProject({ ...JSON.parse(JSON.stringify(proj)), aspectRatio: '4:3' }, 'b').aspectRatio,
      readBackupProject({ ...JSON.parse(JSON.stringify(proj)), aspectRatio: undefined }, 'c').aspectRatio];
  });
  assert.deepEqual(backup, ['16:9', '9:16', '9:16'], 'backup menyimpan rasio dan menolak nilai asing');

  // 6. Kembali ke 9:16: prompt kembali vertikal, rasio tersimpan setelah muat ulang.
  await page.evaluate(() => goToStep(3));
  await cards.nth(0).click();
  const back = await prompts();
  assert.ok(back.final.every(text => text.includes('vertical 9:16') && !text.includes('16:9')), 'prompt kembali vertikal');
  await cards.nth(1).click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await page.evaluate(() => getActiveProject().aspectRatio), '16:9', 'rasio tersimpan setelah muat ulang');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-rasio-video: semua lolos');
} finally {
  await browser.close();
}
