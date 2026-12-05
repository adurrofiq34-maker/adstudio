// Uji v1.6.0 (5 Des 2026): jumlah adegan 4, 6, 8, 10. Kartu menampilkan klip, kredit
// Flow, dan perkiraan video jadi; tab adegan HP 6 = 3+3 dan 10 = 5+5 (min 44px);
// contoh dialog Scripta 6 dan 10 adegan; proyek dan backup lama 15 detik dibaca
// sebagai 4 adegan dengan storyboard lama tetap tersimpan. Butuh: npm run build.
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
  const context = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  // 1. Kartu jumlah adegan: 4 pilihan, kredit Flow dan perkiraan video jadi di semua kartu.
  await page.evaluate(() => goToStep(3));
  const cards = await page.locator('#duration-options .duration-card').evaluateAll(list => list.map(card => ({
    title: card.querySelector('strong').textContent,
    text: card.textContent.replace(/\s+/g, ' ')
  })));
  assert.deepEqual(cards.map(c => c.title), ['4 adegan', '6 adegan', '8 adegan', '10 adegan'], '4 pilihan jumlah adegan, tanpa 2 adegan');
  const expected = [[4, 30, 96], [6, 45, 144], [8, 60, 192], [10, 75, 240]];
  cards.forEach((card, i) => {
    const [scenes, video, credit] = expected[i];
    assert.ok(card.text.includes(`±${video} detik`), `${scenes} adegan: perkiraan video jadi ±${video} detik`);
    assert.ok(card.text.includes(`${scenes} klip Flow, ± ${credit} kredit`), `${scenes} adegan: ${credit} kredit Flow`);
  });
  assert.ok(cards[3].text.includes('2,5 kali lipat'), '10 adegan memberi catatan kredit 2,5 kali');
  assert.ok(!cards.some(c => c.text.includes('15 detik')), 'tidak ada label 15 detik');
  const words = await page.evaluate(() => DURATION_OPTIONS.map(opt => opt.words));
  assert.deepEqual(words, ['70 sampai 85', '100 sampai 120', '130 sampai 155', '165 sampai 195'], 'target kata sesuai rencana 1.6');
  const cardBoxes = await page.locator('#duration-options .duration-card').evaluateAll(list => list.map(el => el.getBoundingClientRect().height));
  assert.ok(cardBoxes.every(h => h >= 44), 'kartu durasi minimal 44px');
  assert.ok(await noHorizontalScroll(), 'Langkah 3 tanpa scroll horizontal di 375px');

  // 2. 10 adegan: naskah, storyboard, tab HP 5+5, nomor 10, kredit Langkah 6.
  await page.locator('#duration-options .duration-card', { hasText: '10 adegan' }).click();
  assert.equal(await page.evaluate(() => sceneCountFor(getActiveProject())), 10, 'pilih 10 adegan');
  await page.evaluate(() => goToStep(4));
  assert.equal(await page.locator('[data-rhythm="cta"]').textContent(), '73-80d', 'ritme naskah sampai 80 detik');
  const scriptPrompt = await page.evaluate(() => scriptPromptsFor(getActiveProject()).systemPrompt);
  assert.ok(scriptPrompt.includes('80 detik') && scriptPrompt.includes('10 paragraf untuk 10 scene') && scriptPrompt.includes('165 sampai 195'), 'penulis naskah diminta 10 paragraf');
  await page.evaluate(() => { goToStep(5); return generateStoryboardFromScript(true); });
  assert.equal(await page.locator('#storyboard-film-sheet .film-scene').count(), 10, '10 adegan di storyboard');
  const fallback = await page.evaluate(() => {
    const proj = getActiveProject();
    return { repeated: proj.storyboard.filter(scene => scene.dialogue === proj.script.trim()).length, first: proj.storyboard[0].dialogue };
  });
  assert.equal(fallback.repeated, 0, 'tanpa API Key, adegan cadangan tidak mengulang seluruh naskah');
  assert.ok(fallback.first.startsWith('Jujur ya') && fallback.first.endsWith('posting apa.'), 'adegan 1 berisi kalimat pertama naskah');
  assert.equal(await page.locator('#storyboard-film-sheet .film-scene-number strong').last().textContent(), '10', 'nomor adegan ke-10 ditulis 10, bukan 010');
  const lastPose = await page.evaluate(() => {
    const proj = getActiveProject();
    return proj.storyboard[9].visualPrompt.includes(resolvePose(POSE_DEFINITIONS[3], proj).promptSuffix);
  });
  assert.ok(lastPose, 'adegan terakhir memakai pose 04 tersenyum ke kamera');
  const tabs10 = await page.locator('#storyboard-scene-tabs .scene-tab').evaluateAll(list => list.map(el => {
    const r = el.getBoundingClientRect();
    return { text: el.textContent, top: Math.round(r.top), w: r.width, h: r.height };
  }));
  assert.equal(tabs10.length, 10, '10 tombol adegan di HP');
  assert.equal(tabs10[9].text, '10', 'tombol terakhir bertulisan 10');
  assert.equal(new Set(tabs10.map(t => t.top)).size, 2, '10 tombol dalam 2 baris');
  assert.equal(tabs10.filter(t => t.top === tabs10[0].top).length, 5, '10 adegan = 5 + 5');
  assert.ok(tabs10.every(t => t.w >= 44 && t.h >= 44), 'tiap tombol adegan minimal 44px');
  const summary = await page.locator('#storyboard-summary').textContent();
  assert.ok(summary.includes('±75 detik') && summary.includes('240 kredit Flow'), 'ringkasan storyboard: video jadi dan kredit');
  assert.ok(await noHorizontalScroll(), 'Langkah 5 dengan 10 adegan tanpa scroll horizontal');
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(9).click();
  assert.ok(await page.locator('#storyboard-film-sheet .film-scene').nth(9).isVisible(), 'adegan 10 tampil setelah tombolnya diklik');
  await page.evaluate(() => goToStep(6));
  const credit10 = await page.evaluate(() => ({
    total: document.querySelector('[data-flow-credit-total]').textContent,
    count: document.querySelector('[data-flow-scene-count]').textContent,
    note: !document.getElementById('flow-long-character-note').classList.contains('hidden')
  }));
  assert.deepEqual(credit10, { total: '240', count: '10', note: true }, 'Langkah 6: 10 scene, 240 kredit, pengingat daftarkan karakter');
  assert.equal(await page.locator('#flow-scenes article.flow-scene').count(), 10, '10 kartu klip di Langkah 6');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 dengan 10 adegan tanpa scroll horizontal');

  // 3. 6 adegan: tab HP 3+3.
  await page.evaluate(async () => { selectDuration(48); goToStep(5); await generateStoryboardFromScript(true); });
  const tabs6 = await page.locator('#storyboard-scene-tabs .scene-tab').evaluateAll(list => list.map(el => {
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), w: r.width, h: r.height };
  }));
  assert.equal(tabs6.length, 6, '6 tombol adegan');
  assert.equal(tabs6.filter(t => t.top === tabs6[0].top).length, 3, '6 adegan = 3 + 3');
  assert.ok(tabs6.every(t => t.w >= 44 && t.h >= 44), 'tombol 6 adegan minimal 44px');
  assert.ok((await page.locator('#storyboard-summary').textContent()).includes('±45 detik'), 'ringkasan 6 adegan ±45 detik');

  // 4. Contoh dialog Scripta 6 dan 10 adegan, dua orang.
  const samples = await page.evaluate(() => {
    const proj = getActiveProject();
    return [6, 10].map(count => {
      const { blocks, issues } = parseDuoScript(proj, duoSampleScript(proj, count));
      return { count, blocks: blocks.length, issues: issues.length, ok: blocks.every(lines => duoTiming(lines).status === 'ok') };
    });
  });
  assert.deepEqual(samples, [{ count: 6, blocks: 6, issues: 0, ok: true }, { count: 10, blocks: 10, issues: 0, ok: true }], 'contoh dialog 6 dan 10 adegan pas');

  // 5. Proyek lama 15 detik: dibaca 4 adegan, storyboard 2 adegannya tetap ada.
  await page.evaluate(() => {
    const proj = getActiveProject();
    selectDuration(30);
    proj.durationSec = 15;
    proj.storyboard = proj.storyboard.slice(0, 2);
    saveToStorage();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const migrated = await page.evaluate(() => {
    const proj = getActiveProject();
    goToStep(5);
    return {
      sec: proj.durationSec,
      scenes: sceneCountFor(proj),
      kept: proj.storyboard.length,
      intro: document.getElementById('storyboard-intro').textContent
    };
  });
  assert.equal(migrated.sec, 30, 'durationSec 15 pindah ke 30');
  assert.equal(migrated.scenes, 4, 'proyek 15 detik dibaca 4 adegan');
  assert.equal(migrated.kept, 2, 'storyboard 2 adegan lama tetap tersimpan');
  assert.ok(migrated.intro.includes('Susun ulang scene'), 'pesan Susun ulang scene tampil');
  assert.equal(await page.locator('#storyboard-film-sheet .film-scene').count(), 2, 'kedua adegan lama tetap tampil');
  assert.equal(await page.locator('#storyboard-film-sheet .film-copy').count(), 2, 'adegan lama tetap bisa disalin');
  assert.equal(await page.locator('#duration-options .duration-card[aria-pressed="true"] strong').textContent(), '4 adegan', 'kartu 4 adegan terpilih');

  // 6. Backup lama dengan durationSec 15 juga dibaca 4 adegan.
  const fromBackup = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    raw.durationSec = 15;
    const back = readBackupProject(raw, 'uji-15');
    return { sec: back.durationSec, scenes: sceneCountFor(back), kept: back.storyboard.length };
  });
  assert.deepEqual(fromBackup, { sec: 30, scenes: 4, kept: 2 }, 'backup 15 detik dibaca 4 adegan, storyboard lama tetap');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('Uji jumlah adegan lolos: kartu 4/6/8/10 (video jadi, klip, kredit, catatan 2,5x), 10 adegan (naskah, storyboard, nomor 10, tab 5+5, Langkah 6 240 kredit), 6 adegan (tab 3+3), contoh dialog 6 dan 10, migrasi proyek dan backup 15 detik, 375px.');
} finally {
  await browser.close();
}
