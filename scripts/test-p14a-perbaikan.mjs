// Uji perbaikan hasil tinjauan Muse atas P14a (1.33.0, 12 Des 2026):
// - Temuan 1: teks Langkah 6 menyebut jumlah dan nama Sheet yang benar-benar ada, bukan selalu 3.
// - Temuan 2: Isi dari foto produk tanpa API Key tidak menimpa dan tidak meminta apa pun; dengan
//   kunci, konfirmasi tampil sebelum ada permintaan ke Gemini (urutan gerbang dibuktikan di sini).
// - Temuan 3: judul Langkah 4, label format, patokan kata, dan keterangan teks layar ikut Raw Amateur.
// - Temuan 4: proyek baru tidak mewarisi tokoh Scripta; status Langkah 2 belum Siap sebelum jenis
//   kelamin dipilih; tombol Buat di Gemini Lokasi bergaya sama dan jujur soal foto.
// - Temuan 5: QC terkunci sampai klip ditandai jadi.
// Tanpa API Key sungguhan, tanpa permintaan keluar. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const outside = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/generativelanguage|deepseek|gemini\.google/, route => { outside.push(route.request().url()); route.abort(); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => {
      dismissSampleNotice?.();
      window.__toasts = [];
      const real = showToast;
      showToast = (msg, ...rest) => { window.__toasts.push(msg); return real(msg, ...rest); };
      window.open = () => ({ opener: 1 });
    });
    const px = await page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = c.height = 16;
      const g = c.getContext('2d'); g.fillStyle = '#c84'; g.fillRect(0, 0, 16, 16);
      return c.toDataURL('image/png').split(',')[1];
    }).then(b64 => Buffer.from(b64, 'base64'));
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

    // ===== Temuan 5: QC terkunci sampai klip jadi (proyek contoh Scripta punya 4 adegan) =====
    await page.evaluate(() => goToStep(7));
    const qcBtn = (i, st) => page.locator(`[data-qc="${i}"] [data-qc-status-btn="${st}"]`);
    assert.equal(await qcBtn(0, 'pass').isDisabled(), true, `${tag}: QC adegan 1 terkunci sebelum klip jadi`);
    assert.match(await page.locator('[data-qc="0"] [data-qc-locked-note]').textContent(), /Centang Klip sudah jadi dulu/, `${tag}: keterangan QC terkunci`);
    await page.evaluate(() => setSceneQc(1, 'pass'));
    assert.equal(await page.evaluate(() => qcOf(getActiveProject())[1].status), '', `${tag}: QC lewat kode pun ditolak sebelum klip jadi`);
    await page.evaluate(() => toggleFlowSceneDone(0, true));
    assert.equal(await qcBtn(0, 'pass').isDisabled(), false, `${tag}: QC terbuka setelah klip jadi`);
    await qcBtn(0, 'pass').click();
    assert.equal(await page.evaluate(() => qcOf(getActiveProject())[0].status), 'pass', `${tag}: QC tersimpan setelah klip jadi`);
    assert.equal(await qcBtn(1, 'pass').isDisabled(), true, `${tag}: adegan lain tetap terkunci`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 6 tanpa scroll horizontal`);

    // ===== Temuan 3: Raw Amateur di Langkah 4 dan 5 =====
    await page.evaluate(() => { setContentStyle(RAW_STYLE_ID); goToStep(5); });
    assert.equal(await page.locator('#script-step-title').textContent(), 'Susun dialog pendek', `${tag}: judul Langkah 4 ikut Raw`);
    assert.ok((await page.locator('#script-format-badge').textContent()).endsWith('· gaya Raw Amateur'), `${tag}: label format menyebut gaya Raw`);
    assert.ok((await page.locator('#script-target-line').textContent()).startsWith('Gaya Raw Amateur'), `${tag}: baris target tanpa target kata`);
    const rawBadge = await page.locator('#word-count-badge').textContent();
    assert.ok(!rawBadge.includes('target') && !rawBadge.includes('75'), `${tag}: penghitung kata Raw tanpa target ±75 (${rawBadge})`);
    await page.evaluate(() => goToStep(6));
    const chipLabel = await page.locator('[data-clip-sec="8"]').first().getAttribute('aria-label');
    assert.ok(!chipLabel.includes('patokan'), `${tag}: tombol durasi Raw tanpa patokan kata (${chipLabel})`);
    assert.match(await page.locator('[data-onscreen-note="0"]').textContent(), /Tidak ikut berubah saat dialog diedit/, `${tag}: keterangan jujur teks layar`);
    await page.evaluate(() => updateSceneDialogue(0, 'satu dua tiga empat lima enam tujuh delapan sembilan sepuluh sebelas dua belas tiga belas'));
    assert.equal(await page.locator('[data-dialog-warn="0"]').count(), 1, `${tag}: 14 kata sudah terlalu panjang untuk gaya Raw`);
    await page.evaluate(() => updateSceneDialogue(0, 'eh ini enak banget sih'));
    assert.equal(await page.locator('[data-dialog-warn="0"]').count(), 0, `${tag}: ucapan pendek tanpa peringatan`);
    await page.evaluate(() => { setContentStyle('natural'); goToStep(5); });
    if (await page.evaluate(() => !isRawStyle(getActiveProject()))) {
      assert.equal(await page.locator('#script-step-title').textContent(), 'Susun naskah bicara', `${tag}: judul kembali setelah gaya lain`);
      assert.ok((await page.locator('#word-count-badge').textContent()).includes('target'), `${tag}: penghitung kata kembali menyebut target`);
    }

    // ===== Temuan 4: proyek baru tanpa tokoh Scripta =====
    await page.evaluate(() => createNewProject());
    const fresh = await page.evaluate(() => { const c = getActiveProject().character; return { gender: c.gender, hair: c.hair, outfit: c.outfit, bg: c.bg, sheet: c.sheet }; });
    assert.equal(fresh.gender, '', `${tag}: jenis kelamin belum dipilih`);
    assert.equal(fresh.hair + fresh.outfit + fresh.bg, '', `${tag}: rambut, pakaian, latar Scripta tidak terbawa`);
    assert.ok(!/woman|sweater|shoulder-length/.test(fresh.sheet) && fresh.sheet.includes('person'), `${tag}: teks Character Sheet netral (${fresh.sheet.slice(0, 60)})`);
    await page.evaluate(() => goToStep(2));
    assert.equal(await page.locator('#char-gender').inputValue(), '', `${tag}: kolom jenis kelamin menunggu dipilih`);
    await page.locator('#identity-photo-0').setInputFiles({ name: 'depan.png', mimeType: 'image/png', buffer: px });
    await page.waitForFunction(() => characterFrontReady(getActiveProject(), 'a'));
    assert.equal(await page.locator('#hint-2').getAttribute('data-state'), 'todo', `${tag}: foto ada tetapi jenis kelamin kosong belum Siap`);
    assert.match(await page.locator('#hint-2').textContent(), /Pilih jenis kelamin/, `${tag}: petunjuk meminta jenis kelamin`);
    await page.locator('#char-gender').selectOption('Laki-laki');
    assert.equal(await page.locator('#hint-2').getAttribute('data-state'), 'done', `${tag}: Siap setelah jenis kelamin dipilih`);
    assert.ok((await page.evaluate(() => getActiveProject().character.sheet)).includes(' man '), `${tag}: teks prompt mengikuti pilihan`);
    // Gaya contoh yang ikut ke prompt disebut di kepala lipatan.
    await page.evaluate(() => applyCharacterPreset('cowok-genz'));
    assert.ok((await page.locator('#char-adv [data-adv-sum]').textContent()).includes('gaya Gen Z'), `${tag}: gaya Gen Z terlihat di ringkasan`);
    const locBtn = page.locator('[data-gemini-handoff="location"]');
    assert.ok((await locBtn.getAttribute('class')).includes('is-ink'), `${tag}: Buat di Gemini Lokasi bergaya sama`);
    assert.match(await locBtn.locator('xpath=../following-sibling::p[1]').textContent(), /foto lokasi bila sudah ada/, `${tag}: teks Lokasi jujur soal foto`);

    // ===== Temuan 1: jumlah Sheet mengikuti yang ada =====
    await page.evaluate(() => goToStep(7));
    const step7 = () => page.locator('#step-7').innerText();
    let text = await step7();
    assert.ok(!/3 Sheet|ketiga Sheet|ketiganya/.test(text), `${tag}: tidak mengklaim 3 Sheet saat hanya ada Character Sheet`);
    assert.match(await page.locator('[data-render-reupload]').textContent(), /unggah 1 Sheet di bawah ini \(Character Sheet\)/, `${tag}: teks unggah ulang menyebut 1 Sheet`);
    assert.equal(await page.locator('[data-setup-sheet-title]').textContent(), '1. Unduh 1 Sheet terkunci', `${tag}: judul persiapan 1 Sheet`);
    await page.evaluate(() => goToStep(1));
    await page.locator('#product-photo-0').setInputFiles({ name: 'produk.png', mimeType: 'image/png', buffer: px });
    await page.waitForFunction(() => getActiveProject().productImages?.some(img => img.dataUrl));
    await page.evaluate(() => goToStep(7));
    assert.equal((await page.locator('[data-sheet-total]').textContent()).trim(), '2 Sheet untuk diunggah ke Flow', `${tag}: judul 2 Sheet`);
    assert.match(await page.locator('[data-render-reupload]').textContent(), /unggah 2 Sheet di bawah ini \(Character Sheet dan Product Sheet\)/, `${tag}: teks unggah ulang 2 Sheet`);
    assert.match(await page.locator('[data-render-step-upload]').textContent(), /unggah Character Sheet dan Product Sheet lewat tombol \+/, `${tag}: langkah unggah menyebut Sheet yang ada`);
    text = await step7();
    assert.ok(!/3 Sheet|ketiga Sheet|ketiganya/.test(text), `${tag}: tetap tidak ada klaim 3 Sheet`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 6 proyek baru tanpa scroll horizontal`);

    // ===== Temuan 2: urutan gerbang Isi dari foto produk =====
    await page.evaluate(() => { goToStep(1); const p = getActiveProject(); p.product.sheet = 'Tulisan saya sendiri'; document.getElementById('prod-sheet').value = p.product.sheet; apiSettings.gemini = ''; window.__toasts = []; });
    await page.locator('#btn-describe-product').click();
    assert.equal(await page.locator('#describe-product-confirm').isVisible(), false, `${tag}: tanpa kunci tidak ada pertanyaan yang tidak bisa dijalankan`);
    assert.ok((await page.evaluate(() => window.__toasts.join(' '))).includes('Gemini API Key'), `${tag}: tanpa kunci diberi tahu soal API Key`);
    assert.equal(await page.evaluate(() => getActiveProject().product.sheet), 'Tulisan saya sendiri', `${tag}: tanpa kunci isian tidak berubah`);
    const outsideBefore = outside.length;
    await page.evaluate(() => { apiSettings.gemini = 'AIza-uji-tampilan'; });
    await page.locator('#btn-describe-product').click();
    assert.equal(await page.locator('#describe-product-confirm').isVisible(), true, `${tag}: dengan kunci, konfirmasi tampil dulu`);
    assert.equal(outside.length, outsideBefore, `${tag}: belum ada permintaan ke Gemini sebelum konfirmasi`);
    assert.equal(await page.evaluate(() => getActiveProject().product.sheet), 'Tulisan saya sendiri', `${tag}: isian belum ditimpa`);
    await page.evaluate(() => { apiSettings.gemini = ''; });

    // Panduan Gemini bisa ditutup.
    await page.evaluate(() => goToStep(2));
    await page.locator('[data-gemini-handoff="location"]').click();
    assert.equal(await page.locator('[data-gemini-steps="location"]').isVisible(), true, `${tag}: panduan Lokasi tampil`);
    assert.match(await page.locator('[data-gemini-steps="location"] [data-gemini-done]').textContent(), /sudah dibuka di tab baru/, `${tag}: panduan ditulis sebagai kejadian, bukan keadaan`);
    await page.locator('[data-gemini-steps="location"] [data-gemini-close]').click();
    assert.equal(await page.locator('[data-gemini-steps="location"]').isVisible(), false, `${tag}: Tutup panduan menyembunyikan panel`);

    assert.deepEqual(outside, [], `${tag}: tanpa permintaan keluar`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('Uji perbaikan P14a lolos: jumlah Sheet dinamis di Langkah 6; urutan gerbang Isi dari foto produk; Raw Amateur di judul, label, patokan, dan teks layar; proyek baru tanpa tokoh Scripta dan status Langkah 2 jujur; tombol Lokasi; QC terkunci sampai klip jadi; panduan Gemini bisa ditutup; 375px dan 1440px.');
} finally {
  await browser.close();
}
