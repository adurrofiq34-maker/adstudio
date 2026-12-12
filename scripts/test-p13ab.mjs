// Uji P13ab (Langkah 2 lebih lurus, 1.32.0, 12 Des 2026):
// - 13ab-2: pilihan Unggah manual / Buat dengan Gemini dan 4 prompt pose manual dibuang. Petak Acuan
//   gerak selalu bisa diunggah; tombol buat pose hanya muncul dengan Gemini Key. Label pose di Render
//   hanya muncul bila foto pose itu ada.
// - 13ab-3: satu pintu wajah. Kolom Foto acuan wajah dibuang; Isi dari foto membaca foto depan.
// - 13ab-4: urutan kartu Pemeran, Character Sheet, Penampilan, Lokasi. Preset jadi satu menu dan
//   tidak mengganti Latar.
// - 13ab-5: Karakter suara pindah ke kartu Pemeran; kolom detail di lipatan Detail tambahan.
// - 13ab-6: prompt Character Sheet membawa usia dan hijab.
// - 13ab-7: contoh karakter yang cocok dengan produk Langkah 1 di urutan atas; catatan proyek contoh Scripta.
// Tanpa API Key, tanpa permintaan keluar. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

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
    await page.evaluate(() => { dismissSampleNotice?.(); goToStep(2); });
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

    // ===== 13ab-4: urutan kartu =====
    const order = await page.evaluate(() => [...document.querySelectorAll('#step-2 > section, #step-2 > details')].map(el => el.id));
    assert.deepEqual(order, ['cast-card', 'identity-set-wrap', 'char-form-card', 'location-card', 'char-result-adv'], `${tag}: urutan kartu Langkah 2`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 2 tanpa scroll horizontal`);

    // ===== 13ab-2 / 13ab-3: elemen lama sudah hilang =====
    for (const sel of ['input[name="character-mode"]', '#character-mode-panel', '#manual-upload-note', '#manual-prompt-list', '#char-ref-upload', '#reference-upload-wrap', '#char-photo-fill', '#character-presets button']) {
      assert.equal(await page.locator(sel).count(), 0, `${tag}: ${sel} sudah dibuang`);
    }
    for (const fn of ['setCharacterMode', 'buildManualPosePrompts', 'copyPromptAndOpenGemini', 'handleReferenceImageUpload']) {
      assert.equal(await page.evaluate(name => typeof window[name], fn), 'undefined', `${tag}: ${fn} sudah dibuang`);
    }

    // ===== 13ab-5: suara di kartu Pemeran, detail di lipatan =====
    assert.equal(await page.locator('#cast-card #char-voice').count(), 1, `${tag}: Karakter suara di kartu Pemeran`);
    assert.equal(await page.locator('#char-adv #char-voice').count(), 0, `${tag}: suara tidak lagi di lipatan detail`);
    for (const id of ['char-skin', 'char-style', 'char-face', 'char-build', 'char-ethnicity', 'char-pose-style']) {
      assert.equal(await page.locator(`#char-adv #${id}`).count(), 1, `${tag}: ${id} di lipatan Detail tambahan`);
    }
    assert.equal(await page.locator('#char-adv').evaluate(el => el.open), false, `${tag}: Detail tambahan tertutup`);
    for (const id of ['char-gender', 'char-age', 'char-hair', 'char-outfit']) {
      assert.equal(await page.locator(`#${id}`).isVisible(), true, `${tag}: ${id} terlihat tanpa membuka lipatan`);
    }
    await page.evaluate(() => { setCastMode('duo'); setCastSlot('b'); });
    assert.ok((await page.locator('#char-voice-label').textContent()).startsWith('Karakter suara '), `${tag}: label suara menyebut tokoh di mode dialog`);
    assert.notEqual((await page.locator('#char-voice-label').textContent()).trim(), 'Karakter suara', `${tag}: label suara memuat nama tokoh`);
    await page.evaluate(() => { setCastSlot('a'); setCastMode('solo'); });
    assert.equal((await page.locator('#char-voice-label').textContent()).trim(), 'Karakter suara', `${tag}: label suara polos di 1 orang`);

    // ===== 13ab-4 / 13ab-7: menu contoh, tidak mengganti Latar, saran dari produk =====
    assert.equal(await page.locator('#character-presets').evaluate(el => el.tagName), 'SELECT', `${tag}: preset berupa menu`);
    const groups = await page.locator('#character-presets optgroup').evaluateAll(list => list.map(g => ({ label: g.label, items: [...g.children].map(o => o.value) })));
    assert.equal(groups[0]?.label, 'Cocok untuk produkmu', `${tag}: grup saran di atas`);
    // Scripta: target pembeli kreator konten, jadi contoh kreator di atas.
    assert.ok(groups[0].items.includes('mahasiswi-hijab') && groups[0].items.length <= 3, `${tag}: saran Scripta memuat contoh kreator, paling banyak 3`);
    assert.equal(groups[0].items.length + groups[1].items.length, 9, `${tag}: total tetap 9 contoh`);
    const suggestions = await page.evaluate(() => ({
      kopi: suggestedPresetIds({ product: { name: 'Kopi Susu Gula Aren', benefit: 'Segar', audience: 'Pekerja muda', problem: 'Ngantuk', kind: 'fisik' } }),
      serum: suggestedPresetIds({ product: { name: 'Serum Wajah Cerah', benefit: 'Kulit wajah lembap', audience: 'Perempuan 20-an', problem: 'Kusam', kind: 'fisik' } }),
      jasa: suggestedPresetIds({ product: { name: 'Jasa Desain Logo', benefit: 'Cepat', audience: 'Pemilik UMKM', problem: 'Logo jelek', kind: 'disebut' } }),
      kosong: suggestedPresetIds({ product: {} })
    }));
    assert.equal(suggestions.kopi[0], 'food-vlogger', `${tag}: produk minuman menyarankan Food vlogger`);
    assert.equal(suggestions.serum[0], 'beauty-creator', `${tag}: produk kecantikan menyarankan Kreator kecantikan`);
    assert.ok(suggestions.jasa.includes('bapak-umkm'), `${tag}: jasa untuk UMKM menyarankan Bapak pemilik usaha`);
    assert.deepEqual(suggestions.kosong, [], `${tag}: produk kosong tanpa saran`);

    const bgBefore = await page.locator('#char-bg').inputValue();
    await page.locator('#character-presets').selectOption('bapak-umkm');
    assert.equal(await page.locator('#char-hair').inputValue(), 'Rambut pendek dengan sedikit uban', `${tag}: contoh mengisi kolom rambut`);
    assert.equal(await page.locator('#char-bg').inputValue(), bgBefore, `${tag}: contoh tidak mengganti Latar`);
    assert.equal(await page.locator('#character-presets').inputValue(), '', `${tag}: menu kembali ke Pilih contoh karakter`);

    // ===== 13ab-3: Isi dari foto depan =====
    await page.locator('#btn-photo-fill').click();
    assert.ok((await page.locator('#photo-fill-status').textContent()).startsWith('Unggah foto depan dulu'), `${tag}: tanpa foto depan, arahkan ke foto depan`);
    const px = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 8; c.getContext('2d').fillRect(0, 0, 8, 8); return c.toDataURL('image/png').split(',')[1]; });
    await page.locator('#identity-photo-0').setInputFiles({ name: 'depan.png', mimeType: 'image/png', buffer: Buffer.from(px, 'base64') });
    await page.waitForFunction(() => getActiveProject().character.setImages?.some(img => img.id === 'set-front' && img.dataUrl));
    await page.locator('#btn-photo-fill').click();
    assert.ok((await page.locator('#photo-fill-status').textContent()).includes('butuh Gemini API Key'), `${tag}: dengan foto depan tanpa key, sebut syarat Gemini`);
    assert.equal(await page.evaluate(() => (getActiveProject().character.refImages || []).length), 0, `${tag}: tidak ada lagi foto acuan terpisah`);

    // ===== 13ab-6: prompt Character Sheet membawa usia dan hijab =====
    const sheet = await page.evaluate(() => {
      const p = getActiveProject();
      const keep = { ...p.character };
      p.character.gender = 'Perempuan'; p.character.age = '30-an'; p.character.hair = 'Hijab instan warna krem';
      const withHijab = museSheetPrompt(p, 'character');
      p.character.hair = 'Rambut hitam sebahu';
      const noHijab = museSheetPrompt(p, 'character');
      p.character.hair = '';
      const empty = museSheetPrompt(p, 'character');
      Object.assign(p.character, keep);
      return { withHijab, noHijab, empty };
    });
    assert.ok(sheet.withHijab.includes('GENDER:** Female, in their 30s'), `${tag}: usia ikut di baris gender`);
    assert.ok(/HIJAB:\*\* Hijab instan warna krem|HIJAB:\*\* [^\n]*hijab/i.test(sheet.withHijab), `${tag}: hijab dari kolom masuk prompt`);
    assert.ok(sheet.noHijab.includes('HIJAB:** None'), `${tag}: rambut tanpa hijab ditulis None`);
    assert.ok(/HIJAB:\*\* Not provided/i.test(sheet.empty), `${tag}: kolom kosong tetap Not provided`);

    // ===== 13ab-2: Acuan gerak tanpa mode =====
    await page.evaluate(() => { document.getElementById('char-result-adv').open = true; });
    assert.equal(await page.locator('#poses-title').textContent(), 'Acuan gerak (opsional)', `${tag}: judul Acuan gerak`);
    assert.equal(await page.locator('#generate-character-wrap').isVisible(), false, `${tag}: tombol buat pose tersembunyi tanpa key`);
    assert.equal(await page.locator('#character-poses-grid input[type="file"]').count(), 4, `${tag}: 4 petak unggah selalu ada`);
    await page.evaluate(() => { apiSettings.gemini = 'AIza-uji-tampilan'; renderCharacterPoses(); });
    assert.equal(await page.locator('#generate-character-wrap').isVisible(), true, `${tag}: tombol buat pose muncul dengan key`);
    const posePrompts = await page.evaluate(() => buildPosePrompts());
    assert.ok(posePrompts.every(p => p.startsWith('Keep the exact same person')), `${tag}: dengan foto depan, semua pose memakai acuan wajah`);
    await page.evaluate(() => { apiSettings.gemini = ''; renderCharacterPoses(); });
    assert.equal(await noHorizontalScroll(), true, `${tag}: Acuan gerak tanpa scroll horizontal`);

    // ===== 13ab-2: label pose di Render hanya bila foto pose ada =====
    const labels = await page.evaluate(() => {
      const p = getActiveProject();
      const none = p.storyboard.map((_, i) => scenePoseLabel(p, i));
      const keep = p.character.images;
      const px = (() => { const c = document.createElement('canvas'); c.width = c.height = 4; c.getContext('2d').fillRect(0, 0, 4, 4); return c.toDataURL('image/png'); })();
      p.character.images = [{ id: castPoses(p, 'a')[0].id, label: 'pose', dataUrl: px }];
      const one = p.storyboard.map((_, i) => scenePoseLabel(p, i));
      p.character.images = keep;
      return { none, one };
    });
    assert.ok(labels.none.every(l => l === ''), `${tag}: tanpa foto pose, tidak ada label pose`);
    assert.ok(labels.one[0].startsWith('Pose 1') && labels.one.slice(1).every(l => l === '' || l.startsWith('Pose 1')), `${tag}: label hanya untuk pose yang fotonya ada`);

    // ===== 13ab-7: catatan proyek contoh Scripta =====
    await page.evaluate(() => {
      const p = getActiveProject();
      p.character.setImages = [];
      renderIdentitySet();
    });
    assert.ok((await page.locator('#hint-2').textContent()).includes('Proyek contoh Scripta tidak membawa foto'), `${tag}: catatan Scripta tanpa foto`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(outside, [], `${tag}: tanpa permintaan AI`);
    await context.close();
  }
  console.log('Uji P13ab lulus: Langkah 2 satu pintu wajah, contoh dari produk, acuan gerak opsional, Sheet membawa usia dan hijab.');
} finally {
  await browser.close();
}
