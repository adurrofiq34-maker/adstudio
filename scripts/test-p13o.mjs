// Uji P13o (adopsi Aksara, 1.21.0, 10 Des 2026):
// - 13o-1: tanpa "faint acne scars" dan "visible pores"; kunci cahaya keras + WB netral
//   sekali per prompt; frasa lama yang tersimpan tidak ikut keluar.
// - Perbaikan template: Character Sheet tidak dobel, tanpa klaim foto referensi produk
//   saat 0 foto, nama produk tanpa "(Salinan)".
// - 13o-2: peringatan Hook Lock muncul dan hilang dengan benar.
// - 13o-3: keadaan awal adegan N+1 mengikuti keadaan akhir adegan N; override memberi
//   peringatan; ketiganya ada di ekspor.
// - 13o-4: satu Gaya konten di Langkah 3, prompt berubah UGC ke Commercial.
// - 13o-5: preflight lolos/kurang dari data proyek, QC Pass/Revise/Fail dengan saran.
// - 13o-6: ID dan peran di slot foto dan di tiap adegan.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaAturAdegan } from './grup-v4.mjs';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const OLD_SKIN = 'realistic skin texture, visible pores, faint acne scars, natural imperfections, no airbrushed plastic skin';
const HOOK = 'Tiga langkah mudah bikin naskah konten supaya kamu tidak buntu ide lagi.';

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
    const aiCalls = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/generativelanguage|deepseek/.test(req.url())) aiCalls.push(req.url()); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); });
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

    // ===== 13o-1: kulit dan kunci cahaya =====
    const light = await page.evaluate(([oldSkin]) => {
      const proj = getActiveProject();
      proj.storyboard[1].visualPrompt = `${proj.storyboard[1].visualPrompt}, ${oldSkin}`;
      const plain = proj.storyboard.map((_, i) => realisticScenePrompt(proj, i));
      ensureFormula(proj).on = true;
      const formula = proj.storyboard.map((_, i) => realisticScenePrompt(proj, i));
      const flow = proj.storyboard.map(scene => buildFlowPrompt(proj, scene));
      const txt = promptFormulaText(proj);
      proj.formula.on = false;
      const poses = buildPosePrompts().join(' ');
      const animated = JSON.parse(JSON.stringify(proj));
      animated.formatId = 'animasi';
      // 1.38.0: kunci cahaya bersumber dari lokasi per adegan; lampu studio lama hanya untuk Commercial.
      return { plain, formula, flow, txt, poses, animated: realisticScenePrompt(animated, 0), locks: proj.storyboard.map((_, i) => lightLockFor(proj, i)), studio: LIGHT_LOCK };
    }, [OLD_SKIN]);
    for (const [name, list] of [['biasa', light.plain], ['formula', light.formula], ['Flow', light.flow]]) {
      list.forEach((text, i) => {
        assert.ok(!/faint acne scars|visible pores|natural imperfections/i.test(text), `${tag}: prompt ${name} adegan ${i + 1} tanpa frasa jerawat`);
        assert.equal(text.split(light.locks[i]).length - 1, 1, `${tag}: kunci cahaya sekali di prompt ${name} adegan ${i + 1}`);
        assert.ok(!text.includes(light.studio), `${tag}: prompt ${name} adegan ${i + 1} tanpa lampu studio`);
      });
    }
    light.locks.forEach((lock, i) => assert.ok(/coming through the window|direct sunlight|strongest real light source/.test(lock) && lock.includes('crisp natural edge') && lock.includes('neutral white balance') && lock.includes('skin tone matches the character reference') && !/key light|fill light/.test(lock), `${tag}: isi kunci cahaya adegan ${i + 1} bersumber dari tempat`));
    assert.ok(!/faint acne scars/i.test(light.txt) && !/faint acne scars/i.test(light.poses), `${tag}: ekspor dan prompt pose tanpa frasa jerawat`);
    assert.ok(!light.animated.includes(light.lock), `${tag}: format animasi tanpa kunci cahaya foto`);

    // ===== Perbaikan template kecil =====
    const tpl = await page.evaluate(() => {
      const proj = getActiveProject();
      const sheet = proj.character.sheet;
      const scene = proj.storyboard[2];
      const before = scene.visualPrompt;
      scene.visualPrompt = `${sheet}, ${sheet.replace(/aesthetic$/, 'aesthetic .')} She holds the product from the reference photo, a smartphone showing the app, close-up shot`;
      proj.productImages = [];
      proj.product.name = 'Scripta (Salinan)';
      const prompt = realisticScenePrompt(proj, 2);
      const txt = promptFormulaText(proj);
      const body = sheet.slice(0, 60);
      const out = { count: prompt.split(body).length - 1, prompt, txt, file: promptFormulaFileName(proj) };
      scene.visualPrompt = before;
      proj.product.name = 'Scripta';
      return out;
    });
    assert.equal(tpl.count, 1, `${tag}: Character Sheet hanya sekali per adegan`);
    assert.ok(!tpl.prompt.includes('from the reference photo'), `${tag}: tanpa klaim foto referensi saat 0 foto produk`);
    assert.ok(tpl.prompt.includes('described by the Product Sheet text only, no reference photo'), `${tag}: produk dijelaskan lewat Product Sheet saja`);
    assert.ok(!tpl.txt.includes('(Salinan)'), `${tag}: ekspor tanpa (Salinan)`);
    assert.ok(tpl.txt.includes('Produk: Scripta\n') && tpl.txt.includes('Cara baca nama produk: Scripta, pronounced'), `${tag}: nama produk bersih di Produk dan Cara baca`);
    assert.equal(tpl.file, 'prompt-formula-scripta.txt', `${tag}: nama file tanpa salinan`);

    // ===== 13o-2: Hook Lock =====
    await page.evaluate(() => goToStep(5));
    const warn = page.locator('#hook-lock-warning');
    assert.equal(await warn.isVisible(), false, `${tag}: tanpa hook tidak ada peringatan`);
    await page.locator('#hook-line').fill(HOOK);
    await page.locator('#script-editor').fill(`${HOOK} Angkat tiga jari kalian sekarang.\n\nParagraf kedua.`);
    assert.equal(await warn.isVisible(), false, `${tag}: kalimat pertama sama, peringatan hilang`);
    await page.locator('#script-editor').fill(`Tiga langkah gampang bikin naskah konten supaya kamu tidak buntu ide lagi. Angkat tiga jari.\n\nParagraf kedua.`);
    assert.equal(await warn.isVisible(), true, `${tag}: kalimat pertama beda, peringatan muncul`);
    assert.equal(await warn.textContent(), 'Kalimat pertama naskah berbeda dengan hook. Hook harus menjadi kalimat pertama yang diucapkan.', `${tag}: teks peringatan`);
    assert.ok((await page.evaluate(() => getActiveProject().script)).startsWith('Tiga langkah gampang'), `${tag}: naskah tidak diubah otomatis`);
    await page.locator('#script-editor').fill(`${HOOK} Angkat tiga jari kalian sekarang.\n\nParagraf kedua.`);
    assert.equal(await warn.isVisible(), false, `${tag}: disamakan lagi, peringatan hilang`);
    await page.locator('#script-editor').fill(`Kalimat lain dulu. ${HOOK}`);
    assert.equal(await warn.isVisible(), true, `${tag}: hook di kalimat kedua tetap diperingatkan`);
    await page.locator('#hook-line').fill('');
    assert.equal(await warn.isVisible(), false, `${tag}: hook dikosongkan, tidak ada peringatan`);
    await page.locator('#hook-line').fill(HOOK);
    assert.ok(await page.evaluate(() => hookLineQuery(getActiveProject()).includes('WAJIB persis')), `${tag}: hook ikut permintaan AI naskah`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 5 tanpa scroll horizontal`);

    // ===== 13o-3: Keadaan awal, akhir, handoff =====
    await page.evaluate(() => goToStep(6));
    await page.waitForSelector('.film-link', { state: 'attached' });
    const states = await page.evaluate(() => {
      const proj = getActiveProject();
      return { end1: sceneEndFrame(proj, 0), start2: document.querySelector('[data-start-state="1"]').value, handoff1: document.querySelector('[data-handoff="0"]').value };
    });
    assert.ok(states.end1, `${tag}: adegan 1 punya keadaan akhir`);
    assert.equal(states.start2, states.end1, `${tag}: keadaan awal adegan 2 = keadaan akhir adegan 1`);
    assert.ok(states.handoff1.includes(states.end1), `${tag}: handoff bawaan dari keadaan akhir`);
    await bukaAturAdegan(page, 0);
    await page.locator('textarea[aria-label="Posisi akhir scene 1"]').fill('holding the phone up to the lens with both hands, wide surprised eyes');
    const follow = await page.evaluate(() => ({
      start2: document.querySelector('[data-start-state="1"]').value,
      prompt2: realisticScenePrompt(getActiveProject(), 1),
      warn: !document.querySelector('[data-start-warning="1"]').classList.contains('hidden')
    }));
    assert.equal(follow.start2, 'holding the phone up to the lens with both hands, wide surprised eyes', `${tag}: keadaan awal adegan 2 ikut berubah`);
    assert.ok(follow.prompt2.includes('(holding the phone up to the lens with both hands, wide surprised eyes)'), `${tag}: prompt adegan 2 ikut tersambung`);
    assert.equal(follow.warn, false, `${tag}: tanpa override tidak ada peringatan`);
    // Override keadaan awal adegan 2 lalu ubah lagi adegan 1: peringatan muncul.
    await page.evaluate(() => { updateSceneField(1, 'startState', 'standing by the window, hands in pockets'); });
    await page.locator('textarea[aria-label="Posisi akhir scene 1"]').fill('leaning on the desk, smiling at the lens');
    const mismatch = await page.evaluate(() => ({
      warn: !document.querySelector('[data-start-warning="1"]').classList.contains('hidden'),
      prompt2: realisticScenePrompt(getActiveProject(), 1),
      txt: promptFormulaText(getActiveProject())
    }));
    assert.equal(mismatch.warn, true, `${tag}: override beda dari keadaan akhir adegan 1, peringatan muncul`);
    assert.ok(mismatch.prompt2.includes('(standing by the window, hands in pockets)'), `${tag}: prompt memakai keadaan awal yang diketik`);
    assert.ok(mismatch.txt.includes('Keadaan awal: standing by the window, hands in pockets (PERINGATAN'), `${tag}: ekspor memuat keadaan awal dan peringatannya`);
    assert.ok(mismatch.txt.includes('Keadaan akhir: leaning on the desk, smiling at the lens'), `${tag}: ekspor memuat keadaan akhir`);
    assert.ok(/Handoff: the next clip starts from: leaning on the desk/.test(mismatch.txt), `${tag}: ekspor memuat handoff`);
    await page.evaluate(() => { updateSceneField(1, 'startState', ''); });
    assert.equal(await page.evaluate(() => sceneStartState(getActiveProject(), 1)), 'leaning on the desk, smiling at the lens', `${tag}: override dikosongkan, kembali mengikuti adegan 1`);

    // ===== 13o-4: satu Gaya konten =====
    await page.evaluate(() => goToStep(3));
    assert.equal(await page.locator('#content-style-more').evaluate(el => el.open), false, `${tag}: Gaya lain terlipat`);
    await page.evaluate(() => { document.getElementById('content-style-more').open = true; });
    assert.equal(await page.locator('#content-style').isVisible(), true, `${tag}: pilihan Gaya konten di Langkah 3`);
    assert.equal(await page.locator('#content-style option').count(), 11, `${tag}: 11 gaya konten (13z: Raw Amateur ke-11)`);
    assert.equal(await page.locator('#visual-style-4, #visual-style-6, [data-visual-style]').count(), 0, `${tag}: Gaya visual lama tidak ada lagi di Langkah 4 dan 6`);
    await page.locator('#content-style').selectOption('ugc');
    const ugc = await page.evaluate(() => ({ prompt: realisticScenePrompt(getActiveProject(), 0), saved: getActiveProject().contentStyle }));
    assert.equal(ugc.saved, 'ugc', `${tag}: pilihan tersimpan`);
    assert.ok(ugc.prompt.includes('irregular hand shake') && ugc.prompt.includes('up-and-down bob from breathing') && ugc.prompt.includes('framing corrections that land a fraction of a second late'), `${tag}: UGC berisi handheld yang terasa`);
    assert.ok(!/micro-jitter/.test(ugc.prompt), `${tag}: bukan sekadar micro-jitter`);
    await page.locator('#content-style').selectOption('commercial');
    const tvc = await page.evaluate(() => {
      const proj = getActiveProject();
      ensureFormula(proj).on = true;
      const formula = realisticScenePrompt(proj, 0);
      proj.formula.on = false;
      return { prompt: realisticScenePrompt(proj, 0), formula };
    });
    assert.ok(tvc.prompt.includes('deliberate product-led framing') && tvc.prompt.includes('hero close-up of the product'), `${tag}: Commercial memakai framing produk terarah`);
    assert.ok(!tvc.prompt.includes('irregular hand shake'), `${tag}: arahan UGC hilang saat ganti ke Commercial`);
    assert.ok(/02 Camera Movement: controlled camera on a tripod/.test(tvc.formula), `${tag}: blok kamera formula ikut gaya`);
    assert.equal(tvc.formula.split('controlled camera on a tripod').length - 1, 1, `${tag}: arahan kamera tidak dobel di formula`);
    await page.locator('#content-style').selectOption('review');
    assert.ok((await page.evaluate(() => realisticScenePrompt(getActiveProject(), 0))).includes('hand-to-product contact readable'), `${tag}: Product review menekankan kontak tangan`);
    await page.evaluate(() => goToStep(6));
    const meta = await page.locator('[data-scene-meta="0"]').textContent();
    assert.ok(meta.includes('Product review / demonstrasi') && meta.includes('dipilih di Langkah 3'), `${tag}: adegan menyebut gaya dan asalnya`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 6 tanpa scroll horizontal`);

    // ===== 13o-6: ID dan peran referensi =====
    await page.evaluate(pixel => {
      const proj = getActiveProject();
      proj.character.setImages = [{ id: 'set-front', dataUrl: pixel }];
      proj.character.images = [{ id: proj.character.images?.[0]?.id || 'closeup', dataUrl: pixel }];
      proj.productImages = [{ id: 'prod-1', dataUrl: pixel }];
      goToStep(2);
    }, PIXEL);
    await page.waitForSelector('[data-identity-row="set-front"]', { state: 'attached' });
    assert.equal(await page.locator('[data-identity-row="set-front"] [data-ref-id]').first().textContent(), 'CHAR_01 · Identitas karakter', `${tag}: slot foto identitas berlabel CHAR_01`);
    // 1.37.0: petak Detail pakaian dihapus (tidak punya pasangan panel Sheet); pakaian ada di Character Sheet.
    assert.equal(await page.locator('[data-identity-row="set-detail"]').count(), 0, `${tag}: petak detail pakaian sudah tidak ada`);
    assert.ok(await page.locator('#location-photos-grid [data-ref-id="LOC_01"]').count() > 0, `${tag}: slot lokasi berlabel LOC_01`);
    await page.evaluate(() => goToStep(1));
    assert.ok(await page.locator('#product-photos-grid [data-ref-id="PROD_01"]').count() === 4, `${tag}: slot produk berlabel PROD_01`);
    await page.evaluate(() => goToStep(6));
    const refs = await page.locator('[data-scene-refs="0"]').textContent();
    assert.ok(refs.startsWith('Foto yang dipakai di adegan ini: CHAR_01 depan'), `${tag}: adegan menyebut CHAR_01 depan`);
    assert.ok(refs.includes('PROD_01 depan') && refs.includes('LOC_01') && refs.includes('LOOK_01'), `${tag}: adegan menyebut PROD_01, LOC_01, LOOK_01`);
    const txtRefs = await page.evaluate(() => promptFormulaText(getActiveProject()));
    assert.ok(txtRefs.includes('LOC_01 (Lokasi): hanya untuk lokasi, tidak boleh dipakai sebagai acuan wajah'), `${tag}: ekspor memuat wewenang tiap aset`);
    assert.ok(txtRefs.includes('Referensi adegan ini: CHAR_01 depan'), `${tag}: ekspor memuat referensi per adegan`);

    // ===== 13o-5: preflight dan QC =====
    await page.evaluate(() => goToStep(7));
    const state = id => page.locator(`[data-preflight="${id}"]`).getAttribute('data-state');
    assert.equal(await state('style'), 'pass', `${tag}: gaya dipilih lolos`);
    assert.equal(await state('duration'), 'pass', `${tag}: durasi 8 detik lolos`);
    assert.equal(await state('assets'), 'pass', `${tag}: aset lengkap lolos`);
    assert.equal(await state('promise'), 'pass', `${tag}: naskah contoh tanpa janji berisiko`);
    const hookState = await state('hook');
    assert.ok(['pass', 'fail'].includes(hookState), `${tag}: hook diperiksa karena diisi`);
    await page.evaluate(() => {
      const proj = getActiveProject();
      proj.hookLine = proj.script.split(/(?<=[.!?])\s/)[0];
      proj.script = `${proj.script} Dijamin 100% langsung laku.`;
      delete proj.contentStyle;
      proj.productImages = [];
      proj.character.setImages = [];
      renderFlowWorkbench();
    });
    assert.equal(await state('hook'), 'pass', `${tag}: hook sama dengan kalimat pertama lolos`);
    // 13s-1: gaya bawaan format dihitung sebagai pilihan dan ditulis (default).
    assert.equal(await state('style'), 'pass', `${tag}: gaya default lolos`);
    assert.match(await page.locator('[data-preflight="style"]').textContent(), /\(default\).*Ganti di Langkah 3/, `${tag}: gaya default menyebut asal dan cara ganti`);
    assert.equal(await state('assets'), 'fail', `${tag}: aset kurang`);
    assert.match(await page.locator('[data-preflight="assets"]').textContent(), /foto depan atau Character Sheet karakter \(Langkah 2\).*foto produk atau Product Sheet \(Langkah 1\)/, `${tag}: aset menyebut yang kurang (13y-4: bahasa sehari-hari)`);
    assert.equal(await page.locator('[data-preflight="assets"] [data-preflight-fix]').count(), 2, `${tag}: aset punya tombol ke slot karakter dan produk`);
    assert.equal(await state('promise'), 'fail', `${tag}: janji berisiko terdeteksi`);
    assert.match(await page.locator('[data-preflight="promise"]').textContent(), /"dijamin".*"100%"/, `${tag}: janji berisiko disebut`);
    assert.match(await page.locator('#preflight-summary').textContent(), /belum lolos/, `${tag}: ringkasan preflight`);
    await page.evaluate(() => { getActiveProject().hookLine = ''; renderFlowWorkbench(); });
    assert.equal(await state('hook'), 'skip', `${tag}: hook kosong dilewati`);

    // QC per adegan. Rapikan UX: tombol Pass, Revise, Fail dibuang. Setelah klip jadi muncul satu
    // pertanyaan "Ada masalah di klip ini?" yang memberi satu saran perbaikan.
    assert.equal(await page.locator('[data-qc-status-btn]').count(), 0, `${tag}: tanpa tombol Pass, Revise, Fail`);
    assert.equal(await page.locator('[data-qc="1"]').isVisible(), false, `${tag}: QC tersembunyi sebelum klip jadi`);
    await page.evaluate(() => [0, 1, 2].forEach(i => toggleFlowSceneDone(i, true)));
    assert.equal(await page.locator('[data-qc-issue="1"]').isVisible(), true, `${tag}: pertanyaan masalah muncul setelah klip jadi`);
    assert.equal(await page.locator('[data-qc-fix="1"]').isVisible(), false, `${tag}: tanpa masalah, tanpa saran`);
    const before = await page.evaluate(() => JSON.stringify({ sb: getActiveProject().storyboard, flow: getActiveProject().flow }));
    await page.locator('[data-qc-issue="1"]').selectOption('yellow');
    assert.match(await page.locator('[data-qc-fix="1"]').textContent(), /neutral white balance.*adegan ini saja/, `${tag}: saran perbaikan kuning untuk adegan itu saja`);
    await page.locator('[data-qc-issue="2"]').selectOption('face');
    assert.match(await page.locator('[data-qc-fix="2"]').textContent(), /CHAR_01/, `${tag}: saran wajah berubah memakai CHAR_01`);
    const after = await page.evaluate(() => ({ data: JSON.stringify({ sb: getActiveProject().storyboard, flow: getActiveProject().flow }), qc: qcOf(getActiveProject()).slice(0, 3).map(q => q.issue) }));
    assert.equal(after.data, before, `${tag}: data generate tidak berubah oleh QC`);
    assert.deepEqual(after.qc, ['', 'yellow', 'face'], `${tag}: QC tersimpan`);
    const backup = await page.evaluate(() => readBackupProject(JSON.parse(JSON.stringify(getActiveProject())), 'b1'));
    assert.deepEqual(backup.qc.slice(0, 3).map(q => q.issue), after.qc, `${tag}: QC ikut backup`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 7 tanpa scroll horizontal`);

    // Proyek lama tanpa field baru tetap terbuka.
    const legacy = await page.evaluate(() => {
      const raw = JSON.parse(JSON.stringify(getActiveProject()));
      ['hookLine', 'contentStyle', 'qc'].forEach(key => delete raw[key]);
      raw.storyboard.forEach(scene => { delete scene.startState; delete scene.handoff; });
      const read = readBackupProject(raw, 'lama-13o');
      return { style: contentStyleOf(read).id, prompt: realisticScenePrompt(read, 0).length > 0, hook: hookMatchesScript(read) };
    });
    assert.ok(legacy.style && legacy.prompt && legacy.hook === null, `${tag}: proyek lama tetap terbuka`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa permintaan AI`);
    await context.close();
  }
  console.log('test-p13o: lulus (kunci cahaya tanpa frasa jerawat, Character Sheet sekali, tanpa klaim foto produk, nama tanpa Salinan, Hook Lock, keadaan awal/akhir/handoff, satu Gaya konten, preflight dan QC, ID referensi, 375px dan desktop)');
} finally {
  await browser.close();
}
