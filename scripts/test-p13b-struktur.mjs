// Uji P13b bagian 2 (P8-3 di roadmap, analisis Aksara 7 Des 2026): struktur konversi naskah.
// Pemilih struktur (Bebas, 5 bagian, PAS), jenis hook, dan level awareness di Langkah 5;
// bagian per adegan terlihat di naskah dan storyboard untuk 2/4/6/8 adegan; panduan A/B
// di Langkah 7; backup. Bawaan Bebas, jadi prompt naskah lama tidak berubah.
// Tanpa API Key dan tanpa Flow. Butuh: npm run build.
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
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  // Sudut tetap supaya prompt bisa dibandingkan (acak memilih sudut berbeda tiap panggilan).
  const scriptPrompt = () => page.evaluate(() => scriptPromptsFor(getActiveProject(), false, scriptAngleById('masalah')).systemPrompt);
  const visibleTexts = selector => page.locator(selector).evaluateAll(els => els.filter(el => el.getClientRects().length).map(el => el.textContent.trim()));

  // ===== Bawaan Bebas: kartu Sudut cerita tetap, prompt naskah sama =====
  await page.evaluate(() => goToStep(5));
  const before = await scriptPrompt();
  assert.equal(await page.locator('#script-structure').inputValue(), 'bebas', 'struktur bawaan Bebas');
  assert.equal(await page.locator('#angle-card').isVisible(), true, 'Sudut cerita tampil saat Bebas');
  assert.equal(await page.locator('#structure-options').isVisible(), false, 'pilihan hook tersembunyi saat Bebas');
  assert.ok(before.includes('Sudut cerita wajib: Masalah dulu'), 'Bebas memakai sudut cerita');
  assert.equal(await page.locator('[data-scene-part]').count(), 0, 'tanpa label bagian saat Bebas');

  // Opsi hook dan awareness berketerangan Bahasa Indonesia, tanpa em dash.
  const hookOptions = await page.locator('#script-hook option').allTextContents();
  const awarenessOptions = await page.locator('#script-awareness option').allTextContents();
  assert.deepEqual(hookOptions.map(t => t.split(':')[0]), ['Pattern Interrupt', 'Problem', 'Curiosity Gap', 'Bold Claim', 'Relatable'], '5 jenis hook');
  assert.deepEqual(awarenessOptions.map(t => t.split(':')[0]), ['Unaware', 'Problem-aware', 'Solution-aware', 'Product-aware'], '4 level awareness');
  [...hookOptions, ...awarenessOptions].forEach(t => {
    assert.ok(/: \S/.test(t) && t.split(': ')[1].length > 8, `opsi "${t}" punya keterangan`);
    assert.ok(!t.includes('\u2014'), `opsi "${t}" tanpa em dash`);
  });

  // ===== 5 bagian + Curiosity Gap + Product-aware =====
  await page.locator('#script-structure').selectOption('lima');
  assert.equal(await page.locator('#angle-card').isVisible(), false, 'Sudut cerita disembunyikan saat terstruktur');
  assert.equal(await page.locator('#structure-options').isVisible(), true, 'pilihan hook tampil');
  await page.locator('#script-hook').selectOption('curiosity');
  await page.locator('#script-awareness').selectOption('product');
  assert.ok((await page.locator('#script-hook-desc').textContent()).includes('Jawabannya baru muncul'), 'keterangan hook tampil');
  assert.deepEqual(await visibleTexts('#structure-plan [data-structure-plan] .part-chip'), ['Hook', 'Problem', 'Solution', 'Proof + CTA'], 'rencana 4 adegan 5 bagian');
  let sys = await scriptPrompt();
  assert.ok(!sys.includes('Sudut cerita wajib'), 'sudut cerita tidak dipakai saat terstruktur');
  assert.ok(sys.includes('Struktur naskah wajib: 5 bagian'), 'struktur 5 bagian di prompt naskah');
  assert.ok(sys.includes('Paragraf 1 (adegan 1): Hook\n') && sys.includes('Paragraf 4 (adegan 4): Proof + CTA'), 'bagian per paragraf di prompt naskah');
  assert.ok(sys.includes('Jenis hook adegan 1: Curiosity Gap') && sys.includes('membuka celah penasaran'), 'pola Curiosity Gap untuk adegan 1');
  assert.ok(sys.includes('Product-aware') && sys.includes('alasan membeli sekarang'), 'level awareness di prompt naskah');
  assert.ok(sys.includes('DILARANG mengarang angka, testimoni'), 'aturan jujur untuk Proof');
  assert.ok(sys.includes('dibaca dalam 3 detik'), 'hook 3 detik');

  // Label bagian di daftar panjang dialog Langkah 5 (contoh Scripta 4 adegan).
  assert.deepEqual(await visibleTexts('#script-scene-timing [data-scene-part]'), ['Hook', 'Problem', 'Solution', 'Proof + CTA'], 'label bagian di naskah Langkah 5');
  assert.ok(await noHorizontalScroll(), 'Langkah 5 tanpa scroll horizontal di 375px');

  // ===== 2, 6, dan 8 adegan =====
  const plans = {};
  for (const sec of [15, 48, 64, 30]) {
    await page.evaluate(s => selectDuration(s), sec);
    plans[sec] = await visibleTexts('#structure-plan [data-structure-plan] .part-chip');
  }
  assert.deepEqual(plans[15], ['Hook + Problem', 'Solution + Proof + CTA'], '2 adegan');
  assert.equal(plans[48].length, 6, '6 adegan');
  assert.equal(plans[64].length, 8, '8 adegan');
  for (const sec of [15, 48, 64]) {
    assert.equal(plans[sec][0].startsWith('Hook'), true, `${sec}: dibuka Hook`);
    assert.equal(plans[sec].at(-1).endsWith('CTA'), true, `${sec}: ditutup CTA`);
    ['Problem', 'Solution', 'Proof'].forEach(part => assert.ok(plans[sec].some(t => t.includes(part)), `${sec}: memuat ${part}`));
  }

  // ===== Storyboard (tanpa API Key: susunan cadangan) membawa bagian per scene =====
  const sbQuery = await page.evaluate(() => storyboardPromptsFor(getActiveProject()).userQuery);
  assert.ok(sbQuery.includes('- Scene 1: Hook\n') && sbQuery.includes('- Scene 4: Proof + CTA'), 'penyusun storyboard diberi bagian per scene');
  await page.evaluate(() => goToStep(6));
  await page.evaluate(() => generateStoryboardFromScript(true));
  await page.waitForFunction(() => getActiveProject().storyboardStructure === 'lima');
  assert.deepEqual(await page.locator('.film-scene [data-scene-part]').allTextContents(), ['Hook', 'Problem', 'Solution', 'Proof + CTA'], 'storyboard menampilkan 4 bagian');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal di 375px');

  // ===== Langkah 7: panduan A/B menyebut struktur aktif =====
  await page.evaluate(() => goToStep(7));
  // 13y-3: Uji A/B ada di Setelah render (lanjutan).
  await page.locator('#after-render-adv > summary').click();
  assert.equal(await page.locator('#ab-guide').isVisible(), true, 'panduan A/B tampil');
  assert.equal(await page.locator('#ab-guide li').count(), 4, 'empat langkah A/B');
  const ab = await page.locator('#ab-current').textContent();
  assert.ok(ab.includes('Curiosity Gap') && ab.includes('Product-aware'), 'versi ini menyebut hook dan awareness');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 tanpa scroll horizontal di 375px');

  // ===== PAS =====
  await page.evaluate(() => goToStep(5));
  await page.locator('#script-structure').selectOption('pas');
  assert.deepEqual(await visibleTexts('#structure-plan [data-structure-plan] .part-chip'), ['Problem', 'Agitate', 'Solution', 'CTA'], 'rencana PAS 4 adegan');
  sys = await scriptPrompt();
  assert.ok(sys.includes('Struktur naskah wajib: PAS') && sys.includes('Agitate = pertajam akibat masalahnya'), 'PAS di prompt naskah');

  // ===== Dialog dua orang ikut struktur =====
  const duo = await page.evaluate(() => {
    const proj = getActiveProject();
    const copy = JSON.parse(JSON.stringify(proj));
    copy.cast = { ...(copy.cast || {}), mode: 'duo' };
    copy.character2 = copy.character2 || defaultCharacter2(copy);
    return isDuo(copy) ? duoScriptPromptsFor(copy, false, scriptAngleById('masalah')).systemPrompt : '';
  });
  assert.ok(duo.includes('Struktur naskah wajib: PAS') && duo.includes('- Adegan 2: Agitate'), 'dialog dua orang memakai struktur');
  assert.ok(!duo.includes('Sudut cerita wajib'), 'dialog dua orang tanpa sudut cerita saat terstruktur');

  // ===== Multi-format membawa struktur =====
  const multi = await page.evaluate(() => {
    const copy = projectForFormat(getActiveProject(), FORMAT_MODES[1].id);
    return scriptPromptsFor(copy, false, scriptAngleById('masalah')).systemPrompt.includes('Struktur naskah wajib: PAS');
  });
  assert.equal(multi, true, 'salinan multi-format membawa struktur');

  // ===== Backup =====
  const backup = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    const kept = readBackupProject(raw, 'proj-uji');
    const bad = readBackupProject({ ...raw, scriptStructure: 'constructor', hookType: 'x', awareness: 'y', storyboardStructure: 'constructor' }, 'proj-rusak');
    const old = { ...raw };
    ['scriptStructure', 'hookType', 'awareness', 'storyboardStructure'].forEach(key => delete old[key]);
    const lama = readBackupProject(old, 'proj-lama');
    return {
      kept: [kept.scriptStructure, kept.hookType, kept.awareness, kept.storyboardStructure],
      bad: [bad.scriptStructure, bad.hookType, bad.awareness, bad.storyboardStructure],
      lama: scriptStructureOf(lama).id
    };
  });
  assert.deepEqual(backup.kept, ['pas', 'curiosity', 'product', 'lima'], 'backup membawa struktur, hook, awareness, dan struktur storyboard');
  assert.deepEqual(backup.bad, [undefined, undefined, undefined, undefined], 'nilai rusak di backup dibuang');
  assert.equal(backup.lama, 'bebas', 'backup lama dibaca sebagai Bebas');

  // ===== Kembali ke Bebas: prompt naskah sama seperti semula, label hilang =====
  await page.locator('#script-structure').selectOption('bebas');
  assert.equal(await scriptPrompt(), before, 'prompt naskah Bebas sama seperti sebelum P13b');
  assert.equal(await page.locator('#angle-card').isVisible(), true, 'Sudut cerita tampil lagi');
  assert.equal(await page.locator('#script-scene-timing [data-scene-part]').count(), 0, 'label naskah hilang saat Bebas');
  await page.evaluate(() => { goToStep(6); return generateStoryboardFromScript(true); });
  await page.waitForFunction(() => getActiveProject().storyboardStructure === undefined);
  assert.equal(await page.locator('.film-scene [data-scene-part]').count(), 0, 'label storyboard hilang setelah disusun ulang tanpa struktur');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P13b struktur lolos: bawaan Bebas dan prompt lama utuh, 5 bagian/PAS, 5 jenis hook dan 4 awareness berketerangan, Curiosity Gap di adegan 1, Proof jujur, bagian per adegan 2/4/6/8 di naskah dan storyboard, dialog dua orang, multi-format, panduan A/B, backup, 375px.');
} finally {
  await browser.close();
}
