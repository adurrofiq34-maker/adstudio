// Uji P6a (2 Des 2026): lima format baru, perpustakaan karakter lengkap (starter, nama,
// foto referensi, backup), dan perpustakaan cuplikan prompt. Tanpa API Key dan tanpa Flow:
// yang diperiksa adalah teks prompt yang dihasilkan aplikasi. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaAturAdegan } from './grup-v4.mjs';

const HAND = 'only two hands, each with five fingers, correct anatomy, no extra limbs';
const SKIN = 'natural skin texture true to the character reference';
const HIJAB = 'a dusty pink pashmina hijab';
const NEW_FORMATS = ['ai-viral', 'story-viral', 'day-in-life', 'premium-tvc', 'animasi'];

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
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  // ===== P6-1: lima format baru =====
  await page.evaluate(() => goToStep(3));
  // 13y-3: 24 format ada di Cara lanjutan Langkah 3.
  await page.locator('#format-adv > summary').click();
  assert.equal(await page.evaluate(() => FORMAT_MODES.length), 24, '24 format');
  assert.equal(await page.locator('#formats-container .format-card').count(), 24, '24 kartu format tampil');
  for (const title of ['AI viral', 'Story viral', 'A day in life', 'Premium TVC', 'Animasi']) {
    assert.ok(await page.locator('#formats-container h2', { hasText: new RegExp(`^${title}$`) }).isVisible(), `kartu ${title} tampil`);
  }
  assert.ok(await noHorizontalScroll(), 'Langkah 3 tanpa scroll horizontal di 375px');

  // Naskah: petunjuk gaya format ikut ke penulis naskah (requestText dipalsukan, tanpa API).
  const scriptPrompts = await page.evaluate(async ids => {
    const original = requestText;
    const captured = {};
    apiSettings.gemini = 'uji';
    for (const id of ids) {
      selectFormat(id);
      requestText = async system => { captured[id] = system; return 'Satu dua tiga empat lima enam tujuh delapan sembilan sepuluh.\nSatu.\nDua.\nTiga.'; };
      await generateScript(false);
    }
    requestText = original;
    apiSettings.gemini = '';
    return captured;
  }, NEW_FORMATS);
  for (const id of NEW_FORMATS) {
    const hint = await page.evaluate(id => FORMAT_MODES.find(f => f.id === id).scriptHint, id);
    assert.ok(scriptPrompts[id].includes(hint), `${id}: gaya naskah ikut ke penulis naskah`);
  }

  const storyboardFor = formatId => page.evaluate(async formatId => {
    goToStep(2);
    applyCharacterPreset('mahasiswi-hijab');
    selectFormat(formatId);
    goToStep(6);
    await generateStoryboardFromScript(true);
    const proj = getActiveProject();
    const format = FORMAT_MODES.find(f => f.id === formatId);
    return {
      direction: format.direction,
      sheet: proj.character.sheet,
      activities: proj.storyboard.map((_, i) => sceneActivityClause(proj, i)),
      prompts: proj.storyboard.map(s => s.visualPrompt),
      out: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s)),
      image: buildSceneImagePrompt(proj, 0)
    };
  }, formatId);

  for (const id of NEW_FORMATS) {
    const r = await storyboardFor(id);
    assert.equal(r.prompts.length, 4, `${id}: 4 scene`);
    r.prompts.forEach((prompt, i) => {
      assert.ok(prompt.includes(r.sheet) && prompt.includes(HIJAB), `${id}: scene ${i + 1} memakai karakter aktif (P1)`);
      assert.ok(prompt.includes(r.activities[i]), `${id}: scene ${i + 1} memakai aktivitas scene (P2)`);
      assert.ok(prompt.includes(r.direction), `${id}: scene ${i + 1} memakai gaya format`);
      assert.ok(r.out[i].includes(HAND), `${id}: scene ${i + 1} kunci tangan (P3)`);
      assert.ok(r.flow[i].includes(HIJAB), `${id}: prompt Flow scene ${i + 1} memakai karakter aktif`);
    });
    if (id === 'animasi') {
      r.out.forEach((text, i) => {
        assert.ok(!text.includes(SKIN), `animasi: scene ${i + 1} tanpa kunci kulit realistis`);
        assert.ok(!text.includes('photorealistic'), `animasi: scene ${i + 1} tanpa kata photorealistic`);
        assert.ok(text.includes('stylized 3D animation'), `animasi: scene ${i + 1} bergaya animasi`);
      });
      assert.ok(r.image.includes('3D animated') && !r.image.includes('photorealistic'), 'animasi: prompt gambar scene bergaya animasi');
    } else {
      r.out.forEach((text, i) => assert.ok(text.includes(SKIN), `${id}: scene ${i + 1} kunci kulit (P3)`));
    }
    if (id === 'day-in-life') {
      const ids = await page.evaluate(() => [0, 1, 2, 3].map(i => sceneActivityId(getActiveProject(), i)));
      assert.deepEqual(ids, ['lari-pagi', 'duduk', 'makan', 'jalan-santai'], 'day in life mengisi pola aktivitas satu hari');
      assert.ok(r.prompts[0].includes('jogging slowly through a city park'), 'day in life: scene 1 lari pagi');
      assert.ok(r.prompts[3].includes('walking casually'), 'day in life: scene 4 jalan santai');
    }
  }
  // Format realistis tidak terpengaruh penukaran gaya animasi.
  const ugc = await storyboardFor('ugc-review');
  assert.ok(ugc.out[0].includes('photorealistic') && ugc.out[0].includes(SKIN), 'format lama tetap fotorealistis');

  // ===== P6-2: perpustakaan karakter =====
  await page.evaluate(() => goToStep(2));
  // Preset hanya tampil di menu Mulai dari contoh di Langkah 2; perpustakaan berisi karakter simpanan saja.
  assert.equal(await page.locator('#char-lib-count').textContent(), '0', 'perpustakaan hanya menghitung karakter simpanan');
  await page.getByRole('button', { name: /Perpustakaan karakter/ }).click();
  assert.equal(await page.locator('#char-library-list [data-starter]').count(), 0, 'preset tidak digandakan di perpustakaan');
  assert.ok(await noHorizontalScroll(), 'modal perpustakaan tanpa scroll horizontal');
  await page.evaluate(() => closeCharacterLibraryModal());
  await page.locator('#character-presets').selectOption('food-vlogger');
  const starter = await page.evaluate(() => ({ sheet: getActiveProject().character.sheet, prompts: getActiveProject().storyboard.map(s => s.visualPrompt) }));
  assert.ok(starter.sheet.includes('a brown canvas apron'), 'starter Food vlogger memuat pakaiannya');
  starter.prompts.forEach((p, i) => assert.ok(p.includes(starter.sheet), `starter: scene ${i + 1} ikut karakter starter`));

  // Foto referensi tersimpan per proyek dan bertahan setelah muat ulang.
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    canvas.getContext('2d').fillRect(0, 0, 8, 8);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  // 13ab-3: wajah cukup diunggah sekali di foto depan; kolom Foto acuan wajah terpisah sudah dihapus.
  assert.equal(await page.locator('#char-ref-upload').count(), 0, 'kolom foto acuan wajah terpisah sudah dihapus');
  await page.locator('#identity-photo-0').setInputFiles({ name: 'wajah.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(() => getActiveProject().character.setImages?.some(img => img.id === 'set-front' && img.dataUrl));
  assert.equal(await page.evaluate(() => localStorage.getItem('svr_projects_v1').includes('data:image')), false, 'foto depan tidak masuk localStorage');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && getActiveProject().character.setImages?.some(img => img.id === 'set-front' && img.dataUrl));
  assert.ok(await page.evaluate(() => Boolean(identityFrontImage(getActiveProject().character))), 'foto depan siap dipakai Buat pose dan Isi dari foto');

  // Simpan, beri nama, lalu pakai di proyek lain.
  await page.evaluate(() => saveCurrentCharacterToLibrary());
  await page.evaluate(() => goToStep(2));
  await page.getByRole('button', { name: /Perpustakaan karakter/ }).click();
  assert.equal(await page.locator('#char-lib-count').textContent(), '1', 'hitungan bertambah setelah simpan');
  const nameBox = page.getByRole('textbox', { name: 'Nama karakter', exact: true });
  assert.equal(await nameBox.inputValue(), 'Food vlogger (milikku)', 'nama awal dari preset');
  await nameBox.fill('Mbak Rina dapur');
  await nameBox.dispatchEvent('change');
  assert.equal(await page.evaluate(() => characterLibrary[0].name), 'Mbak Rina dapur', 'nama karakter tersimpan');
  await page.evaluate(() => toggleCharacterLibraryModal());
  const savedSheet = await page.evaluate(() => characterLibrary[0].character.sheet);

  const other = await page.evaluate(async () => {
    createNewProject();
    const proj = getActiveProject();
    proj.script = 'Satu dua tiga.\nEmpat lima enam.\nTujuh delapan.\nSembilan sepuluh.';
    goToStep(2);
    applyCharacterPreset('pekerja-kantor');
    goToStep(6);
    await generateStoryboardFromScript(true);
    await applyCharacterFromLibrary(characterLibrary[0].id);
    const after = getActiveProject();
    return {
      count: projects.length,
      sheet: after.character.sheet,
      ref: Boolean(after.character.setImages?.some(img => img.id === 'set-front' && img.dataUrl)),
      prompts: after.storyboard.map(s => s.visualPrompt),
      flow: after.storyboard.map(s => buildFlowPrompt(after, s))
    };
  });
  assert.equal(other.count, 2, 'proyek kedua dibuat');
  assert.equal(other.sheet, savedSheet, 'karakter simpanan dimuat di proyek lain');
  assert.ok(other.ref, 'foto depan ikut dimuat dari perpustakaan');
  other.prompts.forEach((p, i) => {
    assert.ok(p.includes(savedSheet), `proyek lain: scene ${i + 1} mengikuti karakter simpanan`);
    assert.ok(!p.includes('side-parted'), `proyek lain: scene ${i + 1} tanpa karakter lama`);
  });
  other.flow.forEach((p, i) => assert.ok(p.includes('a brown canvas apron'), `proyek lain: prompt Flow scene ${i + 1} ikut`));

  // ===== P6-3: cuplikan prompt =====
  await page.evaluate(() => { goToStep(6); renderStoryboard(); });
  await bukaAturAdegan(page, 0);
  await page.getByRole('button', { name: 'Sisipkan cuplikan prompt ke scene 1' }).click();
  assert.ok(await page.locator('#snippet-modal').isVisible(), 'modal cuplikan terbuka');
  assert.ok(await noHorizontalScroll(), 'modal cuplikan tanpa scroll horizontal');
  for (const group of ['Detail realisme', 'Pola dialog', 'Gerakan kamera']) {
    assert.ok(await page.locator('#snippet-list h3', { hasText: group }).isVisible(), `grup ${group} tampil`);
  }
  await page.getByRole('button', { name: 'Sisipkan Dorong pelan ke wajah' }).click();
  const PUSH = 'slow push-in camera move toward the face';
  let snip = await page.evaluate(() => {
    const proj = getActiveProject();
    return {
      scene: proj.storyboard[0].visualPrompt,
      second: proj.storyboard[1].visualPrompt,
      out: realisticScenePrompt(proj, 0),
      flow: buildFlowPrompt(proj, proj.storyboard[0])
    };
  });
  assert.ok(snip.scene.includes(PUSH), 'cuplikan masuk ke prompt scene 1');
  assert.ok(snip.scene.trim().endsWith('no on-screen text, no subtitles, no watermark'), 'penjaga teks layar tetap di akhir');
  assert.ok(!snip.second.includes(PUSH), 'scene 2 tidak ikut');
  assert.ok(snip.out.includes(PUSH) && snip.flow.includes(PUSH), 'cuplikan ikut ke prompt salin dan prompt Google Flow Langkah 7');
  assert.equal(await page.getByRole('textbox', { name: 'Prompt visual scene 1' }).inputValue(), snip.scene, 'kotak prompt di layar ikut berubah');
  const formula = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadPromptFormulaTxt())]).then(([d]) => d.path()).then(p => readFile(p, 'utf8'));
  assert.ok(formula.includes(PUSH), 'cuplikan ikut ke Prompt Formula');

  // Sisipkan dua kali: tidak dobel.
  await page.getByRole('button', { name: 'Sisipkan cuplikan prompt ke scene 1' }).click();
  assert.ok(await page.getByRole('button', { name: 'Sisipkan Dorong pelan ke wajah' }).isDisabled(), 'cuplikan yang sudah ada tidak bisa disisipkan lagi');

  // Cuplikan milik pengguna: tambah, muat ulang, ubah, hapus.
  await page.locator('#snippet-form-title').click();
  await page.getByRole('textbox', { name: 'Nama cuplikan' }).fill('Tunjuk produk');
  await page.getByRole('textbox', { name: 'Isi prompt (bahasa Inggris)' }).fill('smiles, then points at the product with the right index finger.');
  await page.getByRole('button', { name: 'Simpan cuplikan' }).click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('svr_prompt_snippets_v1'))[0].text), 'smiles, then points at the product with the right index finger', 'cuplikan pengguna tersimpan di perangkat');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 2);
  await page.evaluate(() => { goToStep(6); renderStoryboard(); showMobileScene(1); });
  await bukaAturAdegan(page, 1);
  await page.getByRole('button', { name: 'Sisipkan cuplikan prompt ke scene 2' }).click();
  await page.getByRole('button', { name: 'Ubah Tunjuk produk' }).click();
  await page.getByRole('textbox', { name: 'Isi prompt (bahasa Inggris)' }).fill('smiles, then points at the product with the left hand');
  await page.getByRole('button', { name: 'Simpan perubahan' }).click();
  await page.getByRole('button', { name: 'Sisipkan Tunjuk produk' }).click();
  snip = await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[1]));
  assert.ok(snip.includes('points at the product with the left hand'), 'cuplikan pengguna yang diubah ikut ke prompt Flow scene 2');

  // Backup: karakter (nama + foto referensi) dan cuplikan ikut, lalu pulih setelah dihapus.
  const backup = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())])
    .then(([d]) => d.path()).then(p => readFile(p, 'utf8')).then(JSON.parse);
  assert.equal(backup.characterLibrary[0].name, 'Mbak Rina dapur', 'nama karakter ikut backup');
  assert.ok(backup.characterLibrary[0].character.setImages.find(img => img.id === 'set-front').dataUrl.startsWith('data:image/'), 'foto depan ikut backup');
  assert.equal(backup.promptSnippets.length, 1, 'cuplikan pengguna ikut backup');
  await page.evaluate(async () => {
    await deleteCharacterFromLibrary(characterLibrary[0].id);
    openSnippetLibrary();
    deleteSnippet(promptSnippets[0].id);
    closeSnippetLibrary();
  });
  assert.equal(await page.evaluate(() => characterLibrary.length + promptSnippets.length), 0, 'perpustakaan dikosongkan');
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => characterLibrary.length === 1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && characterLibrary[0]?.character.setImages?.some(img => img.id === 'set-front' && img.dataUrl));
  assert.equal(await page.evaluate(() => characterLibrary[0].name), 'Mbak Rina dapur', 'impor memulihkan nama karakter');
  assert.equal(await page.evaluate(() => promptSnippets[0]?.label), 'Tunjuk produk', 'impor memulihkan cuplikan');

  // Backup versi lama (tanpa promptSnippets, tanpa refImages) tetap bisa diimpor.
  const legacy = { ...backup, promptSnippets: undefined, characterLibrary: backup.characterLibrary.map(e => ({ ...e, name: undefined, character: { ...e.character, refImages: undefined } })) };
  await page.locator('#backup-file-input').setInputFiles({ name: 'lama.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) });
  await page.waitForFunction(() => characterLibrary.length === 2);

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P6a lolos: 24 format (gaya naskah, P1-P3, animasi tanpa kunci kulit), perpustakaan karakter (tanpa starter ganda, nama, foto referensi, proyek lain, backup), cuplikan prompt (sisip, Langkah 7, milikku, backup).');
} finally {
  await browser.close();
}
