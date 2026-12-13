// Uji P13v (Frame awal adegan, 1.27.0, 11 Des 2026):
// - 13v-1: acuan wajah frame awal dari Foto identitas (pose lama hanya cadangan), foto produk,
//   dan foto latar adegan sebagai acuan tempat.
// - 13v-2: kotak Frame awal adegan tampil di kartu adegan (bukan di lipatan Atur adegan) dan
//   bilah Frame awal punya tombol buat semua sekaligus dengan biaya di tombolnya.
// - 13v-3/4: adegan berframe otomatis memakai gambar dulu; Render menaruh frame awal di depan.
// - 13v-5/6: pose tidak wajib; Cek sebelum render punya item saran Frame awal adegan.
// Tanpa API Key asli: Gemini dijawab tiruan lokal lewat page.route, tidak ada permintaan keluar.
// Profil browser kosong. Butuh: npm run build. Tangkapan layar: SHOTS_DIR=<folder>.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const SHOTS = process.env.SHOTS_DIR || '';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const payloads = [];
    const escaped = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('requestfinished', req => { if (/generativelanguage|deepseek/.test(req.url()) && !req.url().includes('generativelanguage')) escaped.push(req.url()); });
    await page.route(/deepseek/, route => { escaped.push(route.request().url()); route.abort(); });
    await page.route('https://generativelanguage.googleapis.com/**', route => {
      payloads.push(JSON.parse(route.request().postData()));
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: PNG } }] } }] }) });
    });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); });
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const img = color => `(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; const x = c.getContext('2d'); x.fillStyle = '${color}'; x.fillRect(0, 0, 40, 60); return c.toDataURL('image/png'); })()`;

    // ===== 13v-5: pose opsional di Langkah 2 =====
    await page.evaluate(() => goToStep(2));
    assert.equal((await page.locator('#poses-title').textContent()).trim(), 'Acuan gerak (opsional)', `${tag}: judul pose opsional (13ab: Acuan gerak)`);
    assert.ok((await page.locator('[data-pose-optional]').textContent()).includes('Tidak wajib'), `${tag}: teks pose tidak wajib`);
    const front = await page.evaluate(img('#c33'));
    const half = await page.evaluate(img('#3c3'));
    const pose = await page.evaluate(img('#33c'));
    await page.evaluate(async ([f, h]) => {
      await writeIdentitySet(getActiveProject(), 'a', [{ id: 'set-front', label: 'Potret wajah depan', dataUrl: f }, { id: 'set-half-front', label: 'Setengah badan depan', dataUrl: h }]);
      getActiveProject().character.images = [];
      saveToStorage();
    }, [front, half]);
    assert.equal(await page.evaluate(() => characterPhotosReady(getActiveProject())), true, `${tag}: foto depan tanpa pose sudah cukup`);
    assert.equal(await page.evaluate(() => characterPhotosReady({ ...getActiveProject(), character: { setImages: [], images: [] } })), false, `${tag}: tanpa foto depan belum siap`);

    // ===== 13v-1: acuan dari Foto identitas, pose hanya cadangan, foto latar adegan =====
    const refs = await page.evaluate(async ([p, loc]) => {
      const proj = getActiveProject();
      proj.character.images = [{ id: 'closeup', label: '01', dataUrl: p }, { id: 'medium', label: '02', dataUrl: p }];
      proj.locationImages = [{ id: 'loc-wide', label: 'Wide', dataUrl: loc }];
      proj.sceneBgPhotos = ['loc-wide'];
      saveToStorage();
      const r0 = sceneReferenceImages(proj, 0);
      const r1 = sceneReferenceImages(proj, 1);
      const saved = proj.character.setImages;
      proj.character.setImages = [];
      const fallback = sceneReferenceImages(proj, 0).character.map(i => i.dataUrl);
      proj.character.setImages = saved;
      return { char: r0.character.map(i => i.dataUrl), loc0: r0.location.length, loc1: r1.location.length, fallback, prompt: buildSceneImagePrompt(proj, 0) };
    }, [pose, await page.evaluate(img('#999'))]);
    assert.deepEqual(refs.char, [front, half], `${tag}: acuan wajah dari wajah depan dan setengah badan depan`);
    assert.deepEqual(refs.fallback, [pose, pose], `${tag}: tanpa Foto identitas jatuh ke pose lama`);
    assert.equal(refs.loc0, 1, `${tag}: adegan 1 membawa foto latar`);
    assert.equal(refs.loc1, 0, `${tag}: adegan tanpa foto latar tidak menebak lokasi`);
    assert.ok(refs.prompt.includes('location reference photo'), `${tag}: prompt frame menyebut foto lokasi`);

    // ===== 13v-2: bilah dan kotak frame awal di Langkah 5 =====
    await page.evaluate(() => goToStep(6));
    const count = await page.evaluate(() => getActiveProject().storyboard.length);
    // P14c (1.34.0): frame awal lewat API berukuran 2K.
    const cost = (count * 0.101).toFixed(2).replace('.', ',');
    await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
    assert.ok(await page.locator('#scene-frames-bar').isVisible(), `${tag}: bilah Frame awal tampil`);
    assert.equal((await page.locator('#scene-frames-count').textContent()).trim(), `0 dari ${count} siap`, `${tag}: hitungan frame`);
    assert.equal((await page.locator('#btn-generate-frames-label').textContent()).trim(), `Buat ${count} frame awal (total sekitar US$${cost})`, `${tag}: tombol massal dengan biaya`);
    assert.equal(await page.locator('#storyboard-film-sheet [data-scene-frame]').count(), count, `${tag}: satu kotak frame per adegan`);
    assert.equal(await page.locator('[data-scene-adv] [data-scene-frame]').count(), 0, `${tag}: kotak frame tidak di lipatan Atur adegan`);
    assert.ok((await page.locator('[data-scene-frame="0"]').textContent()).includes('Frame awal adegan'), `${tag}: judul kotak frame`);
    // Tanpa API Key: pesan atur key, tanpa permintaan.
    await page.locator('#btn-generate-frames').click();
    assert.ok((await page.locator('#scene-frames-status').textContent()).startsWith('Atur API Key Gemini dulu'), `${tag}: tanpa key memberi pesan`);
    assert.equal(payloads.length, 0, `${tag}: tanpa key tidak ada permintaan`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 5 tanpa scroll horizontal`);
    if (SHOTS) await page.locator('#scene-frames-bar').screenshot({ path: resolve(SHOTS, `p13v-bar-${viewport.width}.png`) });

    // Dengan key uji lokal (bukan key pengguna): semua frame dibuat, Gemini dijawab tiruan.
    await page.evaluate(() => { apiSettings.gemini = 'kunci-uji-lokal'; renderStoryboard(); });
    await page.locator('#btn-generate-frames').click();
    await page.waitForFunction(n => (getActiveProject().sceneImages || []).length === n, count);
    await page.waitForFunction(() => !sceneFramesBulkBusy);
    assert.equal(payloads.length, count, `${tag}: satu permintaan per adegan`);
    const labels = payloads[0].contents[0].parts.filter(p => p.text).map(p => p.text);
    assert.equal(labels.filter(t => t === 'Character reference photo:').length, 2, `${tag}: dua foto identitas terkirim`);
    assert.ok(labels.includes('Location reference photo:'), `${tag}: foto latar adegan 1 terkirim`);
    assert.equal(payloads[0].generationConfig.imageConfig.aspectRatio, await page.evaluate(() => aspectFor(getActiveProject()).id), `${tag}: rasio mengikuti proyek`);
    assert.equal((await page.locator('#scene-frames-count').textContent()).trim(), `${count} dari ${count} siap`, `${tag}: semua frame siap`);
    assert.equal((await page.locator('#btn-generate-frames-label').textContent()).trim(), 'Semua frame awal sudah ada', `${tag}: tombol saat semua ada`);
    assert.equal(await page.locator('[data-scene-frame][data-frame-state="ready"]').count(), count, `${tag}: kotak frame berisi gambar`);
    if (SHOTS) await page.locator('#storyboard-film-sheet .film-scene').first().screenshot({ path: resolve(SHOTS, `p13v-adegan-${viewport.width}.png`) });

    // ===== 13v-3/4: gambar dulu otomatis per adegan, Render memakai frame =====
    await page.evaluate(async () => { await removeSceneImage(1); });
    const prompts = await page.evaluate(() => { const p = getActiveProject(); return [0, 1].map(i => buildFlowPrompt(p, p.storyboard[i])); });
    const first = await page.evaluate(() => IMAGE_FIRST_EN);
    assert.ok(prompts[0].includes(first), `${tag}: adegan berframe memakai gambar dulu`);
    assert.equal(prompts[1].includes(first), false, `${tag}: adegan tanpa frame tetap prompt biasa`);
    await page.evaluate(() => goToStep(7));
    // 13y-2: daftar Bahan per adegan dihapus; adegan berframe hanya diberi satu baris frame awal.
    const scene0 = page.locator('#flow-scenes .flow-scene').first();
    assert.equal(await scene0.locator('[data-scene-material="frame"]').count(), 1, `${tag}: adegan berframe menyebut frame awal`);
    assert.equal(await page.locator('[data-scene-materials]').count(), 0, `${tag}: tanpa daftar Bahan per adegan`);
    assert.ok((await scene0.textContent()).includes('Frames dan Ingredients adalah mode terpisah'), `${tag}: Render menjelaskan mode terpisah`);
    assert.ok((await page.locator('[data-render-frame="0"]').textContent()).includes('Frames to Video'), `${tag}: catatan Frames to Video`);
    assert.equal(await page.locator('#flow-scenes .flow-scene').nth(1).locator('[data-scene-material="frame"]').count(), 0, `${tag}: adegan tanpa frame tetap alur Sheet`);
    assert.ok(await noHorizontalScroll(), `${tag}: Render tanpa scroll horizontal`);

    // ===== 13v-5/6: Cek sebelum render =====
    const pre = await page.evaluate(() => Object.fromEntries(preflightItems(getActiveProject()).map(i => [i.id, i])));
    assert.equal(pre.frames.state, 'skip', `${tag}: frame belum lengkap hanya dilewati`);
    assert.ok(pre.frames.note.includes(`${count - 1} dari ${count} adegan punya frame awal`), `${tag}: catatan frame menyebut jumlah`);
    assert.equal(pre.assets.note.includes('pose'), false, `${tag}: aset tidak lagi menuntut pose`);
    assert.equal(Object.values(pre).filter(i => i.id === 'frames' && i.state === 'fail').length, 0, `${tag}: frame tidak pernah gagal`);
    await page.evaluate(async () => { await saveSceneImage(getActiveProject(), 1, getActiveProject().sceneImages[0].dataUrl); });
    assert.equal(await page.evaluate(() => preflightItems(getActiveProject()).find(i => i.id === 'frames').state), 'pass', `${tag}: semua frame ada, lolos`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(escaped, [], `${tag}: tanpa permintaan AI keluar`);
    await context.close();
  }
  console.log('test-p13v: lulus (frame awal dari Foto identitas dan foto latar, pose cadangan, bilah dan kotak frame, buat sekaligus, gambar dulu otomatis, Render dan Cek sebelum render, 375px dan 1440px)');
} finally {
  await browser.close();
}
