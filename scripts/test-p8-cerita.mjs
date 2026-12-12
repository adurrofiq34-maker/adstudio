// Uji P8 (3 Des 2026): jenis produk "Cukup disebut" (produk tidak tampil).
// P13aa (1.31.0): isi lewat suara di Langkah 1 dihapus; uji ini memastikan panelnya hilang
// dan izin mikrofon ditutup. Tanpa API sungguhan. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaLanjutan } from './grup-v4.mjs';

const PHONE = /\b(smart)?phones?\b/i;
assert.ok(/microphone=\(\)/.test(readFileSync(resolve('dist/_headers'), 'utf8')), 'mikrofon ditutup, fitur suara sudah dihapus');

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

  // Isi lewat suara sudah tidak ada: tanpa tab, panel, atau fungsi perekam.
  assert.equal(await page.getByRole('heading', { name: 'Ceritakan lewat suara' }).count(), 0, 'panel cerita suara hilang');
  assert.equal(await page.locator('input[name="prod-entry"], #prod-story, #btn-story-record').count(), 0, 'tab dan tombol rekam hilang');
  assert.equal(await page.evaluate(() => typeof fillProductFromStory), 'undefined', 'fungsi isi dari cerita hilang');
  assert.ok(await page.getByRole('button', { name: 'Lihat contoh Scripta' }).isVisible(), 'contoh Scripta tetap bisa dimuat');
  assert.ok(await noHorizontalScroll(), 'Langkah 1 tanpa scroll horizontal di 375px');

  // Formulir diketik langsung, seperti jalur utama.
  await page.evaluate(() => toggleProjectsDrawer()); // 13y-2: Kosongkan pindah ke Proyek tersimpan
  await page.getByRole('button', { name: 'Kosongkan formulir produk' }).click();
  await page.getByRole('button', { name: 'Ya, kosongkan' }).click();
  await page.locator('#prod-name').fill('Nescafe Classic');
  await page.locator('#prod-benefit').fill('Bikin pagi lebih semangat');
  await page.locator('#prod-price').fill('Rp 25.000');
  await page.evaluate(() => { document.getElementById('prod-sheet').value = 'toples kaca tutup merah'; syncProductFromInputs(); });
  assert.equal(await page.evaluate(() => getActiveProject().product.name), 'Nescafe Classic', 'tersimpan ke proyek');
  assert.equal(await page.evaluate(() => 'story' in getActiveProject().product), false, 'field cerita tidak lagi disimpan');

  // Jenis "Cukup disebut": foto dan Product Sheet disembunyikan, tidak ada produk di prompt.
  await page.evaluate(() => {
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    getActiveProject().productImages = [{ id: 'prod-1', label: 'Foto utama', dataUrl: pixel }];
  });
  await page.locator('label', { hasText: 'Cukup disebut' }).click();
  assert.equal(await page.evaluate(() => getActiveProject().product.kind), 'disebut', 'jenis tersimpan');
  assert.ok(await page.locator('#product-visual-wrap').isHidden(), 'foto produk disembunyikan');
  assert.ok(await page.locator('#product-sheet-wrap').isHidden(), 'Product Sheet disembunyikan');
  assert.ok((await page.locator('#prod-kind-note').textContent()).includes('tidak tampil'), 'penjelasan jenis tampil');
  assert.ok(await noHorizontalScroll(), 'tiga pilihan jenis muat di 375px');

  const out = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.script = 'Capek ngurus pajak sendiri? Aku pakai jasa ini. Semua beres dalam seminggu. Klik link di bio ya!';
    fallbackStoryboardFor(proj);
    proj.flow = undefined;
    return {
      pose: buildManualPosePrompts()[2],
      scenes: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      sceneImage: buildSceneImagePrompt(proj, 2),
      flow: buildFlowPrompt(proj, proj.storyboard[0]),
      sb: storyboardPromptsFor(proj),
      refs: sceneReferenceImages(proj).product.length
    };
  });
  assert.ok(out.pose.includes('nothing held in the hands') && !PHONE.test(out.pose), 'pose 03 menjelaskan tanpa memegang');
  out.scenes.forEach((p, i) => assert.ok(!/holding the product|\bphone\b/i.test(p), `scene ${i + 1} tanpa produk dan HP`));
  assert.ok(out.sceneImage.includes('not shown') && !out.sceneImage.includes('product reference photo'), 'gambar scene tanpa foto produk');
  assert.ok(!out.flow.includes('product reference photo') && !out.flow.includes('Product details'), 'prompt Flow tanpa foto dan ciri produk');
  assert.equal(out.refs, 0, 'foto produk tidak dikirim');
  assert.ok(out.sb.systemPrompt.includes('tidak tampil di video') && out.sb.userQuery.includes('cukup disebut'), 'storyboard AI tahu produk cukup disebut');
  assert.ok(!out.sb.userQuery.includes('toples kaca'), 'Product Sheet tidak dikirim');

  await page.evaluate(() => goToStep(2));
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  assert.ok(await page.locator('#character-poses-grid').getByText('03. Menjelaskan').first().isVisible(), 'label pose 03 ikut berubah');

  // Backup menyimpan jenis "disebut"; backup lama yang masih membawa cerita tetap terbaca.
  const back = await page.evaluate(() => readBackupProject(JSON.parse(JSON.stringify(getActiveProject())), 'p9').product);
  assert.equal(back.kind, 'disebut', 'jenis disebut lolos backup');
  const old = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    raw.product.story = 'cerita dari versi lama';
    return readBackupProject(raw, 'p9-lama').product.name;
  });
  assert.equal(old, 'Nescafe Classic', 'backup lama dengan field cerita tetap terbaca');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P8 lolos: isi lewat suara hilang dan mikrofon ditutup, jenis Cukup disebut (formulir, pose, storyboard, gambar scene, Flow, backup, backup lama).');
} finally {
  await browser.close();
}
