// Uji P8 (3 Des 2026): cerita lewat suara mengisi formulir Langkah 1, dan jenis produk
// "Cukup disebut" (produk tidak tampil). Pengenal suara dan AI dipalsukan, tanpa API sungguhan.
// Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaTabSuara, bukaLanjutan } from './grup-v4.mjs';

const PHONE = /\b(smart)?phones?\b/i;
assert.ok(/microphone=\(self\)/.test(readFileSync(resolve('dist/_headers'), 'utf8')), 'mikrofon diizinkan untuk situs sendiri');

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await pasangLisensiUji(context);
  // Pengenal suara palsu: mengucapkan dua potong kalimat lalu berhenti saat diminta.
  await context.addInitScript(() => {
    class FakeRecognition {
      start() {
        this.started = (this.started || 0) + 1;
        window.__fakeRec = this;
        if (this.started > 1) return;
        setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'Produkku namanya nes kafe klasik kopi instan' }], { isFinal: true })] }), 50);
        setTimeout(() => this.onresult?.({ resultIndex: 1, results: [null, Object.assign([{ transcript: 'harganya dua puluh lima ribu' }], { isFinal: true })] }), 100);
      }
      stop() { setTimeout(() => this.onend?.(), 10); }
    }
    window.SpeechRecognition = FakeRecognition;
    window.webkitSpeechRecognition = FakeRecognition;
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  // Panel cerita menggantikan kartu Scripta; contoh Scripta tetap ada sebagai tautan kecil.
  // v4: panel cerita ada di tab "Lewat suara", jadi tab itu dipilih dulu.
  await bukaTabSuara(page);
  assert.ok(await page.getByRole('heading', { name: 'Ceritakan lewat suara' }).isVisible(), 'panel cerita tampil');
  assert.equal(await page.getByText('Coba dulu dengan Scripta').count(), 0, 'kartu Scripta lama hilang');
  assert.ok(await page.getByRole('button', { name: 'Lihat contoh Scripta' }).isVisible(), 'contoh Scripta tetap bisa dimuat');
  assert.ok((await page.locator('#prod-story').inputValue()).includes('Scripta'), 'cerita contoh Scripta terisi');
  assert.ok(await noHorizontalScroll(), 'Langkah 1 tanpa scroll horizontal di 375px');

  // Rekam: transkrip masuk ke kotak, timer tampil, berhenti saat Selesai merekam.
  await page.evaluate(() => toggleProjectsDrawer()); // 13y-2: Kosongkan pindah ke Proyek tersimpan
  await page.getByRole('button', { name: 'Kosongkan formulir produk' }).click();
  await page.getByRole('button', { name: 'Ya, kosongkan' }).click();
  assert.equal(await page.locator('#prod-story').inputValue(), '', 'cerita ikut dikosongkan');
  await page.locator('#btn-story-record').click();
  assert.equal(await page.locator('#btn-story-record').getAttribute('aria-pressed'), 'true', 'tombol rekam aktif');
  assert.ok(await page.locator('#story-record-time').isVisible(), 'timer rekam tampil');
  await page.waitForFunction(() => document.getElementById('prod-story').value.includes('dua puluh lima ribu'));
  // Chrome berhenti sendiri saat hening: rekaman dilanjutkan selama pengguna belum menekan Selesai.
  await page.evaluate(() => window.__fakeRec.onend());
  assert.equal(await page.evaluate(() => window.__fakeRec.started), 2, 'rekaman dilanjutkan setelah jeda hening');
  await page.getByRole('button', { name: 'Selesai merekam' }).click();
  await page.waitForFunction(() => document.getElementById('btn-story-record').getAttribute('aria-pressed') === 'false' && document.getElementById('story-status').textContent.startsWith('Rekaman selesai'));
  assert.equal(await page.locator('#prod-story').inputValue(), 'Produkku namanya nes kafe klasik kopi instan harganya dua puluh lima ribu', 'transkrip utuh');
  { const st = await page.locator('#story-status').textContent(); assert.ok(st.includes('Isi formulir dari cerita'), 'petunjuk langkah berikutnya: ' + st); }

  // Tanpa API Key: cerita tetap tersimpan, pesan ramah.
  await page.getByRole('button', { name: 'Isi formulir dari cerita' }).click();
  assert.ok((await page.locator('#story-status').textContent()).includes('butuh API Key'), 'tanpa kunci: pesan ramah');
  assert.equal(await page.evaluate(() => getActiveProject().product.story), 'Produkku namanya nes kafe klasik kopi instan harganya dua puluh lima ribu', 'cerita tersimpan di proyek');

  // Dengan AI (dipalsukan): kolom terisi, kolom yang tidak disebut dibiarkan.
  const sent = await page.evaluate(async () => {
    apiSettings.deepseek = 'uji';
    let seen = null;
    requestText = async (system, user, json) => {
      seen = { system, user, json };
      return JSON.stringify({ name: 'Nescafe Classic', pronunciation: 'NES-ka-fe', benefit: 'Bikin melek — pagi lebih semangat', price: 'Rp 25.000', audience: '', problem: '', kind: 'fisik', sheet: 'toples kaca tutup merah' });
    };
    await fillProductFromStory();
    return seen;
  });
  assert.ok(sent.json && sent.system.includes('json') && sent.user.includes('nes kafe'), 'cerita dikirim ke AI dalam mode JSON');
  assert.equal(await page.locator('#prod-name').inputValue(), 'Nescafe Classic', 'nama terisi');
  assert.equal(await page.locator('#prod-pronunciation').inputValue(), 'NES-ka-fe', 'cara baca terisi');
  assert.equal(await page.locator('#prod-price').inputValue(), 'Rp 25.000', 'harga terisi');
  assert.ok(!(await page.locator('#prod-benefit').inputValue()).includes('—'), 'tanpa em dash');
  assert.equal(await page.locator('#prod-sheet').inputValue(), 'toples kaca tutup merah', 'Product Sheet terisi untuk barang fisik');
  const status = await page.locator('#story-status').textContent();
  assert.ok(status.includes('5 kolom terisi') && status.includes('target pembeli') && status.includes('masalah'), `status menyebut kolom yang belum ada: ${status}`);
  assert.equal(await page.evaluate(() => getActiveProject().product.name), 'Nescafe Classic', 'tersimpan ke proyek');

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

  // Backup menyimpan cerita dan jenis "disebut".
  const back = await page.evaluate(() => readBackupProject(JSON.parse(JSON.stringify(getActiveProject())), 'p9').product);
  assert.equal(back.kind, 'disebut', 'jenis disebut lolos backup');
  assert.ok(back.story.includes('nes kafe'), 'cerita lolos backup');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P8 lolos: cerita lewat suara (rekam, lanjut saat hening, tanpa kunci, isi formulir, tanpa em dash), jenis Cukup disebut (formulir, pose, storyboard, gambar scene, Flow, backup), izin mikrofon.');
} finally {
  await browser.close();
}
