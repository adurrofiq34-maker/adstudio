// Uji v1.6.0 (6 Des 2026): jumlah adegan 2, 4, 6, 8. Kartu menampilkan klip, kredit
// Flow, dan perkiraan video jadi; judul Langkah 5 sama dengan kartu (±16/32/48/64 detik);
// tab adegan HP 6 = 3+3 dan 8 = 4+4 (min 44px); adegan terakhir pose 04; contoh dialog
// Scripta 2, 4, 6, 8; proyek dan backup yang sempat menyimpan 10 adegan (durationSec 80)
// dibuka sebagai 8 adegan. Butuh: npm run build.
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
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const card = title => page.locator('#duration-options .duration-card').filter({ has: page.locator('strong', { hasText: new RegExp(`^${title}$`) }) });
  const tabRows = () => page.locator('#storyboard-scene-tabs .scene-tab').evaluateAll(list => list.map(el => {
    const r = el.getBoundingClientRect();
    return { text: el.textContent, top: Math.round(r.top), w: r.width, h: r.height };
  }));
  const posesOf = () => page.evaluate(() => {
    const proj = getActiveProject();
    // 13y-1: adegan pertama dan terakhir menambah "produk terlihat" dan tatapan kamera ke arahan pose,
    // jadi nomor pose dibaca dari pembagian pose, lalu tatapan kamera adegan terakhir dicek terpisah.
    const n = proj.storyboard.length;
    if (!proj.storyboard.at(-1).visualPrompt.includes('looking directly into the camera')) return [-1];
    return proj.storyboard.map((_, i) => scenePoseNumber(n, i));
  });
  const flowState = () => page.evaluate(() => ({
    total: document.querySelector('[data-flow-credit-total]').textContent,
    count: document.querySelector('[data-flow-scene-count]').textContent,
    note: !document.getElementById('flow-long-character-note').classList.contains('hidden')
  }));

  // 1. Kartu jumlah adegan: 4 pilihan, kredit Flow dan perkiraan video jadi di semua kartu.
  await page.evaluate(() => goToStep(3));
  const cards = await page.locator('#duration-options .duration-card').evaluateAll(list => list.map(el => ({
    title: el.querySelector('strong').textContent,
    text: el.textContent.replace(/\s+/g, ' ')
  })));
  assert.deepEqual(cards.map(c => c.title), ['2 adegan', '4 adegan', '6 adegan', '8 adegan'], '4 pilihan jumlah adegan, tanpa 10 adegan');
  // 13y-1: kartu jumlah adegan memakai render uji 360p x1 (1 kredit per detik).
  const expected = [[2, 16, 16], [4, 32, 32], [6, 48, 48], [8, 64, 64]];
  cards.forEach((c, i) => {
    const [scenes, video, credit] = expected[i];
    assert.ok(c.text.includes(`±${video} detik`), `${scenes} adegan: perkiraan video jadi ±${video} detik`);
    assert.ok(c.text.includes(`${scenes} klip Flow, ± ${credit} kredit`), `${scenes} adegan: ${credit} kredit Flow`);
  });
  assert.ok(!cards.some(c => c.text.includes('75 detik') || c.text.includes('2,5 kali')), 'tidak ada sisa pilihan 10 adegan');
  const words = await page.evaluate(() => DURATION_OPTIONS.map(opt => opt.words));
  assert.deepEqual(words, ['35 sampai 45', '70 sampai 85', '100 sampai 120', '130 sampai 155'], 'target kata per jumlah adegan');
  assert.equal(await page.evaluate(() => durationFor(getActiveProject()).scenes), 4, '4 adegan tetap bawaan');
  const cardBoxes = await page.locator('#duration-options .duration-card').evaluateAll(list => list.map(el => el.getBoundingClientRect().height));
  assert.ok(cardBoxes.every(h => h >= 44), 'kartu durasi minimal 44px');
  assert.ok(await noHorizontalScroll(), 'Langkah 3 tanpa scroll horizontal di 375px');

  // 2. Judul Langkah 5 sama dengan kartu Langkah 3.
  for (const [scenes, video] of expected) {
    await page.evaluate(() => goToStep(3));
    await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
    await card(`${scenes} adegan`).click();
    await page.evaluate(() => goToStep(5));
    const titles = await page.locator('#step-5 [data-duration-label]').allTextContents();
    assert.deepEqual(titles, [`±${video} detik`, `±${video} detik`], `${scenes} adegan: judul Langkah 5 ±${video} detik`);
  }

  // 3. 8 adegan: naskah, storyboard, nomor 08, pose 04 di akhir, tab 4+4, kredit Langkah 7.
  assert.equal(await page.evaluate(() => sceneCountFor(getActiveProject())), 8, 'pilih 8 adegan');
  assert.equal(await page.locator('[data-rhythm="cta"]').textContent(), '57-64d', 'ritme naskah 8 adegan');
  const scriptPrompt = await page.evaluate(() => scriptPromptsFor(getActiveProject()).systemPrompt);
  assert.ok(scriptPrompt.includes('±64 detik') && scriptPrompt.includes('8 paragraf untuk 8 scene') && scriptPrompt.includes('130 sampai 155'), 'penulis naskah diminta 8 paragraf');
  await page.evaluate(() => { goToStep(6); return generateStoryboardFromScript(true); });
  assert.equal(await page.locator('#storyboard-film-sheet .film-scene').count(), 8, '8 adegan di storyboard');
  const repeated = await page.evaluate(() => {
    const proj = getActiveProject();
    return proj.storyboard.filter(scene => scene.dialogue === proj.script.trim()).length;
  });
  assert.equal(repeated, 0, 'tanpa API Key, adegan cadangan tidak mengulang seluruh naskah');
  assert.equal(await page.locator('#storyboard-film-sheet .film-scene-number strong').last().textContent(), '08', 'nomor adegan ke-8 ditulis 08');
  assert.equal((await posesOf()).at(-1), 4, '8 adegan: adegan terakhir pose 04 tersenyum ke kamera');
  const tabs8 = await tabRows();
  assert.equal(tabs8.length, 8, '8 tombol adegan di HP');
  assert.equal(tabs8.filter(t => t.top === tabs8[0].top).length, 4, '8 adegan = 4 + 4');
  assert.ok(tabs8.every(t => t.w >= 44 && t.h >= 44), 'tiap tombol adegan minimal 44px');
  const summary8 = await page.locator('#storyboard-summary').textContent();
  assert.ok(summary8.includes('±64 detik') && summary8.includes('64 kredit Flow (360p x1)'), 'ringkasan storyboard: video jadi dan kredit');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 dengan 8 adegan tanpa scroll horizontal');
  await page.evaluate(() => goToStep(7));
  assert.deepEqual(await flowState(), { total: '192', count: '8', note: true }, 'Langkah 7: 8 scene, 192 kredit, pengingat daftarkan karakter');
  assert.equal(await page.locator('#flow-scenes article.flow-scene').count(), 8, '8 kartu klip di Langkah 7');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 dengan 8 adegan tanpa scroll horizontal');

  // 4. 6 adegan: tab 3+3, pose 04 di akhir, pengingat karakter muncul.
  await page.evaluate(async () => { selectDuration(48); goToStep(6); await generateStoryboardFromScript(true); });
  const tabs6 = await tabRows();
  assert.equal(tabs6.length, 6, '6 tombol adegan');
  assert.equal(tabs6.filter(t => t.top === tabs6[0].top).length, 3, '6 adegan = 3 + 3');
  assert.ok(tabs6.every(t => t.w >= 44 && t.h >= 44), 'tombol 6 adegan minimal 44px');
  assert.equal((await posesOf()).at(-1), 4, '6 adegan: adegan terakhir pose 04 tersenyum ke kamera');
  assert.ok((await page.locator('#storyboard-summary').textContent()).includes('±48 detik'), 'ringkasan 6 adegan ±48 detik');
  await page.evaluate(() => goToStep(7));
  assert.deepEqual(await flowState(), { total: '144', count: '6', note: true }, 'Langkah 7: 6 scene, 144 kredit, pengingat daftarkan karakter');

  // 5. 4 adegan: pengingat karakter tidak muncul.
  await page.evaluate(async () => { selectDuration(30); goToStep(6); await generateStoryboardFromScript(true); goToStep(7); });
  assert.deepEqual(await flowState(), { total: '96', count: '4', note: false }, 'Langkah 7: 4 scene, 96 kredit, tanpa pengingat');

  // 6. 2 adegan: ritme 16 detik, 2 tombol, pose 02 lalu 04.
  await page.evaluate(async () => { selectDuration(15); goToStep(5); });
  assert.equal(await page.locator('[data-rhythm="cta"]').textContent(), '12-16d', 'ritme naskah 2 adegan');
  await page.evaluate(async () => { goToStep(6); await generateStoryboardFromScript(true); });
  assert.equal((await tabRows()).length, 2, '2 tombol adegan');
  assert.deepEqual(await posesOf(), [2, 4], '2 adegan memakai pose 02 lalu 04');
  assert.ok((await page.locator('#storyboard-summary').textContent()).includes('16 kredit Flow (360p x1)'), 'ringkasan 2 adegan 16 kredit (13y-1: 360p x1)');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 dengan 2 adegan tanpa scroll horizontal');

  // 7. Contoh dialog Scripta 2, 4, 6, 8 adegan, dua orang; tidak ada contoh 10 adegan.
  const samples = await page.evaluate(() => {
    const proj = getActiveProject();
    return [2, 4, 6, 8].map(count => {
      const { blocks, issues } = parseDuoScript(proj, duoSampleScript(proj, count));
      return { count, blocks: blocks.length, issues: issues.length, ok: blocks.every(lines => duoTiming(lines).status === 'ok') };
    });
  });
  assert.deepEqual(samples, [2, 4, 6, 8].map(count => ({ count, blocks: count, issues: 0, ok: true })), 'contoh dialog 2, 4, 6, 8 adegan pas');
  assert.deepEqual(await page.evaluate(() => Object.keys(DUO_SAMPLE_ORDERS)), ['2', '4', '6', '8'], 'tanpa contoh dialog 10 adegan');

  // 8. Proyek yang sempat menyimpan 10 adegan (80) dibuka sebagai 8 adegan; 15 tetap 2 adegan.
  await page.evaluate(async () => {
    const proj = getActiveProject();
    selectDuration(64);
    await generateStoryboardFromScript(true);
    proj.durationSec = 80;
    saveToStorage();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const migrated = await page.evaluate(() => {
    const proj = getActiveProject();
    goToStep(6);
    return { sec: proj.durationSec, scenes: sceneCountFor(proj), kept: proj.storyboard.length, intro: document.getElementById('storyboard-intro').textContent };
  });
  assert.deepEqual({ sec: migrated.sec, scenes: migrated.scenes, kept: migrated.kept }, { sec: 64, scenes: 8, kept: 8 }, 'durationSec 80 dibuka sebagai 8 adegan, storyboard tetap');
  assert.ok(!migrated.intro.includes('Susun ulang scene'), '8 adegan cocok, tanpa pesan Susun ulang');
  assert.equal(await page.locator('#duration-options .duration-card[aria-pressed="true"] strong').textContent(), '8 adegan', 'kartu 8 adegan terpilih');
  assert.deepEqual(await page.evaluate(() => [15, 80, 99, 30].map(sec => { const p = { durationSec: sec }; migrateDurationSec(p); return p.durationSec; })), [15, 64, 30, 30], '15 tetap 2 adegan, 80 jadi 8 adegan, kunci asing jadi 4 adegan');

  // 9. Backup dengan durationSec 80 juga dibaca 8 adegan.
  const fromBackup = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    raw.durationSec = 80;
    const back = readBackupProject(raw, 'uji-80');
    return { sec: back.durationSec, scenes: sceneCountFor(back), kept: back.storyboard.length };
  });
  assert.deepEqual(fromBackup, { sec: 64, scenes: 8, kept: 8 }, 'backup 10 adegan dibaca 8 adegan');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('Uji jumlah adegan lolos: kartu 2/4/6/8 (video jadi, klip, kredit), judul Langkah 5 sama dengan kartu, 8 adegan (naskah, storyboard, nomor 08, pose 04, tab 4+4, Langkah 7 192 kredit), 6 adegan (tab 3+3, pose 04, pengingat karakter), 4 adegan tanpa pengingat, 2 adegan (pose 02 dan 04), contoh dialog 2/4/6/8, migrasi proyek dan backup 10 adegan ke 8, 375px.');
} finally {
  await browser.close();
}
