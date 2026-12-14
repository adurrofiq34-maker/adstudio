// Uji P13z (Gaya Raw Amateur / POV lingkungan, 1.30.0, 11 Des 2026):
// - 13z-1: gaya ke-11 ada dan bisa dipilih; prompt Render memuat aturan inti formula Aksara (POV
//   lingkungan, suara ambient, handheld tidak stabil, anti-sinematik) dan aturan produk terbaca di
//   adegan produk dan penutup; salinan Storyboard sama dengan prompt Render.
// - 13z-2: dialog opsional; dialog kosong tidak menggagalkan Cek sebelum render (Dilewati);
//   mode tanpa dialog; Hook Lock hanya berlaku bila dialog diisi.
// - 13z-3: dua kartu arah video di Langkah 3, bawaan tetap UGC natural, proyek lama tidak berubah.
// - 10 gaya lama tidak memuat kalimat gaya baru; backup lama tetap terbuka.
// Tanpa API Key, tanpa permintaan keluar. Profil browser kosong. Butuh: npm run build.
// Tangkapan layar: SHOTS_DIR=<folder>.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const SHOTS = process.env.SHOTS_DIR || '';
const OLD_STYLES = ['ugc', 'commercial', 'review', 'vlog', 'testimonial', 'storytelling', 'documentary', 'educational', 'lifestyle', 'hybrid'];
// Penanda kalimat yang hanya boleh muncul di gaya Raw Amateur.
const RAW_MARKS = ['pure environmental POV', 'raw ambient sound', 'offhand remark', 'Nobody speaks to the camera', 'this clip, the', 'natural available light from one direction'];

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const outside = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/generativelanguage|deepseek/, route => { outside.push(route.request().url()); route.abort(); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => {
      dismissSampleNotice?.();
      window.__copied = [];
      const select = HTMLTextAreaElement.prototype.select;
      HTMLTextAreaElement.prototype.select = function () { window.__copied.push(this.value); return select.call(this); };
    });
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const prompts = () => page.evaluate(() => getActiveProject().storyboard.map(s => buildFlowPrompt(getActiveProject(), s)));
    const preflight = () => page.evaluate(() => Object.fromEntries(preflightItems(getActiveProject()).map(i => [i.id, { state: i.state, note: i.note }])));

    // ===== Proyek lama (Scripta) tidak berubah gayanya =====
    const scriptaBefore = await page.evaluate(() => ({ style: contentStyleOf(getActiveProject()).id, saved: getActiveProject().contentStyle ?? null }));
    assert.notEqual(scriptaBefore.style, 'raw', `${tag}: Scripta tidak memakai Raw Amateur`);

    // ===== 13z-3: Langkah 3 =====
    await page.evaluate(() => goToStep(3));
    assert.equal(await page.locator('#content-style option').count(), 11, `${tag}: 11 gaya konten`);
    assert.equal((await page.locator('#content-style option[value="raw"]').textContent()).trim(), 'Raw Amateur / POV lingkungan', `${tag}: nama gaya ke-11`);
    assert.equal(await page.locator('#style-direction [data-style-pick]').count(), 2, `${tag}: dua kartu arah video`);
    const ugcCard = page.locator('#style-direction [data-style-pick="ugc"]');
    const rawCard = page.locator('#style-direction [data-style-pick="raw"]');
    assert.ok((await ugcCard.textContent()).includes('Bicara ke kamera') && (await ugcCard.textContent()).includes('Jualan langsung'), `${tag}: kartu UGC berbahasa sederhana`);
    assert.ok((await rawCard.textContent()).includes('Rekaman candid POV') && (await rawCard.textContent()).includes('Hook viral, jualan halus'), `${tag}: kartu Raw Amateur berbahasa sederhana`);
    const cardBox = await rawCard.boundingBox();
    assert.ok(cardBox.height >= 44 && cardBox.width >= 44, `${tag}: kartu cukup besar disentuh`);
    assert.ok(await page.evaluate(() => document.getElementById('style-direction').getBoundingClientRect().top < document.getElementById('content-style').getBoundingClientRect().top), `${tag}: kartu di atas menu gaya lain`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 3 tanpa scroll horizontal`);

    // ===== Proyek baru: bawaan UGC natural, lalu pilih Raw Amateur =====
    await page.evaluate(() => startOwnProject());
    await page.waitForTimeout(200);
    await page.locator('#project-name-field').fill('Uji 13z');
    await page.locator('#project-name-field').press('Tab');
    await page.evaluate(() => { const p = getActiveProject(); p.product.name = 'Kopi Pagi'; p.product.benefit = 'Kopi sachet tanpa ampas'; saveToStorage(); });
    assert.equal(await page.evaluate(() => contentStyleOf(getActiveProject()).id), 'ugc', `${tag}: proyek baru bawaan UGC natural`);
    await page.evaluate(() => goToStep(3));
    assert.equal(await ugcCard.getAttribute('aria-pressed'), 'true', `${tag}: kartu UGC menyala untuk bawaan`);
    await rawCard.click();
    assert.equal(await page.evaluate(() => getActiveProject().contentStyle), 'raw', `${tag}: Raw Amateur tersimpan`);
    assert.equal(await page.locator('#style-direction [data-style-pick="raw"]').getAttribute('aria-pressed'), 'true', `${tag}: kartu Raw Amateur menyala`);
    assert.equal(await page.locator('#content-style').inputValue(), 'raw', `${tag}: menu ikut Raw Amateur`);
    assert.ok((await page.locator('#content-style-card [data-content-style-desc]').textContent()).includes('bukan untuk jualan langsung'), `${tag}: deskripsi jujur`);
    if (SHOTS) await page.locator('#content-style-card').screenshot({ path: resolve(SHOTS, `p13z-langkah3-${viewport.width}.png`) });

    // ===== 13z-2: Naskah =====
    await page.evaluate(() => goToStep(5));
    assert.equal(await page.locator('#raw-script-guide').isVisible(), true, `${tag}: panduan naskah Raw Amateur tampil`);
    const guide = await page.locator('#raw-script-guide').textContent();
    assert.ok(guide.includes('Hook 3 detik') && guide.includes('Satu emosi, satu pesan') && guide.includes('Jembatan ke produk'), `${tag}: panduan hook, emosi, jembatan produk`);
    assert.equal(await page.locator('#raw-script-guide input[value="pendek"]').isChecked(), true, `${tag}: bawaan dialog pendek`);
    assert.ok((await page.locator('#script-target-line').textContent()).includes('Gaya Raw Amateur'), `${tag}: target naskah bukan hitungan kata penjualan`);
    assert.ok((await page.evaluate(() => scriptPromptsFor(getActiveProject(), false, SCRIPT_ANGLES[0]).systemPrompt)).includes('BUKAN naskah penjualan'), `${tag}: penulis naskah tidak dipaksa naskah jualan`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 4 tanpa scroll horizontal`);
    if (SHOTS) await page.locator('#raw-script-guide').screenshot({ path: resolve(SHOTS, `p13z-naskah-${viewport.width}.png`) });

    // Naskah kosong tetap bisa dipecah ke Storyboard (tanpa API Key: storyboard cadangan).
    await page.locator('#hook-line').fill('Eh ini apa sih?');
    await page.evaluate(() => proceedToStoryboard());
    await page.waitForFunction(() => (getActiveProject().storyboard || []).length === sceneCountFor(getActiveProject()));
    assert.deepEqual(await page.evaluate(() => getActiveProject().storyboard.map(s => s.dialogue)), ['', '', '', ''], `${tag}: naskah kosong, semua adegan tanpa dialog`);

    // ===== 13z-1: aturan inti formula di prompt Render =====
    let all = await prompts();
    all.forEach((prompt, i) => {
      ['pure environmental POV', 'raw ambient sound', 'unstable handheld movement', 'not cinematic', 'no gimbal', 'no slow dramatic push-in', 'not a movie trailer, documentary, travel ad, or commercial', 'only the camera and framing are imperfect, never the identity', 'No on-screen text'].forEach(rule => {
        assert.ok(prompt.includes(rule), `${tag}: adegan ${i + 1} memuat "${rule}"`);
      });
      assert.ok(prompt.includes('Nobody speaks to the camera: no narrator, no voice-over'), `${tag}: adegan ${i + 1} tanpa dialog = ambient saja`);
      assert.ok(!prompt.includes('one hard key light'), `${tag}: adegan ${i + 1} tanpa lampu yang ditata`);
      assert.ok(prompt.includes('natural available light from one direction') && prompt.includes('neutral white balance'), `${tag}: adegan ${i + 1} cahaya tersedia, warna tetap dikunci`);
    });
    assert.ok(all[0].includes('this clip, the hook') && all[0].includes('shaky start'), `${tag}: hook boleh paling mentah`);
    assert.ok(all[2].includes('this clip, the product moment') && all[2].includes('the product and its front label clearly readable'), `${tag}: adegan produk tenang dan label terbaca`);
    assert.ok(all[3].includes('this clip, the closing') && all[3].includes('the product and its front label clearly readable'), `${tag}: penutup tenang dan label terbaca`);
    assert.ok(!all[3].includes('looking directly into the camera'), `${tag}: penutup tidak dipaksa menatap kamera`);
    // Formula viral menyala: blok kamera tanpa push-in pose, blok instruksi kamera HP biasa.
    const formula = await page.evaluate(() => { const p = getActiveProject(); ensureFormula(p).on = true; const t = buildFlowPrompt(p, p.storyboard[2]); p.formula.on = false; return t; });
    assert.ok(formula.includes('02 Camera Movement: an ordinary person holding a phone') && !formula.includes('slow push-in toward the product'), `${tag}: formula kamera tanpa push-in`);
    assert.ok(formula.includes('autofocus that hunts') && !formula.includes('natural autofocus locked on the face'), `${tag}: formula instruksi kamera HP biasa`);

    // ===== 13z-2: Cek sebelum render, dialog kosong tidak gagal =====
    let pre = await preflight();
    assert.equal(pre.dialog.state, 'skip', `${tag}: dialog kosong Dilewati, bukan Kurang`);
    assert.equal(pre.hook.state, 'skip', `${tag}: hook tidak diperiksa tanpa dialog`);
    assert.ok(!/dialog/i.test(pre.duration.note) || pre.duration.state === 'pass', `${tag}: durasi tidak gagal karena dialog`);
    assert.ok(Object.values(pre).every(item => !/dialog/i.test(item.note) || item.state !== 'fail'), `${tag}: tidak ada item gagal karena dialog`);
    await page.evaluate(() => goToStep(7));
    assert.equal(await page.locator('[data-preflight="dialog"]').getAttribute('data-state'), 'skip', `${tag}: Render menampilkan dialog Dilewati`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Render tanpa scroll horizontal`);

    // Dialog pendek sambil lalu: baris "-" tetap ambient, hook diperiksa bila dialog ada.
    await page.evaluate(() => goToStep(5));
    await page.locator('#script-editor').fill('Eh ini apa sih?\n\n-\n\nAkhirnya ketemu juga.\n\nCek keranjang kuning ya.');
    await page.evaluate(() => generateStoryboardFromScript());
    await page.waitForFunction(() => getActiveProject().storyboard[0]?.dialogue === 'Eh ini apa sih?');
    assert.deepEqual(await page.evaluate(() => getActiveProject().storyboard.map(s => s.dialogue)), ['Eh ini apa sih?', '', 'Akhirnya ketemu juga.', 'Cek keranjang kuning ya.'], `${tag}: baris - jadi tanpa dialog`);
    all = await prompts();
    assert.ok(all[0].includes('one short offhand remark') && all[0].includes('"Eh ini apa sih?"') && all[0].includes('not a pitch to the camera'), `${tag}: dialog pendek sambil lalu`);
    assert.ok(all[1].includes('Nobody speaks to the camera'), `${tag}: adegan - tetap ambient`);
    pre = await preflight();
    assert.equal(pre.hook.state, 'pass', `${tag}: hook diperiksa bila dialog diisi`);
    assert.equal(pre.dialog.state, 'skip', `${tag}: dialog tetap opsional`);
    assert.ok(pre.dialog.note.includes('3 dari 4 adegan'), `${tag}: catatan menghitung adegan berdialog`);

    // Mode tanpa dialog: dialog tersimpan tidak masuk prompt, hook tidak diperiksa.
    await page.locator('#raw-script-guide label.raw-mode:has(input[value="ambient"])').click();
    assert.equal(await page.evaluate(() => getActiveProject().rawDialog), 'ambient', `${tag}: mode tanpa dialog tersimpan`);
    all = await prompts();
    assert.ok(all.every(prompt => prompt.includes('Nobody speaks to the camera') && !prompt.includes('makes one short offhand remark')), `${tag}: tanpa dialog di semua adegan`);
    pre = await preflight();
    assert.equal(pre.hook.state, 'skip', `${tag}: mode tanpa dialog, hook dilewati`);
    assert.equal(pre.dialog.state, 'skip', `${tag}: mode tanpa dialog, dialog dilewati`);

    // ===== Storyboard: salinan sama dengan prompt Render =====
    await page.evaluate(() => goToStep(6));
    assert.equal(await page.locator('[data-raw-copy-note="0"]').count(), 1, `${tag}: catatan isi salinan di Storyboard`);
    assert.equal(await page.locator('[data-raw-ambient="0"]').count(), 1, `${tag}: Storyboard menulis tanpa dialog`);
    assert.ok(await page.locator('#storyboard-film-sheet [data-raw-onscreen-note]').count() >= 1, `${tag}: catatan teks layar menutupi rasa mentah`);
    await page.locator('#storyboard-film-sheet .film-copy').first().scrollIntoViewIfNeeded();
    await page.locator('#storyboard-film-sheet .film-copy').first().click();
    assert.equal(await page.evaluate(() => window.__copied.at(-1)), await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0])), `${tag}: salin Storyboard = prompt Render`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Storyboard tanpa scroll horizontal`);
    if (SHOTS) await page.screenshot({ path: resolve(SHOTS, `p13z-storyboard-${viewport.width}.png`) });

    // ===== Kunci identitas tetap di Scripta yang diubah ke Raw Amateur (salinan, data asli utuh) =====
    const ident = await page.evaluate(() => {
      const scripta = projects.find(p => p.id !== getActiveProject().id);
      const copy = JSON.parse(JSON.stringify(scripta));
      copy.contentStyle = 'raw';
      const prompt = buildFlowPrompt(copy, copy.storyboard[0]);
      const lock = productLockClause(copy);
      return { prompt, sheet: String(characterLockOf(copy) || copy.character.sheet).slice(0, 60), lock, original: scripta.contentStyle ?? null };
    });
    assert.ok(ident.prompt.includes(ident.sheet), `${tag}: Character Sheet tetap di prompt Raw Amateur`);
    if (ident.lock) assert.ok(ident.prompt.includes(ident.lock), `${tag}: kunci produk tetap di prompt Raw Amateur`);
    assert.equal(ident.original, scriptaBefore.saved, `${tag}: data Scripta tidak berubah`);

    // ===== 10 gaya lama tidak memuat kalimat gaya baru =====
    const old = await page.evaluate(styles => {
      const scripta = projects.find(p => p.id !== getActiveProject().id);
      return styles.map(id => {
        const copy = Object.assign(JSON.parse(JSON.stringify(scripta)), { contentStyle: id });
        return { id, text: copy.storyboard.map(s => buildFlowPrompt(copy, s)).join(' '), ids: preflightItems(copy).map(i => i.id), sb: storyboardPromptsFor(copy).systemPrompt };
      });
    }, OLD_STYLES);
    old.forEach(item => {
      RAW_MARKS.forEach(mark => assert.ok(!item.text.includes(mark), `${tag}: gaya ${item.id} tanpa "${mark}"`));
      // 1.38.0: Commercial tetap lampu studio; gaya lain memakai cahaya bersumber dari tempat.
      assert.ok(item.id === 'commercial' ? item.text.includes('one hard key light') : (item.text.includes('crisp natural edge') && !item.text.includes('one hard key light')), `${tag}: gaya ${item.id} memakai kunci cahaya yang sesuai`);
      assert.ok(!item.ids.includes('dialog'), `${tag}: gaya ${item.id} tanpa item dialog baru di Cek`);
      assert.ok(!item.sb.includes('Raw Amateur'), `${tag}: gaya ${item.id} storyboard AI tanpa aturan Raw Amateur`);
    });

    // ===== Backup: field baru ikut, backup lama tetap terbuka =====
    const backup = await page.evaluate(() => {
      const saved = readBackupProject(JSON.parse(JSON.stringify(getActiveProject())), 'b13z');
      const legacyRaw = JSON.parse(JSON.stringify(getActiveProject()));
      delete legacyRaw.contentStyle; delete legacyRaw.rawDialog;
      const legacy = readBackupProject(legacyRaw, 'lama-13z');
      return { style: saved.contentStyle, mode: saved.rawDialog, legacyStyle: contentStyleOf(legacy).id, legacyMode: rawDialogOf(legacy), legacyPrompt: realisticScenePrompt(legacy, 0).length > 0 };
    });
    assert.deepEqual([backup.style, backup.mode], ['raw', 'ambient'], `${tag}: gaya dan mode dialog ikut backup`);
    assert.ok(backup.legacyStyle !== 'raw' && backup.legacyMode === 'pendek' && backup.legacyPrompt, `${tag}: backup lama terbuka tanpa gaya baru`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(outside, [], `${tag}: tanpa permintaan AI`);
    await context.close();
    console.log(`P13z ${tag}: lulus`);
  }
} finally {
  await browser.close();
}
