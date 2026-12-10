// Uji P13r (Ide di Naskah, 1.24.0, 10 Des 2026):
// - 13r-1: ide dibuat 5 per klik; Tambah 5 ide lagi menambah sampai 10 tanpa menghapus
//   yang lama; proyek lama dengan 10 ide tetap terbuka utuh.
// - 13r-2: 6 langkah (Ide bukan langkah sendiri), nomor tampil 1 sampai 6, lipatan
//   Butuh ide? di atas Naskah, Pakai ide tetap di Naskah, goToStep(4) lama membuka lipatan.
// - 13r-3: Voice Sheet ringkas: nama produk tampil, kata sulit lain di lipatan tertutup.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const mobile = viewport.width < 768;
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

    // ===== 13r-2: 6 langkah, nomor tampil berurutan =====
    assert.deepEqual(await page.evaluate(() => STEPS.map(s => s.label)),
      ['Produk', 'Karakter', 'Format', 'Naskah', 'Storyboard', 'Render'], `${tag}: urutan 6 langkah`);
    assert.equal(await page.locator('#step-4').count(), 0, `${tag}: tidak ada section Langkah Ide lagi`);
    await page.evaluate(() => goToStep(5));
    const dots = await page.evaluate(() => [...document.querySelectorAll('.stepper-dot')].map(d => d.textContent.trim()));
    assert.deepEqual(dots.slice(3), ['4', '5', '6'], `${tag}: Naskah tampil sebagai langkah 4`);
    assert.equal((await page.locator('.stepper-toggle-pos').textContent()).trim(), '4 dari 6', `${tag}: posisi 4 dari 6`);
    if (mobile) {
      await page.evaluate(() => goToStep(3));
      assert.equal((await page.locator('#mobile-next-label').textContent()).trim(), 'Lanjut ke Naskah', `${tag}: Format lanjut ke Naskah`);
      await page.locator('#mobile-next-btn').click();
      assert.equal(await page.evaluate(() => currentStep), 5, `${tag}: Lanjut dari Format membuka Naskah`);
      await page.locator('#mobile-prev-btn').click();
      assert.equal(await page.evaluate(() => currentStep), 3, `${tag}: Kembali dari Naskah ke Format`);
      await page.evaluate(() => goToStep(5));
    } else {
      assert.ok(await page.locator('#step-5 .step-actions button', { hasText: 'Kembali ke Format' }).isVisible(), `${tag}: tombol Kembali ke Format`);
    }

    // Lipatan ide: proyek contoh sudah punya naskah, jadi tertutup.
    assert.equal(await page.evaluate(() => Boolean(getActiveProject().script.trim())), true, `${tag}: proyek contoh punya naskah`);
    assert.equal(await page.evaluate(() => document.getElementById('idea-fold').open), false, `${tag}: lipatan ide tertutup bila naskah ada`);
    // goToStep(4) dari tautan lama membuka Naskah dengan lipatan ide terbuka.
    await page.evaluate(() => goToStep(4));
    assert.equal(await page.evaluate(() => currentStep), 5, `${tag}: goToStep(4) diarahkan ke Naskah`);
    assert.equal(await page.evaluate(() => document.getElementById('idea-fold').open), true, `${tag}: lipatan ide terbuka dari tautan lama`);

    // ===== 13r-1: 5 ide, tambah 5 jadi 10 =====
    await page.fill('#idea-target', 'mahasiswa yang sering menunda tugas');
    await page.fill('#idea-problem', 'naskah konten selalu mentok di awal');
    await page.fill('#idea-solution', 'kerangka naskah siap pakai');
    assert.equal((await page.locator('#btn-ideas').textContent()).trim(), 'Buat 5 ide', `${tag}: tombol Buat 5 ide`);
    await page.locator('#btn-ideas').click();
    await page.waitForFunction(() => document.querySelectorAll('#idea-list .idea-card').length === 5);
    const first = await page.evaluate(() => getActiveProject().ideas.map(i => i.angleId));
    assert.equal(first.length, 5, `${tag}: 5 ide`);
    assert.ok(await page.locator('#btn-more-ideas').isVisible(), `${tag}: tombol Tambah 5 ide lagi tampil`);
    assert.equal((await page.locator('#btn-ideas').textContent()).trim(), 'Ganti dengan 5 ide baru', `${tag}: tombol utama jadi Ganti`);
    await page.locator('#btn-more-ideas').click();
    await page.waitForFunction(() => document.querySelectorAll('#idea-list .idea-card').length === 10);
    const all = await page.evaluate(() => getActiveProject().ideas.map(i => i.angleId));
    assert.deepEqual(all.slice(0, 5), first, `${tag}: 5 ide lama tetap di depan`);
    assert.equal(new Set(all).size, 10, `${tag}: 10 ide dengan sudut berbeda`);
    assert.equal(await page.locator('#idea-more').isHidden(), true, `${tag}: tombol tambah hilang setelah 10 ide`);
    // Ganti dengan 5 ide baru: daftar kembali 5.
    await page.locator('#btn-ideas').click();
    await page.waitForFunction(() => document.querySelectorAll('#idea-list .idea-card').length === 5);
    assert.ok(await noHorizontalScroll(), `${tag}: tanpa scroll horizontal dengan daftar ide`);

    // Pakai ide: naskah ditulis dari templat, tetap di Naskah, lipatan menutup.
    await page.locator('#idea-list .idea-card').first().locator('.idea-pick').click();
    await page.locator('#btn-use-idea').click();
    await page.waitForFunction(() => Boolean(getActiveProject().idea));
    assert.equal(await page.evaluate(() => currentStep), 5, `${tag}: tetap di Naskah setelah pakai ide`);
    assert.equal(await page.evaluate(() => document.getElementById('idea-fold').open), false, `${tag}: lipatan menutup setelah pakai ide`);
    assert.ok((await page.locator('#script-editor').inputValue()).trim().length > 0, `${tag}: naskah terisi dari ide`);
    assert.equal((await page.locator('[data-idea-fold-count]').textContent()).trim(), 'ide dipakai', `${tag}: ringkasan lipatan menyebut ide dipakai`);
    assert.ok(await page.locator('#idea-script-note button', { hasText: 'Ubah ide' }).count() === 1, `${tag}: tombol Ubah ide di catatan`);

    // ===== 13r-3: Voice Sheet ringkas =====
    assert.equal((await page.locator('#voice-sheet-title').textContent()).trim(), 'Cara baca nama produk', `${tag}: judul Voice Sheet ringkas`);
    assert.equal(await page.locator('#voice-product-list [data-voice-row="produk"]').count(), 1, `${tag}: baris nama produk selalu tampil`);
    assert.equal(await page.evaluate(() => document.getElementById('voice-more').open), false, `${tag}: kata sulit lain tertutup`);
    assert.match(await page.locator('[data-voice-more-title]').textContent(), /^Kata sulit lain( \(\d+\))?, opsional$/, `${tag}: judul lipatan kata sulit`);
    await page.locator('#voice-more > summary').click();
    assert.ok(await page.locator('#voice-add-word').isVisible(), `${tag}: tambah kata ada di dalam lipatan`);
    assert.ok(await noHorizontalScroll(), `${tag}: tanpa scroll horizontal di Naskah`);

    // ===== Proyek lama dengan 10 ide tetap utuh =====
    await page.evaluate(() => {
      const proj = getActiveProject();
      proj.ideas = templateIdeas(proj);
      saveToStorage();
      renderIdeaPanel();
    });
    assert.equal(await page.locator('#idea-list .idea-card').count(), 10, `${tag}: 10 ide proyek lama tetap tampil`);
    assert.equal(await page.locator('#idea-more').isHidden(), true, `${tag}: proyek lama 10 ide tanpa tombol tambah`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa permintaan AI`);
    await context.close();
  }
  console.log('test-p13r: semua lulus (6 langkah, 5 ide + tambah 5, lipatan ide, Voice Sheet ringkas, 375px dan 1440px)');
} finally {
  await browser.close();
}
