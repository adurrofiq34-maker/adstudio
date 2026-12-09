// Uji P5: kejujuran landing (billing Gemini, garansi 7 hari), naskah contoh Scripta,
// durasi 8 detik per scene, prompt Inggris tanpa sisa Bahasa Indonesia, dan tautan
// Panduan API Key saat gagal. AI ditiru di halaman, tanpa API sungguhan.
// Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

// Kata Indonesia yang muncul di isi kolom preset dan contoh. Dialog memang Bahasa
// Indonesia, jadi teks di dalam tanda kutip dibuang sebelum diperiksa.
const INDONESIAN = /\b(dan|dengan|yang|warna|rambut|meja|dapur|kamar|kemeja|celana|kaus|kaos|gamis|toko|kafe|ruang|rapi|hitam|putih|cokelat|krem|kerja|jendela|cahaya|pagi|rumah|lengan|tergerai|dikuncir|sebahu|uban)\b/i;
const withoutQuotes = text => String(text).replace(/"[^"]*"/g, '');

// 1. Landing: teks billing Gemini dan garansi bersyarat.
const landing = await readFile(resolve('dist/index.html'), 'utf8');
assert.ok(landing.includes('10. Perlu kunci API Gemini? Berapa biayanya?'), 'FAQ biaya Gemini');
assert.ok(landing.includes('wajib mengaktifkan penagihan (billing) di Google AI Studio'), 'FAQ menyebut billing wajib untuk gambar');
assert.ok(landing.includes('bisa memakai kuota gratis Gemini'), 'FAQ jujur soal kuota gratis teks');
assert.ok(landing.includes('US$0,067') && landing.includes('2 Desember 2026'), 'angka biaya gambar bersumber dan bertanggal');
assert.ok(landing.includes('gambar karakter butuh billing aktif'), 'catatan harga menyebut billing');
assert.ok(!landing.includes('gratis atau berbayar'), 'kalimat lama yang samar sudah diganti');
assert.ok(landing.includes('id="garansi"') && landing.includes('Garansi 7 hari'), 'kotak garansi di bagian harga');
assert.ok(landing.includes('paling lambat 3 hari kerja'), 'garansi menyebut lama proses');
assert.ok(landing.includes('Kami bantu dulu') && landing.includes('satu kali per pembeli'), 'garansi bersyarat');
assert.ok(landing.includes('12. Kalau ternyata tidak cocok, bisa minta uang kembali?'), 'FAQ garansi');
assert.ok(!landing.includes('—'), 'landing tanpa em dash');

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

  // 2. Naskah contoh Scripta: maksimal 75 kata dan tiap scene muat di klip 8 detik.
  const scripta = await page.evaluate(() => {
    const proj = getActiveProject();
    const paragraphs = proj.script.split(/\n+/).map(p => p.trim()).filter(Boolean);
    return {
      words: countWords(proj.script),
      timings: paragraphs.map(p => dialogueTiming(p).status),
      sameDialogue: paragraphs.every((p, i) => proj.storyboard[i].dialogue === p.replace(/"/g, '')),
      durations: proj.storyboard.map(s => s.duration)
    };
  });
  assert.ok(scripta.words <= 75, `naskah Scripta ${scripta.words} kata, maksimal 75`);
  assert.deepEqual(scripta.timings, ['ok', 'ok', 'ok', 'ok'], 'dialog tiap scene 4 sampai 8 detik');
  assert.ok(scripta.sameDialogue, 'dialog storyboard sama dengan paragraf naskah');

  // 3. Durasi: setiap scene 8 detik penuh, juga untuk storyboard lama yang tersimpan.
  assert.deepEqual(scripta.durations, ['00:00 - 00:08', '00:08 - 00:16', '00:16 - 00:24', '00:24 - 00:32'], 'Scripta 4 x 8 detik');
  const durations = await page.evaluate(async () => {
    const proj = getActiveProject();
    proj.storyboard[3].duration = '00:24 - 00:30';
    goToStep(6);
    const normalized = proj.storyboard.map(s => s.duration);
    const shown = document.querySelector('#storyboard-film-sheet')?.textContent || '';
    const desc = DURATION_OPTIONS.map(opt => opt.desc);
    return { normalized, shownOld: shown.includes('00:24 - 00:30'), desc, two: [0, 1].map(i => sceneTimeRange(i, 2)) };
  });
  assert.equal(durations.normalized[3], '00:24 - 00:32', 'durasi lama 00:24 - 00:30 disamakan jadi 8 detik');
  assert.ok(!durations.shownOld, 'lembar storyboard tidak lagi menampilkan scene 6 detik');
  assert.deepEqual(durations.two, ['00:00 - 00:08', '00:08 - 00:16'], '2 scene x 8 detik');
  assert.deepEqual(durations.desc.map(desc => desc.match(/^±(\d+) detik \(\d adegan × 8 detik\)/)?.[1]), ['16', '32', '48', '64'], 'kartu durasi menjelaskan total klip');

  // 4. Prompt Inggris bersih untuk contoh Scripta dan semua preset.
  const outputsFor = presetId => page.evaluate(async presetId => {
    if (presetId) {
      goToStep(2);
      applyCharacterPreset(presetId);
      goToStep(6);
      await generateStoryboardFromScript(true);
    }
    goToStep(7);
    const proj = getActiveProject();
    return [
      proj.character.sheet,
      ...buildManualPosePrompts(),
      ...proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      ...proj.storyboard.map(s => buildFlowPrompt(proj, s)),
      ...proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i))
    ];
  }, presetId);
  const presetIds = await page.evaluate(() => CHARACTER_PRESETS.map(p => p.id));
  for (const id of [null, ...presetIds]) {
    const texts = await outputsFor(id);
    texts.forEach((text, i) => {
      const hit = withoutQuotes(text).match(INDONESIAN);
      assert.equal(hit, null, `${id || 'scripta'}: prompt ${i + 1} masih memuat kata Indonesia "${hit?.[0]}"`);
    });
  }

  // 5. Kolom ketikan sendiri: tanpa API ada catatan jujur, dengan API diterjemahkan.
  const noKey = await page.evaluate(() => {
    goToStep(2);
    const outfit = document.getElementById('char-outfit');
    outfit.value = 'Kemeja flanel kotak-kotak warna merah';
    outfit.dispatchEvent(new Event('input', { bubbles: true }));
    const note = document.getElementById('character-language-note');
    return { hidden: note.classList.contains('hidden'), text: note.textContent, sheet: getActiveProject().character.sheet };
  });
  assert.ok(!noKey.hidden && noKey.text.includes('masih berbahasa Indonesia') && noKey.text.includes('pakaian'), 'catatan kolom Indonesia tampil tanpa API');
  assert.ok(noKey.sheet.includes('Kemeja flanel'), 'tanpa API teks dipakai apa adanya');

  await page.evaluate(() => {
    apiSettings.gemini = 'kunci-uji';
    window.__originalRequestText = window.requestText;
    window.__translateCalls = 0;
    window.requestText = async (system, user) => {
      window.__translateCalls++;
      const source = JSON.parse(user.slice(user.indexOf('{')));
      return JSON.stringify(Object.fromEntries(Object.keys(source).map(key => [key, key === 'outfit' ? 'a red plaid flannel shirt' : `english ${key}`])));
    };
    const outfit = document.getElementById('char-outfit');
    outfit.value = 'Kemeja flanel kotak-kotak warna merah.';
    outfit.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForFunction(() => getActiveProject().character.sheet.includes('a red plaid flannel shirt'), null, { timeout: 5000 });
  const translated = await page.evaluate(() => {
    const note = document.getElementById('character-language-note');
    const proj = getActiveProject();
    return { sheet: proj.character.sheet, built: buildEnglishCharacterSheetFromInputs(), noteHidden: note.classList.contains('hidden'), calls: window.__translateCalls };
  });
  assert.ok(!translated.sheet.includes('Kemeja flanel'), 'sheet memakai terjemahan Inggris');
  assert.equal(translated.sheet, translated.built, 'pembangun sheet memakai terjemahan tersimpan');
  assert.ok(translated.noteHidden, 'catatan hilang setelah diterjemahkan');
  assert.equal(translated.calls, 1, 'satu kali panggilan untuk satu jeda mengetik');
  await page.evaluate(() => {
    window.requestText = window.__originalRequestText;
    apiSettings.gemini = '';
  });

  // 6. Proyek lama: sheet otomatis berbahasa campuran dibangun ulang ke Inggris.
  await page.evaluate(() => {
    goToStep(2);
    applyCharacterPreset('ibu-muda');
    goToStep(6);
    const proj = getActiveProject();
    const mixed = buildCharacterSheet(proj.character, false);
    proj.storyboard.forEach(s => { s.visualPrompt = s.visualPrompt.split(proj.character.sheet).join(mixed); });
    proj.character.sheet = mixed;
    proj.storyboardSheet = mixed;
    saveToStorage();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length >= 1);
  const migrated = await page.evaluate(() => {
    goToStep(6);
    const proj = getActiveProject();
    return { sheet: proj.character.sheet, prompts: proj.storyboard.map(s => s.visualPrompt) };
  });
  assert.ok(migrated.sheet.includes('a cream slip-on hijab') && !INDONESIAN.test(migrated.sheet), 'sheet proyek lama jadi bahasa Inggris');
  migrated.prompts.forEach((p, i) => assert.ok(p.startsWith(migrated.sheet) && !INDONESIAN.test(withoutQuotes(p)), `proyek lama scene ${i + 1} ikut bahasa Inggris`));

  // 7. Tautan Panduan API Key di toast gagal dan di Uji koneksi.
  const toast = await page.evaluate(() => {
    showToast('Pengaturan API tersimpan di perangkat ini.');
    const plain = document.querySelector('#toast-container > div:last-child [data-guide-link]');
    showToast(API_MESSAGES.key);
    return { plainHasLink: Boolean(plain) };
  });
  assert.ok(!toast.plainHasLink, 'toast biasa tanpa tombol panduan');
  const toastButton = page.locator('#toast-container [data-guide-link]').last();
  assert.ok(await toastButton.isVisible(), 'toast API Key punya tombol panduan');
  await toastButton.click();
  assert.ok(await page.locator('#api-guide-modal').isVisible(), 'tombol toast membuka Panduan API Key');
  await page.evaluate(() => closeApiGuide());

  await page.evaluate(async () => {
    openApiSettings();
    document.getElementById('gemini-api-key').value = '';
    await testApiConnection('gemini');
  });
  const statusLink = page.locator('#gemini-test-status [data-guide-link]');
  assert.ok(await statusLink.isVisible(), 'Uji koneksi gagal menampilkan tautan panduan');
  await statusLink.click();
  assert.ok(await page.locator('#api-guide-modal').isVisible(), 'tautan Uji koneksi membuka Panduan API Key');
  const box = await statusLink.boundingBox();
  assert.ok(box.height >= 44, 'tautan panduan minimal 44px');

  assert.deepEqual(errors, [], 'tidak ada error JavaScript');
  console.log('Uji P5 lolos: billing Gemini dan garansi di landing, Scripta <= 75 kata, 8 detik per scene, prompt Inggris bersih, tautan Panduan API Key.');
} finally {
  await browser.close();
}
