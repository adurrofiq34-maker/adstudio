// Uji P13f: sheet lengkap. 13f-1 set foto identitas karakter (6 slot, perpustakaan satu
// entri), 13f-2 foto lokasi multi-sudut dan foto latar per adegan, 13f-3 foto produk
// multi-sisi di luar lipatan, 13f-4 tiga sheet sejajar dan propagasi kata, 13f-5 penjelasan
// foto tidak otomatis ke Flow (unggah, Render, landing), 13f-6 lencana Flow paling hemat,
// 13f-7 mode Gemini/manual, alasan kontrol mati, tanpa preset. Proyek lama tetap terbuka.
// Tanpa API Key asli, tanpa engine video. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan, unggahSudut } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const file = name => ({ name, mimeType: 'image/png', buffer: PNG });
const UPLOAD_NOTE = 'Foto dan Sheet tidak otomatis terkirim ke Google Flow. Siapkan Sheet di sini, lalu unggah ulang Sheet itu di Flow sebagai Ingredients / Character.';
const REUPLOAD = 'Daftarkan foto wajah depan di menu Karakter Flow, unggah 3 Sheet di bawah ini (Character Sheet, Product Sheet dan Location Sheet), lalu tempel promptnya.';
const LANDING_LINE = 'AdStudio tidak me-render video. Render dilakukan di Google Flow dengan akun dan biaya Anda sendiri.';
// 13s-2: kredit harian dihitung dari total durasi adegan proyek (proyek contoh 32 detik).
// 13y-1: kuota gratis Flow dihitung per bulan, render uji 360p x1 (dicek 11 Desember 2026).
const FLOW_CREDIT = '50 kredit gratis per bulan. Proyek ini 32 detik × 1 kredit/detik = ±32 kredit di 360p x1 (render uji), muat dalam kuota gratis bulan ini bila kreditmu masih utuh. Tanpa biaya tambahan di luar akun Google Anda.';
const FLOW_EXPIRE = 'Kuota gratis dihitung per bulan. Sisa kredit dan tanggal reset tampil di Flow (dicek 11 Desember 2026).';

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
  const url = pathToFileURL(resolve('dist/studio/index.html')).href;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await page.evaluate(() => Boolean(apiSettings.gemini || apiSettings.deepseek)), false, 'uji berjalan tanpa API Key');
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const toastHas = text => page.waitForFunction(t => [...document.querySelectorAll('#toast-container > div')].some(el => el.textContent.includes(t)), text);
  const allPrompts = () => page.evaluate(() => {
    const proj = getActiveProject();
    return proj.storyboard.map((_, i) => [realisticScenePrompt(proj, i), buildFlowPrompt(proj, proj.storyboard[i]), buildSceneImagePrompt(proj, i)].join('\n'));
  });
  const visibleNotes = selector => page.locator(`${selector} [data-upload-note]`).evaluateAll(els => els.filter(el => el.offsetParent !== null).map(el => el.textContent.trim()));

  // ===== 13f-3: foto produk multi-sisi terlihat di Langkah 1 tanpa membuka lipatan =====
  await page.evaluate(() => goToStep(1));
  await page.locator('label:has(input[name="prod-kind"][value="fisik"])').click();
  assert.equal(await page.locator('#product-adv').evaluate(el => el.open), false, 'lipatan Detail produk tetap tertutup');
  assert.ok(await page.locator('#product-photos-grid').isVisible(), 'slot foto produk terlihat tanpa membuka lipatan');
  assert.deepEqual(await page.locator('#product-photos-grid .product-slot-label').allTextContents(), ['Depan', 'Belakang', 'Tutup', 'Tulisan label'], '4 sisi produk');
  assert.ok((await page.locator('#product-photos-example').textContent()).includes('foto tube skincare: depan, belakang, tutup'), 'contoh foto tube skincare');
  assert.deepEqual(await visibleNotes('#product-visual-wrap'), [UPLOAD_NOTE], '13f-5: penjelasan di bawah unggah foto produk');
  await page.locator('#product-photo-0').setInputFiles(file('depan.png'));
  await page.waitForFunction(() => (getActiveProject().productImages || []).length === 1);
  assert.ok(await page.locator('#product-photo-warn').isVisible(), 'peringatan satu foto muncul');
  assert.ok((await page.locator('#product-photo-warn').textContent()).startsWith('Label produk bisa berubah antar adegan'), 'teks peringatan satu foto');
  await page.locator('#product-photo-1').setInputFiles(file('belakang.png'));
  await page.waitForFunction(() => (getActiveProject().productImages || []).length === 2);
  assert.equal(await page.locator('#product-photo-warn').isVisible(), false, 'dua foto: peringatan hilang');
  assert.ok(await noHorizontalScroll(), 'Langkah 1 375px tanpa scroll horizontal');

  // ===== 13ab-2: tanpa mode Unggah manual / Buat dengan Gemini, tanpa API Key =====
  await page.evaluate(() => goToStep(2));
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  assert.equal(await page.locator('input[name="character-mode"]').count(), 0, 'pilihan mode manual/Gemini sudah dihapus');
  assert.equal(await page.locator('#character-mode-panel').count(), 0, 'panel mode sudah dihapus');
  // Tanpa Gemini Key tombol buat pose disembunyikan; bila dipanggil tetap memberi pesan.
  assert.equal(await page.locator('#generate-character-wrap').isVisible(), false, 'tombol buat pose tersembunyi tanpa API Key');
  assert.ok((await page.locator('#char-status-text').textContent()).includes('butuh Gemini API Key'), 'status menyebut syarat Gemini API Key');
  await page.evaluate(() => generateCharacterSet());
  assert.ok((await page.locator('#char-status-text').textContent()).startsWith('Atur API Key Gemini dulu'), 'Buat pose tanpa API Key memberi pesan');
  await page.locator('[data-angle-manual]').click(); // 1.37.0: kisi 9 sudut dibuka lewat Isi sendiri per sudut
  // P13aa: tombol massal tersembunyi tanpa Gemini Key; bila dipanggil tetap memberi pesan.
  assert.ok(await page.locator('#btn-generate-set').isHidden(), 'Buat foto set tersembunyi tanpa API Key');
  await page.evaluate(() => generateIdentitySet());
  assert.ok((await page.locator('#identity-set-status').textContent()).startsWith('Atur API Key Gemini dulu'), 'Buat foto set tanpa API Key memberi pesan');

  // Terkunci: tombol unggah pose dan menu contoh memberi alasan
  await page.locator('#character-lock-row').getByRole('button', { name: /^Kunci/ }).click();
  assert.ok((await page.locator('#pose-lock-reason').textContent()).startsWith('Tokoh terkunci, klik Ubah kunci dulu'), 'petak pose saat terkunci memberi alasan');
  assert.ok(await page.locator('#character-lock-reason').isVisible(), 'alasan contoh dan kolom terkunci terlihat');
  assert.ok(await page.locator('#identity-set-reason').isVisible(), 'alasan set foto terkunci terlihat');
  await page.evaluate(() => startCharacterWithoutPreset());
  await toastHas('Tokoh terkunci, klik Ubah kunci dulu');
  const lockedHair = await page.locator('#char-hair').inputValue();
  assert.ok(lockedHair.length > 0, 'Kosongkan kolom saat terkunci tidak mengosongkan kolom');
  await page.locator('#character-lock-row').getByRole('button', { name: 'Ubah kunci' }).click();
  assert.equal(await page.locator('#character-lock-reason').isVisible(), false, 'alasan hilang setelah kunci dibuka');

  // Acuan gerak: Pose 01 bisa diunggah langsung + toast
  await page.locator('#manual-pose-0').setInputFiles(file('pose1.png'));
  await page.waitForFunction(() => (getActiveProject().character.images || []).some(img => img.id === 'closeup' && img.dataUrl));
  await toastHas('Foto karakter ditambahkan ke pose ini');

  // Contoh tidak wajib: menu berisi 9 contoh, Kosongkan kolom membuka kolom kosong
  assert.equal(await page.locator('#character-presets').count(), 0, 'menu Mulai dari contoh sudah dibuang');
  assert.equal(await page.evaluate(() => /10 preset/i.test(document.body.innerText)), false, 'tidak ada tulisan 10 preset');
  await page.locator('#btn-no-preset').click();
  assert.equal(await page.locator('#char-hair').inputValue(), '', 'kolom rambut dikosongkan');
  assert.equal(await page.locator('#char-hair').isDisabled(), false, 'kolom rambut bisa diisi');
  await page.locator('#char-hair').fill('Rambut ikal pendek cokelat tua');
  await page.locator('#char-outfit').fill('Kemeja linen hijau zaitun');
  assert.ok((await page.locator('#character-sheet-text').inputValue()).length > 20, 'Character Sheet terbentuk tanpa preset');

  // ===== 13f-1: set foto identitas 6 slot =====
  // 1.37.0: foto depan di langkah 1, 9 sudut sama dengan panel Sheet di kisi bawahnya.
  assert.deepEqual(await page.locator('#identity-set-wrap .identity-row-label').allTextContents(), ['Potret wajah depan'], 'langkah 1 hanya foto depan');
  assert.equal(await page.locator('#identity-set-wrap .angle-tile').count(), 9, '9 sudut karakter');
  assert.equal(await page.locator('#angle-count').textContent(), '0 dari 9', 'hitungan jujur 0 dari 9');
  assert.ok(/bukan jaminan/i.test(await page.locator('#identity-set-wrap').textContent()), 'tidak menjanjikan wajah sama');
  assert.deepEqual(await visibleNotes('#identity-set-wrap'), [UPLOAD_NOTE], '13f-5: penjelasan di bawah unggah set foto');
  const SUDUT_UJI = ['set-face-34', 'set-face-side', 'set-half-front'];
  await page.locator('#identity-photo-0').setInputFiles(file('set0.png'));
  await page.waitForFunction(() => (getActiveProject().character.setImages || []).length === 1);
  for (const [i, id] of SUDUT_UJI.entries()) await unggahSudut(page, id, file(`set${i + 1}.png`));
  assert.equal(await page.locator('#angle-count').textContent(), '3 dari 9', 'hitungan 3 dari 9 sudut (foto depan terpisah)');
  const sheetA = await page.locator('#character-sheet-text').inputValue();
  await page.locator('button', { hasText: 'Simpan ke perpustakaan' }).click();
  await page.waitForFunction(() => characterLibrary.length === 1);
  const libEntry = await page.evaluate(() => ({ set: characterLibrary[0].character.setImages.length, sheet: characterLibrary[0].character.sheet, poses: characterLibrary[0].character.images.length }));
  assert.deepEqual(libEntry, { set: 4, sheet: sheetA, poses: 1 }, 'perpustakaan menyimpan satu entri: sheet, pose, dan set');
  // Hapus set dan ubah sheet, lalu pakai ulang dari perpustakaan
  await page.evaluate(async ids => { for (const id of ids) await removeIdentityPhoto(id); }, ['set-front', ...SUDUT_UJI]);
  assert.equal(await page.evaluate(() => (getActiveProject().character.setImages || []).length), 0, 'set dikosongkan');
  await page.locator('#char-outfit').fill('Kaos putih polos');
  await page.evaluate(() => toggleCharacterLibraryModal());
  assert.ok((await page.locator('[data-lib-set-count]').first().textContent()).includes('4 foto set'), 'perpustakaan menampilkan jumlah foto set');
  await page.locator('#char-library-list').getByRole('button', { name: 'Pakai karakter' }).first().click();
  await page.waitForFunction(() => (getActiveProject().character.setImages || []).length === 4);
  assert.equal(await page.locator('#character-sheet-text').inputValue(), sheetA, 'sheet dipulihkan');
  assert.equal(await page.locator('#angle-count').textContent(), '3 dari 9', 'semua foto set dipulihkan');
  // Simpan entri kedua: entri lama tetap ada
  await page.locator('button', { hasText: 'Simpan ke perpustakaan' }).click();
  await page.waitForFunction(() => characterLibrary.length === 2);
  assert.equal(await page.evaluate(() => characterLibrary[1].character.setImages.length), 4, 'entri lama tidak terhapus');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 375px tanpa scroll horizontal');

  // ===== 13f-2: foto lokasi multi-sudut =====
  assert.deepEqual(await page.locator('#location-photos-grid .product-slot-label').allTextContents(),
    ['Wide shot lokasi', 'Sudut kiri', 'Sudut kanan', 'Detail props / meja'], '4 sudut lokasi');
  assert.deepEqual(await visibleNotes('#location-photos-wrap'), [], 'P13aa: catatan unggah tidak diulang di kartu Lokasi (sudah ada di Character Sheet)');
  // Lokasi tersimpan lama (tanpa foto) tidak berubah
  const legacyLoc = { id: 'loc_lama', name: 'Lokasi lama', createdAt: '1/12/2026', setting: 'Dapur rumah', props: '', lighting: '', mood: '', translations: {} };
  await page.evaluate(entry => { locationLibrary.push(entry); persistLocationLibrary(); updateLocationLibCount(); }, legacyLoc);
  await page.locator('#location-photo-0').setInputFiles(file('wide.png'));
  await page.waitForFunction(() => (getActiveProject().locationImages || []).length === 1);
  await page.locator('#location-photo-3').setInputFiles(file('props.png'));
  await page.waitForFunction(() => (getActiveProject().locationImages || []).length === 2);
  assert.equal(await page.locator('#location-photos-count').textContent(), '2 dari 4 foto', 'hitungan foto lokasi');
  // 13i-4a: tanpa preset juga mengosongkan Latar, jadi latar diisi dulu sebelum disimpan.
  if (!(await page.locator('#char-bg').inputValue()).trim()) await page.locator('#char-bg').fill('Ruang tamu rumah dengan sofa abu');
  await page.evaluate(() => saveCurrentLocationToLibrary());
  await page.waitForFunction(() => locationLibrary.length === 2);
  assert.deepEqual(await page.evaluate(() => locationLibrary[0].images.map(img => img.id)), ['loc-wide', 'loc-props'], 'foto ikut ke lokasi tersimpan');
  assert.deepEqual(await page.evaluate(() => { const { images, ...rest } = locationLibrary[1]; return { rest, images }; }), { rest: legacyLoc, images: undefined }, 'lokasi tersimpan lama tidak berubah');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('svr_location_library_v1'))[0].images.some(img => img.dataUrl)), false, 'localStorage tanpa isi foto');
  // Kunci lokasi: unggah foto memberi alasan
  await page.locator('#location-lock-row').getByRole('button', { name: 'Kunci lokasi' }).click();
  await page.locator('#location-photos-grid .slot-upload').first().click({ force: true });
  assert.ok((await page.locator('#location-photos-reason').textContent()).startsWith('Lokasi terkunci, klik Ubah kunci dulu'), 'unggah lokasi saat terkunci memberi alasan');
  assert.ok(await page.locator('#location-lock-reason').isVisible(), 'alasan kolom lokasi terkunci terlihat');
  await page.locator('#location-lock-row').getByRole('button', { name: 'Ubah kunci' }).click();

  // ===== 13f-4: propagasi satu kata Location Sheet dan Product Sheet ke semua adegan =====
  await page.evaluate(() => {
    const proj = getActiveProject();
    proj.storyboard.forEach((_, i) => setSceneActivity(i, 'latar'));
  });
  assert.ok(await page.evaluate(() => getActiveProject().storyboard.length >= 2), 'ada storyboard contoh');
  await page.locator('#char-bg').fill('a teak wooden desk by a bright window');
  let prompts = await allPrompts();
  prompts.forEach((p, i) => assert.ok(p.includes('a teak wooden desk by a bright window'), `adegan ${i + 1}: Location Sheet masuk`));
  await page.locator('#char-bg').fill('a pine wooden desk by a bright window');
  prompts = await allPrompts();
  prompts.forEach((p, i) => {
    assert.ok(p.includes('a pine wooden desk by a bright window'), `adegan ${i + 1}: kata baru Location Sheet ikut`);
    assert.ok(!p.includes('teak wooden desk'), `adegan ${i + 1}: kata lama Location Sheet hilang`);
  });
  await page.evaluate(() => {
    const proj = getActiveProject();
    proj.product.sheet = 'white squeeze tube 50 ml with a mint green flip cap, label "Calm Gel"';
    saveToStorage();
  });
  prompts = await allPrompts();
  prompts.forEach((p, i) => assert.ok(p.includes('mint green flip cap'), `adegan ${i + 1}: Product Sheet masuk`));
  await page.evaluate(() => { getActiveProject().product.sheet = 'white squeeze tube 50 ml with a lavender flip cap, label "Calm Gel"'; saveToStorage(); });
  prompts = await allPrompts();
  prompts.forEach((p, i) => {
    assert.ok(p.includes('lavender flip cap') && !p.includes('mint green flip cap'), `adegan ${i + 1}: detail baru Product Sheet ikut`);
  });

  // ===== 13f-2: foto latar per adegan di Langkah 6, prompt tidak berubah =====
  await page.evaluate(() => goToStep(6));
  const before = await allPrompts();
  await page.locator('#scene-bg-photo-0').selectOption('loc-wide');
  // HP menampilkan satu adegan per layar, adegan 02 diatur lewat fungsi yang sama.
  await page.evaluate(() => setSceneBgPhoto(1, 'own'));
  await page.locator('#scene-bg-file-1').setInputFiles(file('latar2.png'));
  await page.waitForFunction(() => (getActiveProject().sceneBgImages || []).some(img => img.id === 'bg-2'));
  // P13v: prompt video tetap sama; hanya prompt frame awal yang memakai foto latar sebagai acuan tempat.
  const videoOnly = list => list.map(text => text.split('\n').slice(0, 2).join('\n'));
  assert.deepEqual(videoOnly(await allPrompts()), videoOnly(before), 'foto latar tidak mengubah teks prompt video');
  assert.deepEqual(await page.evaluate(() => [0, 1, 2].map(i => buildSceneImagePrompt(getActiveProject(), i).includes('location reference photo'))), [true, true, false], 'P13v: frame awal memakai foto latar yang dipilih');
  assert.deepEqual(await page.evaluate(() => getActiveProject().sceneBgPhotos.slice(0, 2)), ['loc-wide', 'own'], 'pilihan foto latar tersimpan');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 375px tanpa scroll horizontal');

  // ===== 13f-6: lencana Flow ikut dibuang bersama pemilih engine (Rapikan UX); info kredit tetap di Render =====
  assert.equal(await page.locator('[data-flow-recommended]').count(), 0, 'lencana pemilih engine sudah dibuang');

  // ===== 13f-5: Render, daftar bahan dan langkah unggah ulang =====
  await page.evaluate(() => goToStep(7));
  assert.equal((await page.locator('[data-render-reupload]').textContent()).trim(), REUPLOAD, 'teks unggah ulang di Render kata per kata');
  assert.ok(await page.locator('[data-render-reupload]').isVisible(), 'teks unggah ulang terlihat');
  assert.ok((await page.locator('[data-render-photo-note]').textContent()).includes('Videonya tetap dibuat di Flow'), 'penjelasan foto bukan video');
  const materials = await page.locator('#render-materials-list').textContent();
  for (const part of ['set-wajah-depan', 'lokasi-wide.png', 'lokasi-props.png', 'produk-depan', 'produk-belakang', 'latar-adegan-02', '@latar_adegan_01', '@latar_adegan_02', 'Latar adegan 01']) {
    assert.ok(materials.includes(part), `daftar bahan memuat ${part}`);
  }
  assert.match(materials, /@karakter_/, 'nama @ karakter tercantum');
  assert.match(materials, /@produk_/, 'nama @ produk tercantum');
  assert.match(materials, /@lokasi_/, 'nama @ lokasi tercantum');
  const zipNames = await page.evaluate(() => flowDownloadFiles(getActiveProject()).map(f => f.name));
  assert.ok(zipNames.some(n => n.includes('-set-wajah-depan')) && zipNames.includes('lokasi-wide.png') && zipNames.some(n => n.startsWith('latar-adegan-02')), 'ZIP bahan memuat set, lokasi, dan latar sendiri');
  assert.equal(zipNames.filter(n => n === 'lokasi-wide.png').length, 1, 'foto lokasi yang dipakai latar tidak digandakan di ZIP');
  assert.equal(await page.locator('#engine-notes, [data-engine-cost]').count(), 0, 'perbandingan engine sudah dibuang');
  assert.ok((await page.locator('[data-flow-daily-fit]').first().textContent()).includes('kredit'), 'info kredit Flow tetap ada (Langkah 3)');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 375px tanpa scroll horizontal');

  // Tidak ada klaim wajah 100% sama atau foto otomatis ke Flow
  const bodyText = await page.evaluate(() => document.body.innerText);
  assert.ok(!/100% sama|otomatis dipakai Flow|otomatis terkirim ke Flow/i.test(bodyText), 'tanpa klaim berlebihan');
  assert.ok(!/\u2014/.test(bodyText), 'tanpa em dash');

  // ===== Muat ulang: foto set, lokasi, latar tetap ada =====
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length >= 1 && (getActiveProject().character.setImages || []).some(img => img.dataUrl));
  assert.deepEqual(await page.evaluate(() => {
    const p = getActiveProject();
    return [p.character.setImages.filter(i => i.dataUrl).length, p.locationImages.filter(i => i.dataUrl).length, p.sceneBgImages.filter(i => i.dataUrl).length, locationLibrary[0].images.filter(i => i.dataUrl).length];
  }), [4, 2, 1, 2], 'foto tersimpan setelah muat ulang');

  // ===== Backup: set, lokasi, latar ikut; proyek lama tanpa field baru tetap terbuka =====
  const roundTrip = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    const read = readBackupProject(raw, 'uji-backup');
    return [read.character.setImages.length, read.locationImages.length, read.sceneBgImages.length, read.sceneBgPhotos.slice(0, 2)];
  });
  assert.deepEqual(roundTrip, [4, 2, 1, ['loc-wide', 'own']], 'backup membawa foto P13f');
  await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    delete raw.locationImages; delete raw.sceneBgImages; delete raw.sceneBgPhotos; delete raw.character.setImages;
    const read = readBackupProject(raw, 'lama-1112');
    projects.push(read);
    activeProjectId = read.id;
    saveToStorage();
    loadActiveProjectIntoUI();
  });
  for (const step of [1, 2, 6, 7]) await page.evaluate(n => goToStep(n), step);
  assert.equal(await page.locator('#angle-count').textContent(), '0 dari 9', 'proyek lama: sudut kosong');
  assert.equal(await page.locator('#identity-set-wrap [data-row-state="empty"]').count(), 1, 'foto depan kosong tertulis Belum ada');
  assert.equal(await page.locator('#identity-set-wrap [data-angle-wait]').count(), 1, 'proyek lama tanpa foto sudut: satu baris penanda, bukan 9 petak kosong');

  // ===== 13f-4 desktop: tiga sheet sejajar =====
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => goToStep(6));
  await page.locator('#sheet-panel-6 > summary').click();
  const boxes = await page.locator('#sheet-panel-body .sheet-col').evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; }));
  assert.equal(boxes.length, 3, 'tiga kolom sheet');
  assert.ok(boxes[0].y === boxes[1].y && boxes[1].y === boxes[2].y && boxes[0].x < boxes[1].x && boxes[1].x < boxes[2].x, 'desktop: tiga sheet sejajar');
  await page.setViewportSize({ width: 375, height: 812 });
  const stacked = await page.locator('#sheet-panel-body .sheet-col').evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().x)));
  assert.ok(stacked[0] === stacked[1] && stacked[1] === stacked[2], 'HP: tiga sheet bertumpuk');

  // ===== Landing: satu baris faktual =====
  const landing = await readFile(resolve('dist/index.html'), 'utf8');
  assert.ok(landing.includes(LANDING_LINE), 'landing memuat baris render tidak di AdStudio');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-p13f-sheet: semua lulus (set foto identitas dan perpustakaan, foto lokasi dan latar per adegan, foto produk multi-sisi, tiga sheet sejajar dan propagasi, penjelasan unggah dan Render, lencana Flow, mode Gemini/manual dan alasan kontrol mati, proyek lama, 375px dan desktop).');
} finally {
  await browser.close();
}
