// Uji P14d "Tokoh dari nol" (1.35.0, 13 Des 2026):
// (a) formulir terisi bawaan, tombol potret aktif hanya bila kolom wajib terisi;
// (b) prompt potret (resep Aksara, 1.37.1): foto iPhone mentah, latar gelap polos, cahaya jendela satu
//     sisi, WB netral, 3:4, resolusi tertinggi, pori dan bulu halus tapi tanpa jerawat atau noda
//     tambahan, daftar negatif, tanpa teks di gambar, tanpa em dash;
// (c) data formulir mengisi kolom karakter, blok data Character Sheet, footer Sheet gabungan, dan Kartu
//     Karakter; Kartu ikut ZIP; potret diunggah ke slot foto depan lalu jadi acuan wajah di Render;
//     revisi dan ganti outfit lewat Buat di Gemini;
// (d) proyek lama dan backup lama (tanpa builder, tinggi, berat) tetap terbuka; backup baru membawa formulir.
// Tanpa API Key. Gemini tidak dibuka sungguhan (window.open diganti). Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
// Tokoh dari nol (1.37.1) boleh menyebut pori dan bulu halus (tidak ada wajah asli yang dijaga),
// tapi tetap tidak boleh menambah jerawat, bekas, atau noda.
const ADDED_DEFECTS = /faint acne|acne scars|freckles added|skin blemish|blemish|pimple|pockmark/i;
const TINY = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==';

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const downloads = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('download', d => downloads.push(d.suggestedFilename()));
    await page.route(/deepseek|gemini\.google|generativelanguage/, route => route.abort());
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); window.open = () => ({ opener: 1 }); goToStep(2); });

    // ===== (d) proyek lama di penyimpanan (Scripta tanpa builder) tetap terbuka di jalur foto =====
    const before = await page.evaluate(() => ({
      builder: getActiveProject().character.builder,
      panelHidden: document.getElementById('builder-panel').hidden,
      fotoChecked: document.querySelector('input[name="char-source"][value="foto"]').checked,
      meta: characterSheetMeta(getActiveProject(), 'a')
    }));
    assert.equal(before.builder, undefined, `${tag}: proyek lama tanpa data formulir`);
    assert.ok(before.panelHidden && before.fotoChecked, `${tag}: proyek lama tetap di jalur foto`);
    assert.deepEqual(before.meta.slice(2), [['HEIGHT', 'Not provided'], ['WEIGHT', 'Not provided']], `${tag}: tanpa formulir, tinggi dan berat tidak ditebak`);

    // ===== (a) formulir terisi bawaan =====
    await page.locator('label:has(input[name="char-source"][value="nol"])').click();
    await page.waitForSelector('#builder-panel:not([hidden]) #builder-name');
    const defaults = await page.evaluate(() => {
      const val = id => document.getElementById(id)?.value;
      return {
        name: val('builder-name'), gender: val('builder-gender'), age: val('builder-age'), eth: val('builder-ethnicity'),
        skin: val('builder-skin'), hair: val('builder-hair'), top: val('builder-top'), height: val('builder-height'), weight: val('builder-weight'),
        missing: builderMissing(builderOf(getActiveProject().character)),
        portraitDisabled: document.querySelector('[data-gemini-handoff="portrait"]').disabled,
        copyDisabled: document.querySelector('[data-builder-copy]').disabled,
        reasonHidden: document.getElementById('builder-missing').classList.contains('hidden'),
        advOpen: document.getElementById('builder-adv').open,
        moreOpen: document.getElementById('builder-more').open,
        colTitle: document.querySelector('[data-identity-col-title]').textContent
      };
    });
    assert.deepEqual([defaults.name, defaults.gender, defaults.age, defaults.eth, defaults.skin, defaults.hair, defaults.height, defaults.weight],
      ['Nadia', 'Perempuan', '26', 'jawa', 'Sawo matang hangat', 'lurus-sebahu', '160', '52'], `${tag}: nilai bawaan masuk akal`);
    assert.ok(defaults.top.length > 3, `${tag}: atasan terisi bawaan`);
    assert.deepEqual(defaults.missing, [], `${tag}: kolom wajib lengkap sejak awal`);
    assert.ok(!defaults.portraitDisabled && !defaults.copyDisabled && defaults.reasonHidden, `${tag}: tombol potret aktif dengan nilai bawaan`);
    assert.ok(!defaults.advOpen && !defaults.moreOpen, `${tag}: Cara lanjutan tertutup`);
    assert.ok(defaults.colTitle.includes('potret'), `${tag}: baris foto depan menyebut potret`);

    // Validasi: nama kosong dan umur di luar batas mematikan tombol dan menyebut alasannya.
    await page.locator('#builder-name').fill('');
    await page.locator('#builder-name').dispatchEvent('change');
    await page.locator('#builder-age').fill('12');
    await page.locator('#builder-age').dispatchEvent('change');
    const invalid = await page.evaluate(() => ({
      disabled: document.querySelector('[data-gemini-handoff="portrait"]').disabled && document.querySelector('[data-builder-copy]').disabled,
      reason: document.getElementById('builder-missing').textContent
    }));
    assert.ok(invalid.disabled, `${tag}: tombol mati bila kolom wajib kosong`);
    assert.ok(invalid.reason.includes('nama') && invalid.reason.includes('umur 18 sampai 75'), `${tag}: alasan menyebut kolom yang kurang`);
    await page.locator('#builder-top').fill('');
    assert.ok((await page.locator('#builder-missing').textContent()).includes('atasan'), `${tag}: atasan wajib`);
    await page.locator('#builder-top').fill('Kemeja linen putih lengan panjang');
    await page.locator('#builder-name').fill('Sari Ayu');
    await page.locator('#builder-name').dispatchEvent('change');
    await page.locator('#builder-age').fill('27');
    await page.locator('#builder-age').dispatchEvent('change');
    assert.equal(await page.locator('[data-gemini-handoff="portrait"]').isDisabled(), false, `${tag}: tombol aktif lagi setelah lengkap`);

    // Hijab di kolom sendiri: preset hijab mengisi kolom hijab, kolom rambut disembunyikan.
    await page.locator('#builder-hijab').selectOption('pashmina');
    await page.locator('#builder-hijab-color').selectOption('dusty pink');
    await page.locator('#builder-hijab-cover').selectOption('dada');
    const hijab = await page.evaluate(() => ({
      hairSelect: Boolean(document.getElementById('builder-hair')),
      charHair: document.getElementById('char-hair').value,
      fill: museSheetPrompt(getActiveProject(), 'character')
    }));
    assert.ok(!hijab.hairSelect, `${tag}: kolom rambut disembunyikan saat berhijab`);
    assert.equal(hijab.charHair, 'Hijab pashmina warna dusty pink, menutup dada', `${tag}: kolom Rambut atau hijab berisi hijab`);
    assert.ok(hijab.fill.includes('Hijab: a dusty pink pashmina hijab, covering the chest'), `${tag}: hijab masuk blok data Character Sheet dalam bahasa Inggris`);

    // ===== (b) prompt potret =====
    const prompt = await page.evaluate(() => builderPortraitPrompt(builderOf(getActiveProject().character)));
    for (const [label, re] of [
      ['foto HP mentah', /^RAW UNEDITED PHOTO taken by a real person on an iPhone/],
      ['latar gelap polos', /plain dark charcoal wall/],
      ['cahaya jendela satu sisi', /soft daylight from a window on camera left/],
      ['close-up', /close-up head-and-shoulders portrait/],
      ['pori dan bulu halus', /visible pores, fine peach fuzz/],
      ['tanpa jerawat', /no acne/],
      ['daftar negatif', /Avoid: studio lighting, softbox, beauty filter/],
      ['WB netral', /neutral white balance/],
      ['rasio 3:4', /Aspect ratio 3:4/],
      ['resolusi tertinggi', /highest resolution available/],
      ['tanpa teks', /No text, no letters, no labels, no logo, no watermark/],
      ['tokoh fiktif', /fictional person/],
      ['tekstur kulit asli', /Real skin texture/],
      ['umur dan suku', /27-year-old Javanese Indonesian woman/],
      ['tinggi dan berat', /about 160 cm tall and about 52 kg/],
      ['hijab', /a dusty pink pashmina hijab, covering the chest/]
    ]) assert.ok(re.test(prompt), `${tag}: prompt potret memuat ${label}`);
    assert.ok(!ADDED_DEFECTS.test(prompt), `${tag}: tanpa jerawat atau noda tambahan`);
    assert.ok(!/photorealistic|even skin tone|white (?:wall|background|backdrop|seamless)|hard key|professional photographer/i.test(prompt), `${tag}: tanpa latar putih, lampu studio, dan kata pemicu render`);
    assert.ok(!prompt.includes('\u2014'), `${tag}: tanpa em dash`);
    assert.ok(!/[ÀÁÂÃÄ]|\b(dan|dengan|warna|rambut)\b/.test(prompt), `${tag}: prompt potret berbahasa Inggris`);

    // Buat di Gemini: menyalin prompt yang sama, tanpa foto, panel langkah menyebut rasio 3:4.
    await page.evaluate(() => { window.__copied = null; navigator.clipboard.writeText = async t => { window.__copied = t; }; });
    await page.locator('[data-gemini-handoff="portrait"]').click();
    await page.waitForSelector('[data-gemini-steps="portrait"]:not([hidden])');
    const steps = await page.locator('[data-gemini-steps="portrait"]').innerText();
    assert.ok(steps.includes('Tidak perlu melampirkan foto') && steps.includes('3:4') && steps.includes('baris foto depan'), `${tag}: panel langkah potret`);
    assert.ok(!(await page.locator('[data-gemini-steps="portrait"] [data-gemini-nophoto]').count()), `${tag}: tanpa peringatan foto belum ada`);
    const copied = await page.evaluate(() => window.__copied);
    if (copied !== null) assert.equal(copied, prompt, `${tag}: Buat di Gemini menyalin prompt yang sama`);

    // ===== (c) data mengisi kolom karakter, blok data, footer, Kartu =====
    const filled = await page.evaluate(() => {
      const proj = getActiveProject();
      return {
        gender: document.getElementById('char-gender').value, age: document.getElementById('char-age').value,
        build: document.getElementById('char-build').value, outfit: document.getElementById('char-outfit').value,
        sheet: proj.character.sheet, flowName: ensureFlowState(proj).charName,
        meta: characterSheetMeta(proj, 'a'), fill: museSheetPrompt(proj, 'character'),
        card: characterCardText(proj, 'a'), zip: zipTextEntries(proj).map(file => file.name)
      };
    });
    assert.deepEqual([filled.gender, filled.age, filled.build], ['Perempuan', 'Akhir 20-an', 'Sedang'], `${tag}: kolom Penampilan terisi dari formulir`);
    assert.ok(filled.outfit.startsWith('Kemeja linen putih lengan panjang, Celana chino krem, Sneakers putih'), `${tag}: pakaian terisi dari formulir`);
    assert.ok(filled.sheet.includes('a white long-sleeve linen shirt') && filled.sheet.includes('dusty pink pashmina hijab'), `${tag}: teks karakter Inggris dari formulir`);
    assert.equal(filled.flowName, 'sari_ayu', `${tag}: nama di Flow ikut nama formulir`);
    assert.deepEqual(filled.meta, [['NAME', 'Sari Ayu'], ['GENDER', 'Female'], ['HEIGHT', '160 cm'], ['WEIGHT', '52 kg']], `${tag}: footer Sheet gabungan dari formulir`);
    assert.ok(filled.fill.includes('CHARACTER: Sari Ayu | Female, in their late 20s | 160 cm | 52 kg | Hijab: a dusty pink pashmina hijab'), `${tag}: blok data Character Sheet dari formulir`);
    for (const line of ['Nama: Sari Ayu', 'Nama di Flow: @sari_ayu', 'Tokoh dari nol', 'Umur: 27 tahun', 'Tinggi: 160 cm', 'Berat: 52 kg', 'Suku: Jawa',
      'Rambut atau hijab: Hijab pashmina warna dusty pink, menutup dada', 'Mood: Ramah', 'tidak menjamin wajah 100% sama']) {
      assert.ok(filled.card.includes(line), `${tag}: Kartu Karakter memuat "${line}"`);
    }
    assert.ok(filled.card.includes(filled.sheet), `${tag}: Kartu memuat teks karakter yang sama dengan prompt`);
    assert.ok(!filled.card.includes('\u2014'), `${tag}: Kartu tanpa em dash`);
    assert.ok(filled.zip.includes('kartu-karakter-sari_ayu.txt'), `${tag}: Kartu Karakter ikut ZIP`);

    // Potret diunggah ke slot foto depan yang sama (set-front), lalu jadi acuan wajah di Render.
    await page.evaluate(async tiny => {
      const blob = await (await fetch(`data:image/png;base64,${tiny}`)).blob();
      const file = new File([blob], 'potret.png', { type: 'image/png' });
      await uploadIdentityPhoto({ target: { files: [file], value: 'x' } }, 'set-front');
    }, TINY);
    const afterUpload = await page.evaluate(() => ({
      front: Boolean(identityFrontImage(getActiveProject().character)),
      revise: document.querySelector('[data-gemini-handoff="portrait-revise"]').disabled,
      outfit: document.querySelector('[data-gemini-handoff="outfit-swap"]').disabled,
      face: faceAnchorItems(getActiveProject())[0]
    }));
    assert.ok(afterUpload.front && !afterUpload.revise && !afterUpload.outfit, `${tag}: potret jadi foto depan, revisi dan ganti outfit aktif`);
    assert.ok(afterUpload.face.name === 'sari_ayu-wajah-depan.png' && afterUpload.face.sub.includes('Tokoh dari nol'), `${tag}: potret jadi acuan wajah utama di Render`);
    const zipAll = await page.evaluate(async () => (await flowZipEntries(getActiveProject())).map(entry => entry.name));
    assert.equal(zipAll[0], 'sari_ayu-wajah-depan.png', `${tag}: potret di urutan pertama ZIP`);
    assert.equal(await page.evaluate(() => sheetSpecs(getActiveProject(), ['character'])[0].allPanels.length), 9, `${tag}: Character Sheet tetap 3x3, tanpa format 5 panel`);

    // Revisi: pertahankan wajah, ubah hanya yang ditulis. Ganti outfit dengan foto pakaian sebagai lampiran kedua.
    await page.locator('#builder-more summary').click();
    await page.locator('#builder-revise').fill('rambut sedikit lebih pendek');
    const revisePrompt = await page.evaluate(() => builderRevisePrompt(builderOf(getActiveProject().character)));
    assert.ok(revisePrompt.includes('Keep the face exactly the same') && revisePrompt.includes('Change only this: rambut sedikit lebih pendek'), `${tag}: prompt revisi bertemplat`);
    downloads.length = 0;
    await page.locator('[data-gemini-handoff="portrait-revise"]').click();
    await page.waitForSelector('[data-gemini-steps="portrait-revise"]:not([hidden])');
    await page.evaluate(async tiny => {
      const blob = await (await fetch(`data:image/png;base64,${tiny}`)).blob();
      await uploadBuilderOutfitRef({ target: { files: [new File([blob], 'baju.png', { type: 'image/png' })], value: 'x' } });
    }, TINY);
    await page.locator('#builder-top').fill('Kaus putih polos');
    await page.locator('[data-gemini-handoff="outfit-swap"]').click();
    await page.waitForSelector('[data-gemini-steps="outfit-swap"]:not([hidden])');
    await page.waitForTimeout(600);
    const outfit = await page.evaluate(() => ({
      prompt: geminiHandoffSpec(getActiveProject(), 'outfit-swap').prompt,
      steps: document.querySelector('[data-gemini-steps="outfit-swap"]').textContent
    }));
    assert.ok(outfit.prompt.includes('Change only the clothing to: a plain white T-shirt') && outfit.prompt.includes('second attached image as the clothing reference'), `${tag}: prompt ganti outfit dari formulir dan foto pakaian`);
    assert.ok(outfit.steps.includes('Lampirkan 2 foto'), `${tag}: panel menyebut 2 lampiran`);
    assert.ok(downloads.includes('foto-depan-karakter.png') && downloads.includes('pakaian-acuan.png'), `${tag}: foto depan dan foto pakaian terunduh (${downloads.join(', ')})`);
    for (const p of [revisePrompt, outfit.prompt]) {
      assert.ok(!ADDED_DEFECTS.test(p) && !p.includes('\u2014') && /highest resolution/.test(p), `${tag}: prompt revisi bersih`);
      assert.ok(p.includes('plain dark charcoal background') && p.includes('same soft window light') && p.includes('no acne'), `${tag}: revisi menjaga latar, cahaya, dan kulit potret`);
    }

    // Kembali ke jalur foto: data formulir tetap tersimpan.
    await page.locator('label:has(input[name="char-source"][value="foto"])').click();
    assert.ok(await page.evaluate(() => document.getElementById('builder-panel').hidden && getActiveProject().character.builder.name === 'Sari Ayu'), `${tag}: jalur foto, formulir tersimpan`);
    await page.locator('label:has(input[name="char-source"][value="nol"])').click();
    assert.equal(await page.locator('#builder-name').inputValue(), 'Sari Ayu', `${tag}: formulir kembali utuh`);

    // ===== (d) backup baru membawa formulir; backup lama tanpa field tetap terbuka =====
    const backup = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())])
      .then(([d]) => d.path()).then(path => readFile(path, 'utf8')).then(JSON.parse);
    assert.equal(backup.projects[0].character.builder.name, 'Sari Ayu', `${tag}: formulir ikut backup`);
    assert.equal(backup.projects[0].character.height, '160', `${tag}: tinggi ikut backup`);
    await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
    await page.waitForFunction(() => projects.length === 2);
    const restored = await page.evaluate(() => {
      const proj = projects.find(p => p.id !== activeProjectId) && projects.filter(p => p.character?.builder?.name === 'Sari Ayu');
      return proj.length;
    });
    assert.equal(restored, 2, `${tag}: impor memulihkan formulir`);
    const legacy = { ...backup, projects: backup.projects.map(proj => {
      const { builder, height, weight, ...character } = proj.character;
      return { ...proj, character };
    }) };
    await page.locator('#backup-file-input').setInputFiles({ name: 'lama.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) });
    await page.waitForFunction(() => projects.length === 3);
    const old = await page.evaluate(() => {
      const proj = projects.find(p => !p.character.builder);
      activeProjectId = proj.id;
      loadActiveProjectIntoUI();
      return {
        hidden: document.getElementById('builder-panel').hidden,
        meta: characterSheetMeta(proj, 'a').slice(2),
        card: characterCardText(proj, 'a'),
        prompt: museSheetPrompt(proj, 'character').includes('CHARACTER:')
      };
    });
    assert.ok(old.hidden && old.prompt, `${tag}: backup lama terbuka di jalur foto`);
    assert.deepEqual(old.meta, [['HEIGHT', 'Not provided'], ['WEIGHT', 'Not provided']], `${tag}: backup lama tanpa tinggi dan berat`);
    assert.ok(old.card.includes('Tinggi: Tidak diisi') && old.card.includes('Foto depan yang diunggah'), `${tag}: Kartu untuk proyek lama`);

    // Muat ulang: formulir bertahan dari penyimpanan.
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 3);
    assert.ok(await page.evaluate(() => projects.some(p => p.character?.builder?.on === true && p.character.height === '160')), `${tag}: formulir bertahan setelah muat ulang`);

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: tanpa scroll horizontal`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('Uji P14d lolos: Tokoh dari nol terisi bawaan dan tervalidasi; prompt potret resep Aksara (foto iPhone mentah, latar gelap, cahaya jendela, pori tanpa jerawat), WB netral, 3:4, resolusi tertinggi, tanpa teks, tanpa em dash; data formulir mengisi kolom karakter, blok data, footer Sheet, dan Kartu Karakter yang ikut ZIP; potret jadi foto depan dan acuan wajah Render; revisi dan ganti outfit; backup baru dan lama, muat ulang; 375px dan 1440px.');
} finally {
  await browser.close();
}
