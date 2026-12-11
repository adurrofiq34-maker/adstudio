// Uji P7 (3 Des 2026): Langkah 2 membaca produk. Pose 03 memegang produk sesuai jenisnya,
// kalimat HP hanya untuk produk aplikasi, foto produk ikut ke pembuatan pose 03, dan
// storyboard cadangan tidak lagi memakai HP untuk barang fisik. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaGrup } from './grup-v4.mjs';

const PHONE = /\b(smart)?phones?\b/i;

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

  // Contoh Scripta adalah aplikasi: pose 03 memegang HP, kolom warna HP tampil.
  assert.equal(await page.evaluate(() => productKindOf(getActiveProject().product)), 'aplikasi', 'Scripta tergolong aplikasi');
  assert.ok(await page.locator('#phone-color-wrap').isVisible(), 'warna HP tampil untuk aplikasi');
  const app = await page.evaluate(() => buildManualPosePrompts()[2]);
  assert.ok(app.includes('smartphone') && app.includes('"Scripta" app'), 'pose 03 aplikasi: HP menampilkan aplikasinya');

  // Ganti ke kopi: barang fisik, tanpa HP di pose 03 dan di storyboard cadangan.
  await page.evaluate(() => toggleProjectsDrawer()); // 13y-2: Kosongkan pindah ke Proyek tersimpan
  await page.locator('#btn-clear-product').click();
  // P13l: Kosongkan selalu lewat konfirmasi
  await page.getByRole('button', { name: 'Ya, kosongkan' }).click();
  assert.equal(await page.evaluate(() => getActiveProject().product.kind), 'fisik', 'formulir kosong kembali ke barang fisik');
  assert.ok(await page.locator('#phone-color-wrap').isHidden(), 'warna HP disembunyikan untuk barang fisik');
  await page.locator('#prod-name').fill('Nescafe Classic');
  await bukaGrup(page, '#product-adv');
  await page.locator('#prod-sheet').fill('glass jar of instant coffee with a red lid and red Nescafe label');
  assert.ok(await noHorizontalScroll(), 'Langkah 1 tanpa scroll horizontal di 375px');

  const fisik = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.script = 'Pagi-pagi ngantuk banget. Seduh Nescafe dulu biar melek. Rasanya pas dan wangi. Cek keranjang kuning ya!';
    fallbackStoryboardFor(proj);
    return {
      pose: buildManualPosePrompts()[2],
      scenes: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      onScreen: proj.storyboard.map(s => s.onScreenText)
    };
  });
  assert.ok(!PHONE.test(fisik.pose), 'pose 03 kopi tidak memegang HP');
  assert.ok(fisik.pose.includes('red Nescafe label'), 'pose 03 memakai Product Sheet');
  fisik.scenes.forEach((p, i) => {
    assert.ok(!PHONE.test(p), `scene ${i + 1} kopi tanpa HP`);
    assert.ok(!p.includes('app interface'), `scene ${i + 1} tanpa layar aplikasi`);
  });
  assert.ok(fisik.scenes[2].includes('holding the product'), 'scene 3 memegang produk');
  fisik.onScreen.forEach((t, i) => assert.ok(!/^Poin \d/.test(t) && t.length > 0, `teks layar scene ${i + 1} dari dialog`));

  // Mode Gemini: pose 03 mengirim foto produk, pose lain tidak.
  const sent = await page.evaluate(async () => {
    const proj = getActiveProject();
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    proj.productImages = [{ id: 'prod-1', label: 'Foto utama', dataUrl: pixel }];
    renderProductPhotos();
    apiSettings.gemini = 'uji';
    const calls = [];
    requestGeminiImage = async payload => {
      calls.push(payload.contents[0].parts);
      return { candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: pixel.split(',')[1] } }] } }] };
    };
    await generateCharacterSet();
    const prompt = buildManualPosePrompts()[2];
    return {
      products: calls.map(parts => parts.filter(p => p.text?.startsWith('Product reference photo')).length),
      pose3: calls[2].find(p => p.text)?.text || '',
      manual: prompt,
      note: document.getElementById('manual-prompt-list').textContent
    };
  });
  assert.deepEqual(sent.products, [0, 0, 1, 0], 'hanya pose 03 membawa foto produk');
  assert.ok(sent.pose3.includes('product reference photo') && !PHONE.test(sent.pose3), 'pose 03 Gemini memegang produk dari foto');
  assert.ok(sent.manual.includes('attached product photo'), 'prompt manual pose 03 minta foto produk dilampirkan');
  assert.ok(sent.note.includes('Lampirkan foto produk'), 'petunjuk lampirkan foto produk tampil');

  // Petunjuk storyboard AI menyebut jenis produk.
  const sb = await page.evaluate(() => storyboardPromptsFor(getActiveProject()));
  assert.ok(sb.systemPrompt.includes('bukan HP') && sb.userQuery.includes('barang fisik'), 'storyboard AI tahu produk fisik');
  assert.ok(!sb.systemPrompt.includes('holding the phone'), 'contoh tangan tidak lagi memegang HP');

  // Keterangan kegunaan tiap slot pose tampil di Langkah 2.
  await page.evaluate(() => goToStep(2));
  assert.equal(await page.locator('#character-poses-grid .pose-use').count(), 4, 'keterangan kegunaan 4 pose');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 tanpa scroll horizontal di 375px');

  // Backup lama tanpa jenis produk ditebak dari Product Sheet.
  const kinds = await page.evaluate(() => {
    const base = { ...JSON.parse(JSON.stringify(getActiveProject())), product: { name: 'X', sheet: 'A mobile writing app on a smartphone' }, storyboard: [] };
    return [readBackupProject(base, 'p1').product.kind, readBackupProject({ ...base, product: { name: 'Y', sheet: 'botol kaca' } }, 'p2').product.kind];
  });
  assert.deepEqual(kinds, ['aplikasi', 'fisik'], 'jenis produk dari backup lama');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P7 lolos: jenis produk, pose 03 memegang produk (manual dan Gemini), HP hanya untuk aplikasi, storyboard cadangan, keterangan pose, backup lama.');
} finally {
  await browser.close();
}
