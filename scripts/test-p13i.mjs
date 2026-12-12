// Uji P13i (perbaikan akhir sebelum jual, 9 Des 2026):
// 13i-1 Product Sheet Indonesia di proyek lama ikut diterjemahkan saat API Key ada; peringatan
//       hanya tampil bila teks Indonesia benar ada di prompt; setelah berhasil tampil
//       "Product Sheet masuk prompt sebagai" di Langkah 1, adegan, dan Render; gagal bisa dicoba lagi.
// 13i-4a tanpa preset membersihkan Latar dan Location Sheet,
// 13i-4b Harga opsional untuk produk Cukup disebut, tanpa baris harga kosong di prompt dan caption,
// 13i-4c penjaga angka dan klaim di naskah,
// 13i-4d label Unduh semua mengikuti jumlah foto pose yang ada.
// Tanpa API Key asli: terjemahan disimulasikan di halaman. Profil browser kosong.
// Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const SHEET_ID = 'Botol kaca BIRU TUA, tutup HITAM, label MERAH bertuliskan UJI2.';
const SHEET_ID_RAW = 'Botol kaca BIRU TUA, tutup HITAM, label MERAH bertuliskan UJI2';
const SHEET_EN = 'a dark blue glass bottle with a black cap and a red label that says UJI2';
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const wide = viewport.width > 768;
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    assert.equal(await page.evaluate(() => Boolean(apiSettings.gemini || apiSettings.deepseek)), false, 'uji berjalan tanpa API Key');
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const showScene = async i => { if (!wide) await page.locator('#storyboard-scene-tabs .scene-tab').nth(i).click(); };

    // ===== 13i-1: proyek lama dengan Product Sheet Indonesia yang belum pernah diterjemahkan =====
    await page.evaluate(sheet => {
      const p = getActiveProject();
      p.product.kind = 'fisik';
      p.product.sheet = sheet;
      p.product.sheetEn = '';
      p.product.sheetEnFor = '';
      syncStoryboardProduct(p);
      saveToStorage();
      loadActiveProjectIntoUI();
    }, SHEET_ID);
    await page.evaluate(() => goToStep(6));
    const holdIndex = await page.evaluate(raw => getActiveProject().storyboard.findIndex((_, i) => realisticScenePrompt(getActiveProject(), i).includes(raw)), SHEET_ID_RAW);
    assert.ok(holdIndex >= 0, `${tag}: Product Sheet Indonesia ada di prompt adegan`);
    await showScene(holdIndex);
    const sceneWarn = page.locator(`[data-product-sheet-warn="${holdIndex}"]`);
    assert.ok(await sceneWarn.isVisible(), `${tag}: tanpa API Key peringatan tampil`);
    assert.ok((await sceneWarn.textContent()).includes('pasang API Key'), `${tag}: tanpa key menyarankan pasang API Key`);

    // API Key terpasang, terjemahan pertama gagal: tidak lagi menyuruh pasang API Key.
    await page.evaluate(() => {
      window.__tr = { calls: 0, fail: true };
      apiSettings.gemini = 'uji';
      requestText = async system => {
        __tr.calls += 1;
        await new Promise(r => setTimeout(r, 30));
        if (__tr.fail) throw { status: 500 };
        if (system.includes('deskripsi fisik produk')) return 'a dark blue glass bottle with a black cap and a red label that says UJI2';
        throw { status: 500 };
      };
    });
    await page.evaluate(() => goToStep(6));
    await page.waitForFunction(() => productSheetTranslateStatus(getActiveProject()) === 'failed');
    await showScene(holdIndex);
    assert.equal(await page.evaluate(() => __tr.calls), 1, `${tag}: terjemahan otomatis dicoba sekali saat Storyboard dibuka`);
    assert.ok(await sceneWarn.isVisible(), `${tag}: gagal diterjemahkan tetap diberi tanda`);
    assert.equal((await sceneWarn.textContent()).includes('pasang API Key'), false, `${tag}: dengan API Key tidak menyuruh pasang API Key`);
    await page.evaluate(() => goToStep(6));
    assert.equal(await page.evaluate(() => __tr.calls), 1, `${tag}: gagal tidak diulang terus tanpa diminta`);

    // Terjemahkan lagi berhasil: peringatan hilang, label tampil di adegan, Langkah 1, dan Render.
    await page.evaluate(() => { __tr.fail = false; });
    await showScene(holdIndex);
    await sceneWarn.getByRole('button', { name: 'Terjemahkan lagi' }).click();
    await page.waitForFunction(en => getActiveProject().product.sheetEn === en, SHEET_EN);
    await showScene(holdIndex);
    assert.equal(await page.locator('#storyboard-film-sheet [data-product-sheet-warn]').count(), 0, `${tag}: peringatan hilang di semua adegan`);
    const sceneEn = page.locator(`[data-product-sheet-en="${holdIndex}"]`);
    assert.ok(await sceneEn.isVisible(), `${tag}: label terjemahan tampil di adegan`);
    assert.equal((await sceneEn.textContent()).trim(), `Product Sheet masuk prompt sebagai: ${SHEET_EN}`, `${tag}: label adegan berisi teks Inggris`);
    const prompt = await page.evaluate(i => realisticScenePrompt(getActiveProject(), i), holdIndex);
    assert.ok(prompt.includes(SHEET_EN) && !prompt.includes('bertuliskan'), `${tag}: prompt memakai teks Inggris saja`);
    await page.evaluate(() => goToStep(7));
    assert.equal(await page.locator('[data-product-sheet-warn="flow"]').count(), 0, `${tag}: Render tanpa peringatan`);
    assert.ok((await page.locator('[data-product-sheet-en="flow"]').textContent()).includes(SHEET_EN), `${tag}: Render menampilkan Masuk prompt sebagai`);
    await page.evaluate(() => goToStep(1));
    await page.evaluate(() => { document.getElementById('product-adv').open = true; });
    assert.equal(await page.locator('#prod-sheet-lang').textContent(), `Masuk prompt sebagai: ${SHEET_EN}`, `${tag}: label di kolom Product Sheet`);

    // Proyek dibuka ulang dengan sheet Indonesia baru: diterjemahkan otomatis tanpa mengetik.
    await page.evaluate(() => {
      const p = getActiveProject();
      p.product.sheet = 'Kotak kertas putih dengan tulisan UJI3';
      saveToStorage();
      loadActiveProjectIntoUI();
    });
    await page.waitForFunction(() => getActiveProject().product.sheetEnFor === 'Kotak kertas putih dengan tulisan UJI3');
    // Sheet bahasa Inggris dengan API Key: tidak ada catatan apa pun.
    await page.locator('#prod-sheet').fill('White plastic bottle with a green label');
    await page.evaluate(() => goToStep(6));
    assert.equal(await page.locator('#storyboard-film-sheet [data-product-sheet-warn], #storyboard-film-sheet [data-product-sheet-pending]').count(), 0, `${tag}: sheet Inggris tanpa peringatan`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 6 tanpa scroll horizontal`);
    await page.evaluate(() => { apiSettings.gemini = ''; });

    // ===== 13i-4a: tanpa preset membersihkan Latar dan Location Sheet =====
    await page.evaluate(() => goToStep(2));
    // 13ab-4: contoh karakter tidak lagi mengisi Latar, jadi Latar diisi sendiri dulu.
    const bgBefore = await page.locator('#char-bg').inputValue();
    const preset = await page.evaluate(() => {
      const item = CHARACTER_PRESETS.find(p => p.bg);
      applyCharacterPreset(item.id);
      const untouched = document.getElementById('char-bg').value;
      document.getElementById('char-bg').value = item.bg;
      updateCharacterSheetPreview();
      return { bg: item.bg, untouched, en: favoriteSettingOf(getActiveProject().character) };
    });
    assert.equal(preset.untouched, bgBefore, `${tag}: contoh karakter tidak mengganti Latar`);
    await page.evaluate(() => { document.getElementById('loc-adv').open = true; });
    await page.locator('#loc-props').fill('Rak buku kecil');
    assert.equal(await page.locator('#char-bg').inputValue(), preset.bg, `${tag}: Latar terisi`);
    assert.ok(await page.evaluate(en => locationTextOf(getActiveProject()).includes(en), preset.en), `${tag}: Location Sheet berisi lokasi preset`);
    await page.locator('#btn-no-preset').click();
    const reset = await page.evaluate(() => {
      const p = getActiveProject();
      return { bg: p.character.bg, props: p.location.props, lighting: p.location.lighting, mood: p.location.mood, sheet: locationTextOf(p), input: document.getElementById('char-bg').value };
    });
    assert.equal(reset.input, '', `${tag}: kolom Latar kosong`);
    assert.equal(reset.bg, '', `${tag}: Latar proyek kosong`);
    assert.deepEqual([reset.props, reset.lighting, reset.mood], ['', '', ''], `${tag}: properti, cahaya, suasana kosong`);
    assert.equal(reset.sheet.includes(preset.en), false, `${tag}: Location Sheet tanpa lokasi preset`);
    assert.equal(reset.sheet, await page.evaluate(() => DEFAULT_FAVORITE_SETTING), `${tag}: Location Sheet kembali ke latar netral`);

    // ===== 13i-4b: Harga opsional saat Cukup disebut =====
    await page.evaluate(() => goToStep(1));
    await page.locator('input[name="prod-kind"][value="disebut"]').check({ force: true });
    await page.locator('#prod-price').fill('');
    const hint = page.locator('#hint-1');
    assert.equal(await page.evaluate(() => productRequiredIds().length), 4, `${tag}: Cukup disebut punya 4 kolom wajib`);
    assert.ok((await hint.textContent()).includes('Siap'), `${tag}: langkah selesai tanpa Harga`);
    assert.equal(await page.locator('#prod-price').evaluate(el => el.required || !el.checkValidity()), false, `${tag}: Harga tidak wajib`);
    assert.equal(await page.locator('label[for="prod-price"]').textContent(), 'Harga (opsional)', `${tag}: label Harga opsional`);
    const noPrice = await page.evaluate(() => {
      const p = getActiveProject();
      return {
        caption: fallbackCaptionFor(p).text,
        query: captionPromptsFor(p).userQuery,
        script: scriptPromptsFor(p).userQuery,
        placeholder: sanitizeCaption({ caption: 'Coba sekarang.\nHarga: [harga]\nHarganya Rp xxx saja.\nCek link di bio.', hashtags: [] }, p).text
      };
    });
    assert.equal(/harga\s*:/i.test(noPrice.caption), false, `${tag}: caption tanpa baris harga`);
    assert.equal(/harga\s*:/i.test(noPrice.query), false, `${tag}: prompt caption tanpa baris Harga kosong`);
    assert.equal(/harga\s*:/i.test(noPrice.script), false, `${tag}: prompt naskah tanpa baris Harga kosong`);
    assert.equal(/\[harga\]|Rp xxx|harga\s*:/i.test(noPrice.placeholder), false, `${tag}: placeholder harga tidak bocor ke caption`);
    // 13y-4: Langkah 1 lebih panjang (nama proyek, panduan kunci gratis); gulir ke tengah supaya
    // pilihan tidak tertutup bilah bawah yang menempel saat diklik.
    await page.locator('input[name="prod-kind"][value="fisik"]').evaluate(el => el.scrollIntoView({ block: 'center' }));
    await page.locator('input[name="prod-kind"][value="fisik"]').check({ force: true });
    assert.ok((await hint.textContent()).includes('4 dari 5'), `${tag}: produk tampil, Harga tetap wajib`);
    assert.equal(await page.locator('#prod-price').evaluate(el => el.required), true, `${tag}: Harga required lagi`);
    await page.locator('#prod-price').fill('Rp 39.000 per bulan');

    // ===== 13i-4c: penjaga angka dan klaim =====
    await page.evaluate(() => goToStep(5));
    const check = page.locator('#script-number-check');
    await page.locator('#script-editor').fill('Ini serum harianku.\n\nPakai 2 kali sehari.\n\nHasilnya terasa dalam tujuh hari, dipakai 100% orang di kantorku.');
    assert.ok(await check.isVisible(), `${tag}: catatan cek angka tampil`);
    const claims = await check.locator('[data-number-claim]').evaluateAll(els => els.map(el => el.dataset.numberClaim));
    assert.deepEqual(claims, ['2 kali', 'tujuh hari', '100%'], `${tag}: angka di dialog ditandai`);
    assert.ok((await check.textContent()).includes('Pakai 2 kali sehari.'), `${tag}: kalimatnya ikut ditampilkan`);
    await page.locator('#script-editor').fill('Ini serum harianku.\n\nHarganya tiga puluh sembilan ribu per bulan.');
    assert.equal(await check.isVisible(), false, `${tag}: naskah tanpa angka bersatuan tanpa catatan`);
    assert.ok((await page.locator('#voice-sheet-empty').textContent()).includes('hanya mengatur cara baca'), `${tag}: Voice Sheet tidak menjanjikan penjagaan angka`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 5 tanpa scroll horizontal`);

    // ===== 13i-4d: label Unduh semua =====
    await page.evaluate(() => goToStep(2));
    const dl = page.locator('#btn-download-all-chars');
    await page.evaluate(() => { castCharacter(getActiveProject(), 'a').images = [{ id: 'closeup', dataUrl: '' }]; renderCharacterPoses(); });
    assert.equal((await dl.textContent()).trim(), 'Unduh semua (0 gambar)', `${tag}: 0 foto pose tertulis 0`);
    assert.equal(await dl.isDisabled(), true, `${tag}: tombol nonaktif saat 0 gambar`);
    assert.equal(await dl.getAttribute('title'), 'Belum ada gambar karakter yang dibuat.', `${tag}: alasan tombol nonaktif`);
    await page.evaluate(px => { castCharacter(getActiveProject(), 'a').images = [{ id: 'closeup', dataUrl: px }, { id: 'medium', dataUrl: px }]; renderCharacterPoses(); }, PIXEL);
    assert.equal((await dl.textContent()).trim(), 'Unduh semua (2 gambar)', `${tag}: 2 foto pose tertulis 2`);
    assert.equal(await dl.isDisabled(), false, `${tag}: tombol aktif saat ada gambar`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 2 tanpa scroll horizontal`);

    // ===== 13i-5d: Lihat contoh Scripta tidak menimpa proyek yang sudah berisi =====
    await page.evaluate(() => createNewProject());
    await page.locator('#prod-name').fill('Proyek Uji Contoh');
    await page.locator('#prod-benefit').fill('Manfaat asli pengguna');
    const own = await page.evaluate(() => ({ id: getActiveProject().id, count: projects.length }));
    await page.getByRole('button', { name: 'Lihat contoh Scripta' }).click();
    const afterSample = await page.evaluate(id => ({ count: projects.length, active: getActiveProject().id, name: getActiveProject().product.name, mine: projects.find(p => p.id === id).product }), own.id);
    assert.equal(afterSample.count, own.count + 1, `${tag}: contoh Scripta jadi proyek terpisah`);
    assert.notEqual(afterSample.active, own.id, `${tag}: yang dibuka proyek contoh`);
    assert.equal(afterSample.name, 'Scripta', `${tag}: proyek contoh berisi Scripta`);
    assert.deepEqual([afterSample.mine.name, afterSample.mine.benefit], ['Proyek Uji Contoh', 'Manfaat asli pengguna'], `${tag}: proyek pengguna tetap utuh`);
    assert.ok((await page.locator('#toast-container').textContent()).includes('Proyekmu tetap utuh'), `${tag}: toast menjelaskan proyek terpisah`);
    // Formulir kosong: diisi di tempat seperti sebelumnya, tanpa proyek tambahan.
    await page.evaluate(() => createNewProject());
    const emptyCount = await page.evaluate(() => projects.length);
    await page.getByRole('button', { name: 'Lihat contoh Scripta' }).click();
    assert.equal(await page.evaluate(() => projects.length), emptyCount, `${tag}: formulir kosong diisi tanpa proyek baru`);
    assert.equal(await page.locator('#prod-name').inputValue(), 'Scripta', `${tag}: formulir kosong terisi contoh`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('test-p13i: semua lulus (peringatan dan label Product Sheet, terjemahan proyek lama, tanpa preset membersihkan Latar, Harga opsional, penjaga angka, label Unduh semua, 375px dan desktop).');
} finally {
  await browser.close();
}
