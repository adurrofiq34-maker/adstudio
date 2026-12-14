// Uji P14c (tindak lanjut tinjauan Sheet Aksara vs adstudio, 1.34.0, 13 Des 2026):
// (a) Q1: foto sumber (foto depan, Acuan gerak, produk, lokasi, latar adegan, frame awal) disimpan utuh.
//     Salinan untuk Gemini API diperkecil hanya bila besar (apiInlineData).
// (b) Q9 + Q10: frame awal lewat API diminta 2K, disimpan apa adanya, dan memakai kunci cahaya video.
// (c) Q6: foto identitas lewat API memakai latar putih, cahaya keras satu arah, ekspresi netral.
// (d) Q2-Q5: prompt Muse yang ditanam mulai dari ### ROLE, langsung generate, tanpa strip, label Inggris.
// (e) Q7 + Q8: Render menaruh foto wajah depan sebagai acuan wajah utama (menu Karakter), Sheet pendukung,
//     jalur cadangan Bahan, foto wajah depan di folder utama ZIP, Sheet gabungan lebih lebar.
// Tanpa API Key sungguhan: Gemini dijawab tiruan lokal lewat page.route. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const TINY = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const payloads = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/deepseek|gemini\.google/, route => route.abort());
    await page.route('https://generativelanguage.googleapis.com/**', route => {
      payloads.push(JSON.parse(route.request().postData()));
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: TINY } }] } }] }) });
    });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); window.open = () => ({ opener: 1 }); });

    // Foto besar 3000 x 4000 berdetail (PNG), dibuat di kanvas halaman.
    await page.evaluate(async () => {
      const c = document.createElement('canvas'); c.width = 3000; c.height = 4000;
      const g = c.getContext('2d');
      for (let y = 0; y < c.height; y += 50) for (let x = 0; x < c.width; x += 60) {
        g.fillStyle = `rgb(${(x * 7 + y) % 255},${(y * 3) % 255},${(x + y * 5) % 255})`;
        g.fillRect(x, y, 60, 50);
      }
      const blob = await new Promise(r => c.toBlob(r, 'image/png'));
      window.__big = new File([blob], 'besar.png', { type: 'image/png' });
      window.__bigUrl = await readFileAsDataUrl(window.__big);
      window.__ev = () => ({ target: { files: [window.__big], value: 'x' } });
    });
    const bigBytes = await page.evaluate(() => window.__big.size);
    assert.ok(bigBytes < 10 * 1024 * 1024, `${tag}: berkas uji di bawah 10 MB (${bigBytes})`);

    // ===== (a) Q1: semua foto sumber disimpan utuh =====
    const stored = await page.evaluate(async () => {
      const proj = getActiveProject();
      await uploadIdentityPhoto(window.__ev(), 'set-front');
      await uploadManualPose(window.__ev(), POSE_DEFINITIONS[0].id);
      await uploadProductPhoto(window.__ev(), 'prod-1');
      if (proj.locks) proj.locks.location = '';
      await uploadLocationPhoto(window.__ev(), 'loc-wide');
      await uploadSceneBgPhoto(window.__ev(), 0);
      await uploadSceneImage(window.__ev(), 0);
      const p = getActiveProject();
      const same = img => Boolean(img) && img.dataUrl === window.__bigUrl;
      return {
        front: same(identityFrontImage(p.character)),
        pose: same((p.character.images || []).find(img => img.id === POSE_DEFINITIONS[0].id)),
        product: same((p.productImages || []).find(img => img.id === 'prod-1')),
        location: same((p.locationImages || []).find(img => img.id === 'loc-wide')),
        sceneBg: same((p.sceneBgImages || []).find(img => img.id === 'bg-1')),
        scene: same(sceneImageFor(p, 0))
      };
    });
    assert.deepEqual(stored, { front: true, pose: true, product: true, location: true, sceneBg: true, scene: true }, `${tag}: foto sumber tersimpan utuh, byte sama`);

    // Salinan untuk API diperkecil ke 2048 px JPEG; foto kecil dikirim apa adanya.
    const api = await page.evaluate(async () => {
      const big = await apiInlineData(window.__bigUrl);
      const small = await apiInlineData(`data:image/png;base64,${'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=='}`);
      const bmp = await createImageBitmap(await (await fetch(`data:${big.mimeType};base64,${big.data}`)).blob());
      return { mime: big.mimeType, w: bmp.width, h: bmp.height, chars: big.data.length, max: API_IMAGE_MAX_CHARS, smallMime: small.mimeType, bigChars: window.__bigUrl.length };
    });
    if (api.bigChars > api.max) {
      assert.equal(api.mime, 'image/jpeg', `${tag}: salinan API berupa JPEG`);
      assert.deepEqual([api.w, api.h], [1536, 2048], `${tag}: salinan API sisi panjang 2048 px`);
    }
    assert.equal(api.smallMime, 'image/png', `${tag}: foto kecil dikirim apa adanya`);

    // ===== (b) Q9 + Q10: frame awal 2K, utuh, kunci cahaya video =====
    await page.evaluate(() => { apiSettings.gemini = 'kunci-uji-lokal'; });
    const beforeFrame = payloads.length;
    await page.evaluate(() => removeSceneImage(0));
    await page.evaluate(() => generateSceneImage(0));
    await page.waitForFunction(() => !sceneImageBusy.has(0) && Boolean(sceneImageFor(getActiveProject(), 0)));
    assert.equal(payloads.length, beforeFrame + 1, `${tag}: satu permintaan frame awal`);
    const framePayload = payloads.at(-1);
    assert.equal(framePayload.generationConfig.imageConfig.imageSize, '2K', `${tag}: frame awal diminta 2K`);
    const frameText = framePayload.contents[0].parts.filter(p => p.text).map(p => p.text).join(' ');
    const lock = await page.evaluate(() => lightLockFor(getActiveProject()));
    assert.ok(frameText.includes(lock), `${tag}: frame awal memakai kunci cahaya video`);
    assert.ok(!/soft natural light|gentle realistic shadows/i.test(frameText), `${tag}: frame awal tanpa cahaya lembut`);
    for (const part of framePayload.contents[0].parts.filter(p => p.inlineData)) {
      assert.ok(part.inlineData.data.length <= api.max, `${tag}: foto acuan frame dalam batas ukuran API`);
    }
    assert.equal(await page.evaluate(() => sceneImageFor(getActiveProject(), 0).dataUrl), `data:image/png;base64,${TINY}`, `${tag}: frame hasil API disimpan apa adanya`);
    const frameCost = await page.evaluate(() => document.getElementById('btn-generate-frames-label')?.textContent || '');
    assert.ok(!frameCost.includes('0,067'), `${tag}: biaya frame bukan harga 1K (${frameCost})`);

    // ===== (c) Q6: foto identitas lewat API =====
    const beforeId = payloads.length;
    await page.evaluate(() => generateIdentityAngle('set-face-side'));
    await page.waitForFunction(() => !identityAngleBusy);
    assert.equal(payloads.length, beforeId + 1, `${tag}: satu permintaan foto identitas`);
    const idText = payloads.at(-1).contents[0].parts.find(p => p.text).text;
    assert.ok(idText.includes('seamless pure white background') && idText.includes('one hard key light'), `${tag}: identitas latar putih, cahaya keras`);
    assert.ok(!/softly lit|soft natural light/i.test(idText), `${tag}: identitas tanpa cahaya lembut`);
    // 1.37.0: semua sudut wajah memakai ekspresi netral (dulu close-up tertawa).
    const faces = await page.evaluate(() => ANGLE_SLOTS.filter(slot => slot.id.startsWith('set-face')).map(slot => slot.shot));
    assert.ok(faces.every(shot => /neutral relaxed expression/.test(shot) && !/laugh/i.test(shot)), `${tag}: sudut wajah netral`);
    await page.evaluate(() => { apiSettings.gemini = ''; });

    // ===== (d) Q2-Q5: prompt Muse tertanam =====
    const muse = await page.evaluate(() => ({ character: museSheetText('character'), product: museSheetText('product'), location: museSheetText('location') }));
    for (const [kind, text] of Object.entries(muse)) {
      assert.ok(text.startsWith('### ROLE'), `${tag}: ${kind} mulai dari ### ROLE`);
      assert.ok(!/Asal-usul|APA YANG BERUBAH|PERUBAHAN 1\.34/.test(text), `${tag}: ${kind} tanpa pembuka bahasa Indonesia`);
    }
    assert.ok(muse.character.includes('Do not ask for it again and do not ask for confirmation'), `${tag}: character langsung generate`);
    assert.ok(!/ask for these details in one concise message/.test(muse.character), `${tag}: character tidak menanyakan data lagi`);
    assert.ok(muse.character.includes('No text anywhere in the image') && !muse.character.includes('REQUIRED CHARACTER INFORMATION STRIP'), `${tag}: character tanpa strip di gambar`);
    assert.ok(!muse.product.includes('Fitur apa') && muse.product.includes('Do not ask any question before generating'), `${tag}: product langsung generate`);
    assert.ok(!muse.location.includes('Waktu di foto') && muse.location.includes('Do not ask any question before generating'), `${tag}: location langsung generate`);
    assert.ok(muse.location.includes('Label panels exactly **NORTH, EAST, SOUTH, WEST**') && !muse.location.includes('UTARA'), `${tag}: label lokasi bahasa Inggris`);

    // ===== (e) Q7 + Q8: Render =====
    await page.evaluate(() => goToStep(7));
    await page.waitForSelector('[data-face-anchor-list] li', { state: 'attached' });
    const render = await page.evaluate(() => {
      const flow = ensureFlowState(getActiveProject());
      return {
        charName: flow.charName,
        face: document.querySelector('[data-face-anchor-list]').textContent,
        faceBeforeSheets: Boolean(document.querySelector('[data-face-anchor-title]').compareDocumentPosition(document.querySelector('[data-sheet-total]')) & Node.DOCUMENT_POSITION_FOLLOWING),
        // Rapikan UX: ringkasan langkah di atas Render dibuang; isinya ada di langkah Siapkan.
        stepFace: document.getElementById('r7-setup').textContent,
        stepScene: document.querySelector('[data-flow-scene-pick]')?.textContent || '',
        register: document.getElementById('flow-character-menu-guide').textContent,
        backup: FLOW_UPLOAD_GUIDE_SOLO,
        sheetTarget: sheetFlowTarget(getActiveProject(), { kind: 'character', slot: 'a' })
      };
    });
    assert.ok(render.face.includes(`${render.charName}-wajah-depan.png`) && render.face.includes(`@${render.charName}`), `${tag}: foto wajah depan di daftar utama`);
    assert.ok(render.faceBeforeSheets, `${tag}: acuan wajah tampil sebelum Sheet`);
    assert.ok(render.stepFace.includes('menu Karakter') && render.stepFace.includes('tidak memotong kredit'), `${tag}: langkah daftar karakter`);
    assert.ok(render.stepScene.includes('lokasi adegan itu'), `${tag}: lokasi per adegan`);
    assert.ok(render.register.includes('pilih foto wajah depan') && render.register.includes('bukan Character Sheet'), `${tag}: menu Karakter memakai foto wajah depan`);
    assert.ok(render.backup.startsWith('Jalur cadangan') && render.backup.includes('foto wajah depan'), `${tag}: jalur cadangan Bahan`);
    assert.equal(render.sheetTarget.flowName, `@${render.charName}_sheet`, `${tag}: Character Sheet bernama sendiri`);
    assert.ok(!/lebih mirip/.test(await page.locator('#step-7').innerText()), `${tag}: tanpa klaim wajah lebih mirip`);

    const zip = await page.evaluate(async () => (await flowZipEntries(getActiveProject())).map(entry => entry.name));
    const faceName = `${render.charName}-wajah-depan.png`;
    assert.ok(zip.includes(faceName), `${tag}: foto wajah depan di folder utama ZIP`);
    assert.equal(zip.indexOf(faceName), 0, `${tag}: foto wajah depan di urutan pertama ZIP`);

    const widths = await page.evaluate(() => ({
      big: composedSheetWidth({ cols: 3, rows: 3, aspect: 4 / 3, width: 1500, meta: [1] }, [{ width: 2048, height: 2730 }]),
      small: composedSheetWidth({ cols: 3, rows: 3, aspect: 4 / 3, width: 1500, meta: [1] }, [{ width: 400, height: 500 }])
    }));
    assert.ok(widths.big > 3000 && widths.big <= 3300, `${tag}: Sheet gabungan melebar untuk foto 2K (${widths.big})`);
    assert.equal(widths.small, 1500, `${tag}: foto kecil tetap lebar minimum`);

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: tanpa scroll horizontal`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('Uji P14c lolos: foto sumber dan frame awal disimpan utuh, salinan API diperkecil; frame awal 2K dengan kunci cahaya video; foto identitas latar putih cahaya keras ekspresi netral; prompt Muse mulai dari ROLE, langsung generate, tanpa strip, label Inggris; Render menaruh foto wajah depan sebagai acuan utama, Sheet pendukung, jalur cadangan, ZIP, Sheet gabungan lebih lebar; 375px dan 1440px.');
} finally {
  await browser.close();
}
