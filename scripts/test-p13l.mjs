// Uji P13l (perapian UI/UX tujuh langkah, 9 Des 2026):
// 13l-1 Kosongkan formulir produk minta konfirmasi dulu; Batal menyimpan isi, Ya mengosongkan.
// 13l-2 Nama karakter di Flow bisa diisi di kartu pemeran dan sama dengan kolom di Langkah 7.
// 13l-3 Tabel kredit per jumlah adegan, saran format, dan peringatan format yang tidak cocok.
// 13l-4 Daftar ide dua kolom di layar lebar, kartu Gaya visual proyek.
// 13l-5 Target kata dan bilah ritme tiga bagian di Langkah 5.
// 13l-6 Strip kemajuan salin, tombol nomor adegan juga di layar lebar, adegan lain diringkas.
// 13l-7 Sub-menu Render, bagian panjang terlipat, catatan caption usang menyebut bagian yang berubah.
// Tanpa API Key dan tanpa permintaan AI. Profil browser kosong. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});

try {
  for (const viewport of [{ width: 375, height: 812 }, { width: 1440, height: 900 }]) {
    const tag = `${viewport.width}px`;
    const wide = viewport.width >= 768;
    const context = await browser.newContext({ viewport });
    await pasangLisensiUji(context);
    const page = await context.newPage();
    const errors = [];
    const aiCalls = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/generativelanguage|deepseek/.test(req.url())) aiCalls.push(req.url()); });
    await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => imageDb && projects.length === 1);
    assert.equal(await page.evaluate(() => Boolean(apiSettings.gemini || apiSettings.deepseek)), false, 'uji berjalan tanpa API Key');
    await page.evaluate(() => { dismissSampleNotice?.(); goToStep(1); });

    // ===== 13l-1: konfirmasi kosongkan =====
    const name = await page.evaluate(() => getActiveProject().product.name);
    assert.ok(name, `${tag}: proyek contoh punya nama produk`);
    assert.equal(await page.locator('#clear-product-confirm').isVisible(), false, `${tag}: panel konfirmasi tersembunyi`);
    await page.evaluate(() => toggleProjectsDrawer()); // 13y-2: Kosongkan pindah ke Proyek tersimpan
    await page.locator('#btn-clear-product').click();
    assert.equal(await page.locator('#clear-product-confirm').isVisible(), true, `${tag}: Kosongkan minta konfirmasi`);
    assert.equal(await page.evaluate(() => getActiveProject().product.name), name, `${tag}: belum ada yang dikosongkan`);
    await page.locator('#clear-product-confirm').getByRole('button', { name: 'Batal' }).click();
    assert.equal(await page.locator('#clear-product-confirm').isVisible(), false, `${tag}: Batal menutup panel`);
    assert.equal(await page.evaluate(() => getActiveProject().product.name), name, `${tag}: Batal menyimpan isi`);

    // ===== 13l-2: nama karakter di Flow di kartu pemeran =====
    await page.evaluate(() => goToStep(2));
    const castName = page.locator('#cast-flow-name');
    assert.equal(await castName.isVisible(), true, `${tag}: kolom nama Flow di kartu pemeran`);
    assert.ok((await castName.inputValue()).length > 0, `${tag}: nama Flow terisi bawaan`);
    await castName.fill('karakter_uji');
    await castName.blur();
    assert.equal(await page.evaluate(() => getActiveProject().flow.charName.replace(/^@/, '')), 'karakter_uji', `${tag}: nama Flow tersimpan`);
    await page.evaluate(() => goToStep(7));
    assert.ok((await page.locator('#flow-char-name').inputValue()).includes('karakter_uji'), `${tag}: Langkah 7 memakai nama yang sama`);

    // ===== 13l-3: kredit, saran format, peringatan =====
    await page.evaluate(() => goToStep(3));
    await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
    assert.equal(await page.locator('#format-credit-body tr').count(), 2, `${tag}: tabel kredit 360p dan 720p`);
    const scenes = await page.evaluate(() => durationFor(getActiveProject()).scenes);
    assert.equal(await page.locator('#format-credit-total-head').textContent(), `Total ${scenes} adegan`, `${tag}: total mengikuti jumlah adegan`);
    assert.ok((await page.locator('#format-suggest-list [data-format-suggest]').count()) > 0, `${tag}: ada saran format`);
    const mismatch = await page.evaluate(() => {
      const proj = getActiveProject();
      const want = durationFor(proj).sec;
      const m = FORMAT_MODES.find(f => f.recommendedSec && f.recommendedSec !== want && !f.soloOnly);
      if (!m) return null;
      selectFormat(m.id);
      return m.id;
    });
    if (mismatch) {
      assert.equal(await page.locator('#format-fit-warn').isVisible(), true, `${tag}: peringatan format tidak cocok`);
      assert.match(await page.locator('#format-fit-warn').textContent(), /disarankan \d+ adegan/, `${tag}: peringatan menyebut jumlah adegan`);
    }

    // ===== 13l-4: ide dan gaya visual =====
    await page.evaluate(() => goToStep(4));
    // 13o-4: kartu Gaya visual di Langkah 4 diganti catatan Gaya konten dari Langkah 3.
    assert.equal(await page.locator('[data-content-style-note="4"]').isVisible(), true, `${tag}: catatan Gaya konten`);
    if (viewport.width >= 1024) {
      const cols = await page.locator('#idea-list').evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      assert.equal(cols, 2, `${tag}: daftar ide dua kolom`);
    }

    // ===== 13l-5: target dan ritme =====
    await page.evaluate(() => goToStep(5));
    assert.match(await page.locator('#script-target-line').textContent(), /^Target: ±\d+ kata/, `${tag}: baris target kata`);
    assert.equal(await page.locator('.rhythm-bars [data-rhythm-seg]').count(), 3, `${tag}: bilah ritme tiga bagian`);

    // ===== 13l-6: storyboard =====
    await page.evaluate(() => { goToStep(6); getActiveProject().storyboard.forEach(s => { s.copied = false; }); renderStoryboard(); showMobileScene(0); });
    const total = await page.evaluate(() => getActiveProject().storyboard.length);
    assert.match(await page.locator('#sb-progress-text').textContent(), new RegExp(`^0 dari ${total} prompt disalin`), `${tag}: strip kemajuan`);
    assert.equal(await page.locator('#storyboard-scene-tabs .scene-tab').first().isVisible(), true, `${tag}: tombol nomor adegan tampil`);
    const second = page.locator('#storyboard-film-sheet .film-scene').nth(1);
    if (wide) {
      assert.equal(await second.locator('.film-collapsed').isVisible(), true, `${tag}: adegan lain diringkas`);
      assert.equal(await second.locator('.film-scene-content').isVisible(), false, `${tag}: isi adegan lain terlipat`);
      await second.locator('.film-quick-copy').click();
      assert.match(await page.locator('#sb-progress-text').textContent(), new RegExp(`^1 dari ${total} prompt disalin`), `${tag}: salin cepat menambah kemajuan`);
      await second.getByRole('button', { name: /Buka adegan/ }).click();
      assert.equal(await second.locator('.film-scene-content').isVisible(), true, `${tag}: Buka adegan menampilkan isi`);
    } else {
      assert.equal(await second.isVisible(), false, `${tag}: HP tetap satu adegan per layar`);
    }

    // ===== 13l-7: Render =====
    await page.evaluate(() => goToStep(7));
    // 13y-3: sub-menu diringkas jadi Persiapan, Cek, Adegan, Lanjutan; panel setelah render dilipat di Lanjutan.
    assert.equal(await page.locator('#render-subnav a').count(), 4, `${tag}: sub-menu empat bagian`);
    for (const id of ['merge-panel', 'audio-panel', 'finishing-panel', 'ab-guide']) {
      assert.equal(await page.locator(`#${id}`).evaluate(el => el.tagName === 'DETAILS' && !el.open), true, `${tag}: ${id} terlipat bawaan`);
    }
    await page.locator('#render-subnav a', { hasText: 'Lanjutan' }).click();
    assert.equal(await page.locator('#after-render-adv').evaluate(el => el.open), true, `${tag}: sub-menu membuka lipatan`);
    await page.evaluate(async () => { await generateCaption(); });
    assert.equal(await page.locator('#caption-stale-note').isVisible(), false, `${tag}: caption baru belum usang`);
    await page.evaluate(() => {
      const proj = getActiveProject();
      proj.script = `${String(proj.script).trim()} Tambahan kalimat uji di akhir.`;
      renderCaptionPanel();
    });
    const stale = page.locator('#caption-stale-note');
    assert.equal(await stale.isVisible(), true, `${tag}: catatan caption usang tampil`);
    assert.match(await stale.textContent(), /Naskah adegan \d{2}/, `${tag}: catatan menyebut adegan yang berubah`);

    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: tanpa scroll horizontal`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    assert.deepEqual(aiCalls, [], `${tag}: tidak ada permintaan AI`);
    await context.close();
  }
  console.log('test-p13l: lulus (konfirmasi kosongkan, nama Flow di pemeran, kredit dan saran format, ide dua kolom, ritme naskah, adegan ringkas, sub-menu Render, caption usang, 375px dan desktop)');
} finally {
  await browser.close();
}
