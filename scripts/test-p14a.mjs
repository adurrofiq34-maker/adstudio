// Uji P14a (Buat di Gemini dan cara Aksara menyambut pengguna, 1.33.0, 12 Des 2026):
// - 14a-1: Buat di Gemini di kartu Product, Character, Location Sheet: prompt sama persis dengan
//   tombol Salin, foto acuan terunduh bila ada, tab Gemini dibuka, panel 3 langkah + baris kuota.
// - 14a-2: karakter contoh dan preset format yang sudah live tetap bekerja.
// - 14a-4: badge Baru dan nomor versi.
// - 14a-5: Paket 24 pose bernomor 01 sampai 24, ikut ZIP.
// - 14a-6: dialog adegan diedit di kartu adegan, tersinkron dua arah dengan Langkah 4; Revisi di Gemini.
// - 14a-7: lembaran storyboard PNG dengan panel sejumlah adegan apa adanya.
// - 14a-8: Isi dari foto produk di kartu Product Sheet, tidak menimpa tanpa konfirmasi.
// - 14a-9: kartu kemajuan Storyboard tidak lagi jadi panel kosong besar, teks basi, status Sheet.
// Tanpa API Key, tanpa permintaan keluar. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const pngBuffer = page => page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = c.height = 16;
  const g = c.getContext('2d'); g.fillStyle = '#c84'; g.fillRect(0, 0, 16, 16);
  return c.toDataURL('image/png').split(',')[1];
}).then(b64 => Buffer.from(b64, 'base64'));

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const outside = [];
    const downloads = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('download', dl => downloads.push(dl));
    await page.route(/generativelanguage|deepseek|gemini\.google/, route => { outside.push(route.request().url()); route.abort(); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    // window.open dan clipboard direkam, bukan dijalankan.
    await page.evaluate(() => {
      dismissSampleNotice?.();
      window.__opened = [];
      window.__copied = [];
      window.open = url => { window.__opened.push(url); return { opener: 1 }; };
      const realCopy = copyTextValue;
      copyTextValue = (text, btn) => { window.__copied.push(text); realCopy(text, btn); };
    });
    const lastCopied = () => page.evaluate(() => window.__copied[window.__copied.length - 1]);
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const waitDownload = async action => {
      const before = downloads.length;
      await action();
      await page.waitForFunction(n => true, before);
      for (let i = 0; i < 20 && downloads.length === before; i++) await page.waitForTimeout(100);
      return downloads.slice(before);
    };
    const px = await pngBuffer(page);

    // ===== 14a-4: versi dan badge Baru =====
    assert.equal(await page.locator('#app-version-label').textContent(), 'Versi 1.35.0', `${tag}: versi 1.35.0`);
    await page.evaluate(() => goToStep(1));
    const badge = page.locator('#product-visual-wrap [data-new-badge="buat-di-gemini"]');
    assert.equal((await badge.textContent()).trim(), 'Baru', `${tag}: badge Baru di Product Sheet`);
    assert.equal(await badge.getAttribute('title'), 'Baru di versi 1.33.0', `${tag}: badge menyebut versinya`);

    // ===== 14a-1: Product Sheet tanpa foto =====
    await page.locator('[data-sheet-copy="product"]').click();
    const productCopy = await lastCopied();
    let dls = await waitDownload(() => page.locator('[data-gemini-handoff="product"]').click());
    assert.equal(await lastCopied(), productCopy, `${tag}: Buat di Gemini menyalin prompt Product Sheet yang sama persis`);
    assert.equal(dls.length, 0, `${tag}: tanpa foto produk tidak ada unduhan`);
    assert.deepEqual(await page.evaluate(() => window.__opened), ['https://gemini.google.com/app'], `${tag}: tab Gemini dibuka`);
    const productSteps = page.locator('[data-gemini-steps="product"]');
    assert.equal(await productSteps.isVisible(), true, `${tag}: panel langkah tampil`);
    const stepsText = await productSteps.innerText();
    for (const line of ['1. Tempel prompt di Gemini (Ctrl+V).', '2. Lampirkan foto yang baru terunduh.', '3. Periksa rasionya mendatar 3:2.', '4. Unduh Sheet-nya lewat tombol unduh di gambar (ukuran penuh bila ada), bukan tangkapan layar, lalu unggah di sini.', 'Gemini gratis bisa dipakai; kuotanya terbatas dan menyegarkan berkala. Langganan Plus/Pro hanya menaikkan kuota.']) {
      assert.ok(stepsText.includes(line), `${tag}: panel memuat "${line}"`);
    }
    assert.equal(await page.locator('[data-gemini-steps="product"] [data-gemini-nophoto]').count(), 1, `${tag}: panel mengingatkan foto belum ada`);
    assert.equal(await page.locator('[data-gemini-handoff="product"]').evaluate(el => el.getBoundingClientRect().height >= 44), true, `${tag}: tombol minimal 44px`);

    // ===== 14a-8: Isi dari foto produk muncul di kartu Product Sheet setelah foto =====
    assert.equal(await page.locator('#describe-product-wrap').isVisible(), false, `${tag}: Isi dari foto tersembunyi tanpa foto`);
    await page.locator('#product-photo-0').setInputFiles({ name: 'depan.png', mimeType: 'image/png', buffer: px });
    await page.waitForFunction(() => getActiveProject().productImages?.some(img => img.dataUrl));
    assert.equal(await page.locator('#product-visual-wrap #btn-describe-product').isVisible(), true, `${tag}: Isi dari foto produk terlihat di kartu Product Sheet`);
    assert.equal(await page.locator('#btn-describe-product').count(), 1, `${tag}: hanya satu tombol Isi dari foto produk`);
    await page.evaluate(() => { const p = getActiveProject(); p.product.sheet = 'Tulisan saya sendiri'; document.getElementById('prod-sheet').value = p.product.sheet; apiSettings.gemini = 'AIza-uji-tampilan'; });
    const outsideBefore = outside.length;
    await page.locator('#btn-describe-product').click();
    assert.equal(await page.locator('#describe-product-confirm').isVisible(), true, `${tag}: konfirmasi sebelum mengganti isian`);
    assert.equal(await page.evaluate(() => getActiveProject().product.sheet), 'Tulisan saya sendiri', `${tag}: isian belum ditimpa`);
    assert.equal(outside.length, outsideBefore, `${tag}: belum ada permintaan ke Gemini sebelum konfirmasi`);
    await page.getByRole('button', { name: 'Batal' }).filter({ visible: true }).first().click();
    assert.equal(await page.locator('#describe-product-confirm').isVisible(), false, `${tag}: Batal menutup konfirmasi`);
    assert.equal(await page.evaluate(() => getActiveProject().product.sheet), 'Tulisan saya sendiri', `${tag}: Batal tidak mengubah isian`);
    await page.evaluate(() => { apiSettings.gemini = ''; });

    // ===== 14a-1: Product Sheet dengan foto: foto terunduh =====
    dls = await waitDownload(() => page.locator('[data-gemini-handoff="product"]').click());
    assert.deepEqual(dls.map(d => d.suggestedFilename()), ['foto-produk.png'], `${tag}: foto produk terunduh dengan nama jelas (P14c: format asli, tidak diubah jadi JPG)`);
    assert.equal(await page.locator('[data-gemini-steps="product"] [data-gemini-nophoto]').count(), 0, `${tag}: tanpa peringatan foto saat foto ada`);
    assert.ok((await productSteps.innerText()).includes('foto-produk.png terunduh'), `${tag}: panel menyebut file yang terunduh`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 1 tanpa scroll horizontal`);

    // ===== 14a-1: Character Sheet =====
    await page.evaluate(() => goToStep(2));
    await page.locator('[data-sheet-copy="character"]').click();
    const charCopy = await lastCopied();
    await page.locator('#identity-photo-0').setInputFiles({ name: 'depan.png', mimeType: 'image/png', buffer: px });
    await page.waitForFunction(() => getActiveProject().character.setImages?.some(img => img.id === 'set-front' && img.dataUrl));
    dls = await waitDownload(() => page.locator('[data-gemini-handoff="character"]').click());
    assert.equal(await lastCopied(), charCopy, `${tag}: Buat di Gemini menyalin prompt Character Sheet yang sama persis`);
    assert.deepEqual(dls.map(d => d.suggestedFilename()), ['foto-depan-karakter.png'], `${tag}: foto depan terunduh`);
    assert.ok((await page.locator('[data-gemini-steps="character"]').innerText()).includes('Ctrl+V'), `${tag}: panel karakter tampil`);

    // ===== 14a-1: Location Sheet tanpa foto =====
    await page.locator('[data-sheet-copy="location"]').click();
    const locCopy = await lastCopied();
    dls = await waitDownload(() => page.locator('[data-gemini-handoff="location"]').click());
    assert.equal(await lastCopied(), locCopy, `${tag}: prompt Location Sheet sama persis`);
    assert.equal(dls.length, 0, `${tag}: tanpa foto lokasi tidak ada unduhan`);
    assert.equal(await page.locator('[data-gemini-steps="location"] [data-gemini-nophoto]').count(), 1, `${tag}: lokasi mengingatkan foto belum ada`);

    // ===== 14a-9: status Sheet sejalan dengan jalur satu foto =====
    assert.equal((await page.locator('#location-photos-count').textContent()).trim(), '0 dari 4 foto', `${tag}: tanpa Sheet hitungan biasa`);
    await page.locator('#sheet-upload-location').setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: px });
    await page.waitForFunction(() => getActiveProject().sheetUploads?.some(s => s.id === 'LOC_01'));
    assert.equal((await page.locator('#location-photos-count').textContent()).trim(), 'Opsional, Sheet sudah ada', `${tag}: hitungan lokasi tidak lagi 0 dari 4 saat Sheet ada`);
    assert.equal((await page.locator('#location-photos-grid [data-photo-main] .slot-empty').textContent()).trim(), 'Tidak wajib, Sheet sudah ada', `${tag}: slot utama lokasi tidak lagi Belum ada`);
    await page.locator('#sheet-upload-character').setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: px });
    await page.waitForFunction(() => getActiveProject().sheetUploads?.some(s => s.id === 'CHAR_01'));
    assert.equal((await page.locator('#identity-extra-count').textContent()).trim(), 'Opsional, Sheet sudah ada', `${tag}: hitungan karakter tidak lagi 0 dari 8 saat Sheet ada`);
    assert.equal(await page.locator('[data-sheet-upload-wins]').count() === 0 || !(await page.locator('[data-sheet-upload-wins]').first().textContent()).includes('di langkah 3'), true, `${tag}: catatan tidak lagi menyebut "di langkah 3"`);

    // ===== 14a-5: Paket 24 pose =====
    await page.evaluate(() => { document.getElementById('pose-pack').open = true; });
    assert.equal(await page.locator('#pose-pack-list li').count(), 24, `${tag}: daftar 24 pose tampil`);
    assert.equal((await page.locator('#pose-pack-list li').first().textContent()).trim(), '01. Close up', `${tag}: pose pertama bernomor 01`);
    assert.equal((await page.locator('#pose-pack-list li').last().textContent()).trim(), '24. Senyum lebar', `${tag}: pose terakhir bernomor 24`);
    await page.locator('[data-pose-pack-copy]').click();
    const pose = await lastCopied();
    const numbers = [...pose.matchAll(/^(\d+)\. /gm)].map(m => m[1]);
    assert.deepEqual(numbers, Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, '0')), `${tag}: penomoran 01 sampai 24`);
    assert.ok(!/\b0\d\d\. /.test(pose), `${tag}: tidak ada nomor 010 sampai 024`);
    assert.ok(pose.includes('11. Holding product:') && pose.includes('Use the attached front photo'), `${tag}: pose memegang produk dan kunci wajah`);
    assert.ok(pose.includes(await page.evaluate(() => characterTextEn(getActiveProject().character, getActiveProject().character.bg))), `${tag}: latar mengikuti kolom Latar`);
    dls = await waitDownload(() => page.locator('[data-gemini-handoff="pose24"]').click());
    assert.equal(await lastCopied(), pose, `${tag}: Buat di Gemini paket pose menyalin prompt yang sama`);
    assert.deepEqual(dls.map(d => d.suggestedFilename()), ['foto-depan-karakter.png'], `${tag}: paket pose mengunduh foto depan`);
    assert.ok((await page.locator('[data-gemini-steps="pose24"]').innerText()).includes('Simpan pose terbaik'), `${tag}: langkah 3 paket pose`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 2 tanpa scroll horizontal`);

    // ===== 14a-2: karakter contoh dan preset format tetap bekerja =====
    await page.evaluate(() => { const p = getActiveProject(); p.character.lock = null; p.characterLock = null; });
    assert.equal(await page.locator('#character-presets').evaluate(el => el.tagName), 'SELECT', `${tag}: menu contoh karakter masih ada`);
    assert.ok(await page.locator('#character-presets option').count() >= 9, `${tag}: contoh karakter masih lengkap`);
    await page.evaluate(() => goToStep(3));
    await page.evaluate(() => selectRecipe('iklan-lanskap'));
    assert.equal(await page.evaluate(() => getActiveProject().aspectRatio), '16:9', `${tag}: preset format mengganti rasio`);
    await page.evaluate(() => selectRecipe('ugc-vertikal'));
    assert.equal(await page.evaluate(() => getActiveProject().aspectRatio), '9:16', `${tag}: preset format kembali`);
    // 14a-9: teks basi Langkah 3 dan deskripsi UGC natural.
    const source = await page.locator('#step-3 [data-content-style-source]').first().textContent();
    assert.ok(!source.includes('Ganti di Langkah 3'), `${tag}: Langkah 3 tidak menyuruh ganti di Langkah 3`);
    assert.ok(!(await page.evaluate(() => CONTENT_STYLES.find(s => s.id === 'ugc').desc)).includes('Goyangan'), `${tag}: deskripsi UGC natural beda dari Raw Amateur`);
    // 1.34.0: Raw Amateur (1.30.0) sudah lewat 3 rilis minor, jadi badge Baru-nya hilang sendiri.
    assert.equal(await page.locator('[data-style-pick="raw"] [data-new-badge="raw-amateur"]').count(), 0, `${tag}: badge Raw Amateur hilang setelah 3 rilis minor`);

    // ===== 14a-9: Raw Amateur, pilihan dialog terlihat di Langkah 4 =====
    await page.evaluate(() => setContentStyle('raw'));
    await page.evaluate(() => goToStep(5));
    assert.equal(await page.locator('#raw-script-guide').isVisible(), true, `${tag}: panduan Raw Amateur terlihat`);
    assert.equal(await page.locator('input[name="raw-dialog"][value="ambient"]').isVisible(), true, `${tag}: pilihan tanpa dialog terlihat`);
    assert.equal(await page.locator('input[name="raw-dialog"][value="pendek"]').isVisible(), true, `${tag}: pilihan dialog pendek terlihat`);
    await page.evaluate(() => setContentStyle('ugc'));
    assert.equal(await page.locator('#raw-script-guide').isVisible(), false, `${tag}: panduan Raw tersembunyi di gaya lain`);

    // ===== 14a-9: kartu kemajuan Storyboard =====
    await page.evaluate(() => goToStep(6));
    const progress = await page.evaluate(() => {
      const card = document.querySelector('.sb-progress').getBoundingClientRect();
      const tabs = document.getElementById('storyboard-scene-tabs').getBoundingClientRect();
      return { h: card.height, tabsH: tabs.height, tabs: document.querySelectorAll('#storyboard-scene-tabs button').length };
    });
    assert.ok(progress.h < 200, `${tag}: kartu kemajuan tidak lagi panel kosong besar (${progress.h}px)`);
    assert.equal(progress.tabs, 4, `${tag}: pemilih adegan 01 sampai 04 ada`);
    assert.ok(progress.tabsH >= 44, `${tag}: pemilih adegan terlihat`);
    assert.equal(await page.locator('#sb-progress-text').isVisible(), true, `${tag}: teks 0 dari 4 terlihat`);

    // ===== 14a-6: edit dialog di kartu adegan, sinkron dua arah =====
    const edit = page.locator('#scene-dialog-0');
    assert.equal(await edit.isVisible(), true, `${tag}: kolom dialog adegan 01 bisa diedit`);
    await edit.fill('Kalimat baru adegan satu dari kartu storyboard.');
    const script = await page.evaluate(() => getActiveProject().script);
    assert.equal(script.split(/\n+/)[0].trim(), 'Kalimat baru adegan satu dari kartu storyboard.', `${tag}: paragraf 1 naskah ikut berubah`);
    assert.equal(script.split(/\n+/).filter(Boolean).length, 4, `${tag}: paragraf lain tetap`);
    await page.evaluate(() => goToStep(5));
    assert.ok((await page.locator('#script-editor').inputValue()).startsWith('Kalimat baru adegan satu'), `${tag}: editor Langkah 4 menampilkan perubahan`);
    const paras = (await page.locator('#script-editor').inputValue()).split(/\n+/).filter(Boolean);
    paras[1] = 'Kalimat kedua diubah dari Langkah 4.';
    await page.locator('#script-editor').fill(paras.join('\n\n'));
    await page.evaluate(() => goToStep(6));
    assert.equal(await page.locator('#scene-dialog-1').inputValue(), 'Kalimat kedua diubah dari Langkah 4.', `${tag}: edit di Langkah 4 tersinkron ke kartu adegan`);
    // Naskah panjang tidak dipotong; peringatan jujur.
    const longText = Array.from({ length: 40 }, (_, i) => `kata${i + 1}`).join(' ');
    await page.evaluate(() => showMobileScene(2));
    await page.locator('#scene-dialog-2').fill(longText);
    assert.equal(await page.locator('#scene-dialog-2').inputValue(), longText, `${tag}: dialog panjang tidak dipotong`);
    assert.equal(await page.locator('[data-dialog-warn="2"]').isVisible(), true, `${tag}: peringatan dialog panjang tampil`);
    assert.ok((await page.evaluate(() => getActiveProject().script)).includes('kata40'), `${tag}: naskah memuat dialog utuh`);
    assert.ok((await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[2]))).includes('kata40'), `${tag}: prompt adegan memuat dialog utuh`);

    // ===== 14a-6: Revisi di Gemini =====
    await page.evaluate(() => showMobileScene(0));
    assert.equal(await page.locator('[data-scene-revise="0"]').count(), 0, `${tag}: tanpa gambar adegan tidak ada Revisi`);
    await page.evaluate(async b64 => {
      const p = getActiveProject();
      p.sceneImages = [...(p.sceneImages || []).filter(i => i.id !== 'scene-1'), { id: 'scene-1', dataUrl: `data:image/png;base64,${b64}` }];
      renderStoryboard();
    }, px.toString('base64'));
    assert.equal(await page.locator('[data-scene-revise="0"]').isVisible(), true, `${tag}: Revisi di Gemini muncul di adegan bergambar`);
    await page.locator('[data-revise-btn="0"]').click();
    assert.ok((await page.locator('[data-revise-status="0"]').textContent()).includes('Tulis dulu'), `${tag}: revisi tanpa instruksi diminta mengisi`);
    await page.locator('#scene-revise-0').fill('senyumnya lebih natural');
    dls = await waitDownload(() => page.locator('[data-revise-btn="0"]').click());
    const revise = await lastCopied();
    assert.ok(revise.includes('Change only this: senyumnya lebih natural') && revise.includes('scene 01') && revise.includes('Keep everything else exactly the same'), `${tag}: prompt revisi memuat instruksi dan kunci`);
    assert.deepEqual(dls.map(d => d.suggestedFilename()), ['frame-adegan-01.png'], `${tag}: gambar adegan terunduh`);
    assert.ok((await page.locator('[data-gemini-steps="revise-0"]').innerText()).includes('Ganti foto'), `${tag}: langkah 3 revisi menunjuk Ganti foto`);

    // ===== 14a-7: lembaran storyboard PNG =====
    dls = await waitDownload(() => page.locator('#btn-storyboard-sheet').click());
    assert.equal(dls.length, 1, `${tag}: lembaran storyboard terunduh`);
    assert.ok(dls[0].suggestedFilename().endsWith('-lembaran-storyboard.png'), `${tag}: nama file lembaran`);
    const png = readFileSync(await dls[0].path());
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${tag}: berkas PNG`);
    assert.equal(png.readUInt32BE(16), 1600, `${tag}: lebar lembaran 1600px`);
    const counts = await page.evaluate(async () => {
      const p = getActiveProject();
      const keep = p.storyboard;
      const four = (await buildStoryboardSheetCanvas(p)).panels;
      p.storyboard = keep.slice(0, 3);
      const three = (await buildStoryboardSheetCanvas(p)).panels;
      const panels = storyboardSheetPanels(p);
      p.storyboard = keep;
      return { four, three, firstImage: Boolean(panels[0].image), secondImage: Boolean(panels[1].image), long: panels[2].dialog };
    });
    assert.equal(counts.four, 4, `${tag}: 4 adegan jadi 4 panel`);
    assert.equal(counts.three, 3, `${tag}: 3 adegan apa adanya jadi 3 panel, tidak dipadatkan`);
    assert.equal(counts.firstImage && !counts.secondImage, true, `${tag}: panel memakai gambar adegan bila ada`);
    assert.ok(counts.long.includes('kata40'), `${tag}: dialog di lembaran utuh`);
    assert.equal(await noHorizontalScroll(), true, `${tag}: Langkah 5 tanpa scroll horizontal`);

    // ===== ZIP bahan memuat prompt Paket 24 pose =====
    await page.evaluate(() => goToStep(7));
    dls = await waitDownload(() => page.evaluate(() => downloadFlowImagesZip()));
    const zip = readFileSync(await dls[0].path());
    assert.ok(zip.includes(Buffer.from('prompt-paket-24-pose.txt')), `${tag}: ZIP memuat prompt-paket-24-pose.txt`);
    assert.ok(zip.includes(Buffer.from('24. Wide smile:')), `${tag}: isi prompt pose utuh di ZIP`);
    assert.ok((await page.locator('[data-zip-contents]').innerText()).includes('prompt-paket-24-pose.txt'), `${tag}: daftar isi ZIP menyebut prompt pose`);

    // ===== Proyek lama tetap terbuka setelah muat ulang =====
    await page.evaluate(() => saveToStorage());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length >= 1);
    await page.evaluate(() => { dismissSampleNotice?.(); goToStep(6); });
    assert.equal(await page.locator('#scene-dialog-0').inputValue(), 'Kalimat baru adegan satu dari kartu storyboard.', `${tag}: dialog tersimpan setelah muat ulang`);
    for (const n of [1, 2, 3, 5, 6, 7]) await page.evaluate(step => goToStep(step), n);

    assert.deepEqual(outside, [], `${tag}: tanpa permintaan keluar`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('Uji P14a lolos: Buat di Gemini (produk, karakter, lokasi, paket pose, revisi) menyalin prompt yang sama, mengunduh foto bila ada, membuka Gemini, panel 3 langkah + kuota; Isi dari foto produk di kartu Product Sheet dan bertanya dulu; Paket 24 pose 01-24 di ZIP; dialog adegan sinkron dua arah tanpa dipotong; lembaran storyboard PNG sejumlah adegan; kartu kemajuan Storyboard; teks basi; status Sheet; badge Baru; 375px dan 1440px.');
} finally {
  await browser.close();
}
