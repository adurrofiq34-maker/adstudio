// Uji P13h (perbaikan P0 peninjauan mendalam kedua 1.13.0, 9 Des 2026):
// 13h-1 Pakai ide ini membuka Langkah 5 Naskah, Naskah belum selesai sampai dilanjutkan,
// 13h-2 ganti engine bolak-balik mengembalikan prompt per engine di semua adegan, juga
//       setelah Custom Background diterjemahkan dan prompt Kling ditempel ke kotak prompt,
// 13h-3 Product Sheet bahasa Indonesia diterjemahkan (dengan API Key) atau ditandai (tanpa).
// Tanpa API Key asli: terjemahan disimulasikan di halaman. Profil browser kosong.
// Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const SHEET_ID = 'Botol kaca BIRU TUA, tutup HITAM, label MERAH bertuliskan UJI2.';
const SHEET_ID_RAW = 'Botol kaca BIRU TUA, tutup HITAM, label MERAH bertuliskan UJI2';
const SHEET_EN = 'Dark blue glass bottle, black cap, red label reading UJI2';
const BG_ID = 'Taman atap saat senja';
const BG_EN = 'Rooftop garden at twilight with ambient garden lights';
const KLING = 'Stability: keep the same face, body, outfit, and product shape';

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
    const toast = () => page.locator('#toast-container').textContent();
    const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    const pillState = n => page.locator(`#step-pill-${n}`).getAttribute('data-state');

    // ===== 13h-1: Pakai ide ini membuka Langkah 5 =====
    await page.evaluate(() => goToStep(4));
    await page.locator('#btn-ideas').click();
    await page.locator('#idea-list .idea-card').nth(1).locator('.idea-pick').click();
    assert.ok((await page.locator('#idea-list').textContent()).includes('Baca dan edit dulu sebelum storyboard disusun'), `${tag}: kartu ide menjelaskan naskah dibaca dulu`);
    const picked = await page.evaluate(() => getActiveProject().ideas[1]);
    await page.locator('#btn-use-idea').click();
    await page.waitForFunction(() => currentStep === 5);
    assert.ok(await page.locator('#step-5').isVisible(), `${tag}: layar yang tampil Langkah 5 Naskah`);
    assert.equal(await page.locator('#step-6').isVisible(), false, `${tag}: Langkah 6 tidak tampil`);
    assert.equal(await pillState(5), 'active', `${tag}: Naskah aktif, belum selesai`);
    assert.equal(await page.locator('#step-pill-5 .sr-only').count(), 0, `${tag}: tidak ada label (selesai) pada Naskah`);
    assert.equal(await pillState(6), 'todo', `${tag}: Storyboard belum dikerjakan`);
    const afterIdea = await page.evaluate(() => ({ script: document.getElementById('script-editor').value, board: getActiveProject().storyboard.length, title: getActiveProject().idea?.title }));
    assert.equal(afterIdea.title, picked.title, `${tag}: ide dipakai`);
    assert.equal(afterIdea.script.split(/\n\s*\n/)[0].trim(), picked.hook, `${tag}: naskah di layar mengikuti ide`);
    assert.equal(afterIdea.board, 0, `${tag}: storyboard belum disusun sebelum naskah dibaca`);
    assert.ok((await toast()).includes('Baca dan edit dulu'), `${tag}: toast mengarahkan ke naskah`);
    assert.ok(await noHorizontalScroll(), `${tag}: Langkah 5 tanpa scroll horizontal`);
    // Lanjut dari layar Naskah lewat tombol yang dilihat pengguna.
    if (wide) await page.locator('#step-5 button', { hasText: 'Pecah ke Storyboard' }).first().click();
    else await page.locator('#mobile-next-btn').click();
    await page.waitForFunction(() => currentStep === 6 && getActiveProject().storyboard.length > 0);
    assert.equal(await pillState(5), 'done', `${tag}: Naskah selesai setelah dilanjutkan`);

    // ===== 13h-3 tanpa API Key: peringatan jelas =====
    await page.evaluate(() => goToStep(1));
    await page.evaluate(() => { document.getElementById('product-adv').open = true; });
    await page.locator('#prod-sheet').fill(SHEET_ID);
    await page.locator('#prod-sheet').blur();
    const lang = page.locator('#prod-sheet-lang');
    assert.ok(await lang.isVisible(), `${tag}: catatan bahasa tampil di dekat Product Sheet`);
    assert.ok((await lang.textContent()).includes('masih bahasa Indonesia'), `${tag}: peringatan belum diterjemahkan di kolom`);
    assert.ok(await lang.evaluate(el => el.classList.contains('soft-warn')), `${tag}: tampil sebagai peringatan`);
    await page.evaluate(() => goToStep(6));
    const holdIndex = await page.evaluate(raw => getActiveProject().storyboard.findIndex((_, i) => realisticScenePrompt(getActiveProject(), i).includes(raw)), SHEET_ID_RAW);
    assert.ok(holdIndex >= 0, `${tag}: Product Sheet masuk prompt adegan`);
    if (!wide) await page.locator('#storyboard-scene-tabs .scene-tab').nth(holdIndex).click();
    assert.ok(await page.locator(`[data-product-sheet-warn="${holdIndex}"]`).isVisible(), `${tag}: peringatan di adegan ${holdIndex + 1} sebelum Salin`);
    await page.evaluate(() => goToStep(7));
    assert.ok(await page.locator('[data-product-sheet-warn="flow"]').isVisible(), `${tag}: peringatan di Render`);
    // Product Sheet bahasa Inggris: tanpa peringatan.
    await page.evaluate(() => goToStep(1));
    await page.locator('#prod-sheet').fill('White plastic bottle with a green label');
    assert.equal(await lang.isVisible(), false, `${tag}: Product Sheet bahasa Inggris tanpa peringatan`);
    await page.evaluate(() => goToStep(6));
    assert.equal(await page.locator('#storyboard-film-sheet [data-product-sheet-warn]').count(), 0, `${tag}: tanpa peringatan di Storyboard`);

    // ===== Simulasi API Key: terjemahan Product Sheet dan Custom Background =====
    await page.evaluate(([sheetEn, bgEn]) => {
      window.__tr = { calls: [], delay: 50 };
      apiSettings.gemini = 'uji';
      requestText = async (system, user) => {
        __tr.calls.push({ system, user });
        await new Promise(r => setTimeout(r, __tr.delay));
        if (system.includes('deskripsi fisik produk')) return `"${sheetEn}"`;
        if (system.includes('deskripsi latar')) return bgEn;
        throw { status: 500 };
      };
    }, [SHEET_EN, BG_EN]);

    await page.evaluate(() => goToStep(1));
    await page.locator('#prod-sheet').fill(SHEET_ID);
    await page.locator('#prod-sheet').blur();
    await page.waitForFunction(en => getActiveProject().product.sheetEn === en, SHEET_EN);
    const tr = await page.evaluate(() => __tr.calls.at(-1));
    assert.ok(tr.system.includes('teks yang tertulis di label') && tr.user === SHEET_ID, `${tag}: permintaan terjemahan menjaga teks label`);
    assert.equal(await lang.textContent(), `Masuk prompt sebagai: ${SHEET_EN}`, `${tag}: kolom menampilkan Masuk prompt sebagai`);
    assert.equal(await lang.evaluate(el => el.classList.contains('soft-warn')), false, `${tag}: tidak lagi peringatan`);
    const translated = await page.evaluate(i => {
      const p = getActiveProject();
      return { copy: realisticScenePrompt(p, i), flow: buildFlowPrompt(p, p.storyboard[i]) };
    }, holdIndex);
    assert.ok(translated.copy.includes(SHEET_EN) && translated.flow.includes(SHEET_EN), `${tag}: prompt adegan ${holdIndex + 1} memuat terjemahan Inggris`);
    assert.equal(translated.copy.includes('bertuliskan') || translated.flow.includes('bertuliskan'), false, `${tag}: teks Indonesia tidak lagi di prompt`);
    // Diedit lagi: terjemahan lama tidak dipakai untuk teks baru; jawaban yang terlambat dibuang.
    await page.evaluate(() => { __tr.delay = 400; });
    await page.locator('#prod-sheet').fill('Botol kaca hijau, tutup putih');
    await page.locator('#prod-sheet').blur();
    await page.locator('#prod-sheet').fill('Botol kaca hijau, tutup emas');
    assert.ok((await page.evaluate(i => realisticScenePrompt(getActiveProject(), i), holdIndex)).includes('Botol kaca hijau, tutup emas'), `${tag}: terjemahan lama tidak menempel ke teks baru`);
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => getActiveProject().product.sheetEnFor === 'Botol kaca hijau, tutup putih'), false, `${tag}: terjemahan yang terlambat dibuang`);
    await page.evaluate(() => { __tr.delay = 50; });
    await page.locator('#prod-sheet').fill(SHEET_ID);
    await page.locator('#prod-sheet').blur();
    await page.waitForFunction(raw => getActiveProject().product.sheetEnFor === raw, SHEET_ID);

    // Custom Background adegan 1 diterjemahkan.
    await page.evaluate(() => goToStep(6));
    if (!wide) await page.locator('#storyboard-scene-tabs .scene-tab').nth(0).click();
    await page.getByRole('combobox', { name: 'Aktivitas atau lokasi scene 1' }).selectOption('custom');
    const bg = page.getByRole('textbox', { name: 'Custom Background scene 1' });
    await bg.fill(BG_ID);
    await bg.blur();
    await page.waitForFunction(en => (getActiveProject().sceneBackgrounds || [])[0]?.en === en, BG_EN);

    // ===== 13h-2: Flow -> Kling -> Flow di setiap adegan =====
    const prompts = () => page.evaluate(() => {
      const p = getActiveProject();
      return { copy: p.storyboard.map((_, i) => realisticScenePrompt(p, i)), flow: p.storyboard.map(s => buildFlowPrompt(p, s)) };
    });
    await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
    const pick = id => page.locator(`#step-6 [data-engine="${id}"]`).first().click();
    const flow1 = await prompts();
    assert.ok(flow1.copy[0].includes(BG_EN), `${tag}: latar terjemahan di adegan 1`);
    flow1.copy.forEach((text, i) => assert.equal(text.includes('Stability:'), false, `${tag}: Flow adegan ${i + 1} tanpa ekor engine`));
    await pick('kling');
    assert.ok((await toast()).includes('disesuaikan untuk Kling'), `${tag}: toast disesuaikan saat prompt berubah`);
    assert.equal(await page.locator('[data-engine-name]').first().textContent(), 'Kling', `${tag}: header Kling`);
    const kling = await prompts();
    kling.copy.forEach((text, i) => {
      assert.equal(text.split(KLING).length - 1, 1, `${tag}: Kling adegan ${i + 1} berekor Kling tepat sekali`);
      assert.ok(text.endsWith('natural physics.'), `${tag}: ekor Kling adegan ${i + 1} utuh di akhir`);
    });
    assert.ok((await page.locator('[data-engine-prompt-note="0"]').textContent()).includes('Saat disalin untuk Kling'), `${tag}: catatan ekor Kling di bawah kotak prompt`);
    // Peninjau menempel prompt Kling ke kotak prompt adegan 1 dan 3, lalu kembali ke Flow.
    await page.evaluate(([a, b]) => { updateSceneField(0, 'visualPrompt', a); updateSceneField(2, 'visualPrompt', b); }, [kling.copy[0], kling.copy[2]]);
    await pick('flow');
    assert.equal(await page.locator('[data-engine-name]').first().textContent(), 'Google Flow', `${tag}: header Flow`);
    const flow2 = await prompts();
    flow2.copy.forEach((text, i) => {
      assert.equal(text.includes('Stability:'), false, `${tag}: Flow lagi adegan ${i + 1} tanpa sisa ekor Kling`);
      assert.ok(/no on-screen text, no subtitles, no watermark$|No on-screen text, no subtitles, no watermark\.$/.test(text), `${tag}: Flow lagi adegan ${i + 1} berakhir dengan ekor Flow utuh`);
    });
    flow2.flow.forEach((text, i) => assert.equal(text.includes('Stability:'), false, `${tag}: Render adegan ${i + 1} tanpa ekor Kling`));
    [1, 3].forEach(i => assert.equal(flow2.copy[i], flow1.copy[i], `${tag}: adegan ${i + 1} kembali persis ke prompt Flow`));
    assert.ok(flow2.copy[0].includes(BG_EN) && flow2.copy[2].includes(SHEET_EN), `${tag}: latar dan produk terjemahan tetap ada`);
    assert.ok((await page.locator('[data-engine-prompt-note="0"]').textContent()).includes('tanpa ekor tambahan'), `${tag}: catatan Flow tanpa ekor`);
    // Bolak-balik sekali lagi: hasil sama persis.
    await pick('kling');
    assert.deepEqual((await prompts()).copy.map(t => t.split(KLING).length - 1), flow2.copy.map(() => 1), `${tag}: Kling kedua tetap berekor sekali`);
    await pick('flow');
    assert.deepEqual((await prompts()).copy, flow2.copy, `${tag}: Flow -> Kling -> Flow stabil`);

    // Toast "disesuaikan" hanya bila prompt berubah: proyek tanpa storyboard.
    await page.evaluate(() => { getActiveProject().storyboard = []; saveToStorage(); renderStoryboard(); });
    await page.evaluate(() => setVideoEngine('kling'));
    assert.ok((await toast()).includes('Engine diganti ke Kling'), `${tag}: tanpa perubahan prompt, toast netral`);
    assert.equal((await page.locator('#toast-container').textContent()).includes('Prompt adegan disesuaikan untuk Kling'), false, `${tag}: tidak ada toast disesuaikan palsu`);

    // Backup menyimpan terjemahan Product Sheet.
    const restored = await page.evaluate(() => {
      const raw = JSON.parse(JSON.stringify(getActiveProject()));
      return readBackupProject(raw, 'proj_uji').product;
    });
    assert.equal(restored.sheetEn, SHEET_EN, `${tag}: backup menyimpan terjemahan Product Sheet`);

    assert.ok(await noHorizontalScroll(), `${tag}: tanpa scroll horizontal`);
    assert.deepEqual(errors, [], `${tag}: tanpa error halaman`);
    await context.close();
  }
  console.log('test-p13h: semua lulus');
} finally {
  await browser.close();
}
