// Uji P13m (nama proyek terpisah dari nama produk, 10 Des 2026):
// - Tombol Ganti nama di kartu Proyek Tersimpan, simpan dengan Enter, batal dengan Escape.
// - Nama proyek tampil di daftar dan di tombol proyek di kepala, nama produk tidak berubah.
// - Nama proyek tidak masuk ke prompt adegan. Kosongkan nama = kembali ke nama produk.
// - Duplikat menulis "(salinan)" di nama proyek, bukan di nama produk.
// - Nama proyek ikut backup dan bertahan setelah muat ulang.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
    const context = await browser.newContext({ viewport, acceptDownloads: true });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const aiCalls = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/generativelanguage|deepseek/.test(req.url())) aiCalls.push(req.url()); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    await page.evaluate(() => { dismissSampleNotice?.(); goToStep(1); });

    const product = await page.evaluate(() => getActiveProject().product.name);
    assert.ok(product, `${tag}: proyek contoh punya nama produk`);
    const promptBefore = await page.evaluate(() => realisticScenePrompt(getActiveProject(), 0));

    // ===== Ganti nama lewat kartu =====
    await page.evaluate(() => toggleProjectsDrawer());
    const card = page.locator('[data-project-card]').first();
    await card.getByRole('button', { name: 'Ganti nama' }).click();
    const input = page.locator('#project-name-input');
    assert.equal(await input.evaluate(el => el === document.activeElement), true, `${tag}: kolom nama langsung fokus`);
    assert.equal(await input.getAttribute('placeholder'), product, `${tag}: placeholder memakai nama produk`);
    await input.fill('  Scripta   versi promo  ');
    await input.press('Enter');
    await page.waitForFunction(() => !document.getElementById('project-name-input'));
    const saved = await page.evaluate(() => ({ name: getActiveProject().name, product: getActiveProject().product.name }));
    assert.deepEqual(saved, { name: 'Scripta versi promo', product }, `${tag}: nama proyek disimpan rapi, nama produk tetap`);
    assert.equal(await card.locator('h3').textContent(), 'Scripta versi promo', `${tag}: kartu memakai nama proyek`);
    assert.equal((await card.locator('[data-project-product]').textContent()).trim(), `Produk: ${product}`, `${tag}: kartu menyebut nama produk`);
    assert.equal(await page.locator('#active-project-label').textContent(), 'Scripta versi promo', `${tag}: tombol proyek di kepala ikut berubah`);
    assert.equal(await page.locator('#prod-name').inputValue(), product, `${tag}: kolom Nama produk tidak berubah`);
    const promptAfter = await page.evaluate(() => realisticScenePrompt(getActiveProject(), 0));
    assert.equal(promptAfter, promptBefore, `${tag}: prompt adegan tidak berubah`);
    assert.ok(!promptAfter.includes('versi promo'), `${tag}: nama proyek tidak masuk prompt`);

    // ===== Escape membatalkan tanpa menutup panel =====
    await card.getByRole('button', { name: 'Ganti nama' }).click();
    await page.locator('#project-name-input').fill('Tidak jadi');
    await page.locator('#project-name-input').press('Escape');
    assert.equal(await page.locator('#projects-drawer').isVisible(), true, `${tag}: Escape tidak menutup panel`);
    assert.equal(await page.evaluate(() => getActiveProject().name), 'Scripta versi promo', `${tag}: Escape membatalkan`);
    assert.equal(await card.getByRole('button', { name: 'Ganti nama' }).evaluate(el => el === document.activeElement), true, `${tag}: fokus kembali ke Ganti nama`);

    // ===== Duplikat: (salinan) di nama proyek =====
    await card.getByRole('button', { name: 'Duplikat' }).click();
    await page.waitForFunction(() => projects.length === 2);
    const copy = await page.evaluate(() => ({ name: getActiveProject().name, product: getActiveProject().product.name }));
    assert.deepEqual(copy, { name: 'Scripta versi promo (salinan)', product }, `${tag}: duplikat menandai nama proyek saja`);

    // ===== Kosongkan nama = kembali ke nama produk =====
    await page.locator('[data-project-card]').first().getByRole('button', { name: 'Ganti nama' }).click();
    await page.locator('#project-name-input').fill('   ');
    await page.getByRole('button', { name: 'Simpan nama' }).click();
    assert.equal(await page.evaluate(() => 'name' in getActiveProject()), false, `${tag}: nama kosong dihapus`);
    assert.equal(await page.locator('[data-project-card] h3').first().textContent(), product, `${tag}: judul kembali ke nama produk`);
    assert.equal(await page.locator('[data-project-card]').first().locator('[data-project-product]').count(), 0, `${tag}: baris Produk disembunyikan`);

    // ===== Tidak ada scroll horizontal di panel =====
    const overflow = await page.evaluate(() => {
      const panel = document.querySelector('#projects-drawer .drawer-panel');
      return panel.scrollWidth > panel.clientWidth + 1 || document.documentElement.scrollWidth > window.innerWidth + 1;
    });
    assert.equal(overflow, false, `${tag}: panel tanpa scroll horizontal`);

    // ===== Backup dan muat ulang =====
    const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())]);
    const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
    const named = backup.projects.find(p => p.name === 'Scripta versi promo');
    assert.ok(named, `${tag}: backup membawa nama proyek`);
    assert.equal(named.product.name, product, `${tag}: backup membawa nama produk asli`);
    const before = await page.evaluate(() => projects.length);
    await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...backup, projects: [named, { ...named, name: 'x'.repeat(200) }] })) });
    await page.waitForFunction(count => projects.length === count + 2, before);
    const imported = await page.evaluate(() => projects.map(p => p.name || ''));
    assert.ok(imported.includes('Scripta versi promo'), `${tag}: impor memulihkan nama proyek`);
    assert.ok(imported.some(name => name === 'x'.repeat(60)), `${tag}: nama terlalu panjang dipotong 60 huruf`);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length >= 4);
    assert.ok(await page.evaluate(() => projects.filter(p => p.name === 'Scripta versi promo').length === 2), `${tag}: nama bertahan setelah muat ulang`);

    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tanpa permintaan AI`);
    await context.close();
    console.log(`P13m nama proyek ${tag}: lulus`);
  }
} finally {
  await browser.close();
}
