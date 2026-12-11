// Uji P13c bagian 2 (P8-5 di roadmap): Finishing dan QC di Langkah 7.
// Gabungkan klip dipindah ke tepat setelah scene (opsi A), isinya utuh. Bagian Finishing:
// color match (suhu warna dulu), 6 artifact dengan cek 0.5x dan cara menutupi, export
// sesuai rasio 30fps, QC 7 poin yang bisa dicentang per proyek. Handoff Flow dan A/B tetap.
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
  const texts = selector => page.locator(selector).allTextContents();

  await page.evaluate(() => { goToStep(7); document.getElementById('after-render-adv').open = true; document.querySelectorAll('#step-7 details.r7-fold').forEach(d => { d.open = true; }); });

  // ===== Urutan opsi A, handoff Flow dan A/B tetap ada =====
  const ids = ['flow-setup-title', 'flow-scenes', 'merge-panel', 'audio-panel', 'finishing-panel', 'caption-panel', 'ab-guide'];
  const ordered = await page.evaluate(list => list.map(id => document.getElementById(id))
    .every((el, i, all) => el && (i === 0 || (all[i - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) > 0)), ids);
  assert.equal(ordered, true, 'urutan Persiapan, scene, Gabungkan, Audio, Finishing, Caption, A/B');
  const merge = await page.locator('#merge-panel').textContent();
  assert.ok(merge.includes('Gabungkan semua klip') && merge.includes('Dibuat dengan AI') && merge.includes('Unduh prompt saja (.txt)') && merge.includes('Salin semua prompt'), 'isi Gabungkan utuh');
  assert.equal(await page.locator('#merge-panel li').count(), 5, 'lima langkah Gabungkan tetap');
  assert.equal(await page.locator('#ab-guide li').count(), 4, 'panduan A/B tetap');
  assert.equal(await page.locator('#flow-setup-photos').count(), 1, 'persiapan Flow tetap');

  // ===== Color match: suhu warna dulu =====
  const color = await texts('#finish-color .audio-layer-text > strong');
  assert.equal(color.length, 4, 'empat langkah warna');
  assert.ok(color[0].includes('Suhu warna dulu'), 'suhu warna di urutan pertama');
  assert.ok((await page.locator('#finish-color li').first().textContent()).includes('kuning atau biru'), 'samakan kuning atau biru');

  // ===== 6 artifact dengan cara menutupi =====
  const artifacts = (await texts('#finish-artifacts .audio-layer-text > strong')).map(t => t.replace(/^\d+\. /, ''));
  assert.deepEqual(artifacts, ['Flicker', 'Warping', 'Texture Melting', 'Lipsync Drift', 'Ghosting', 'Inconsistent Light'], '6 artifact');
  assert.equal(await page.locator('#finish-artifacts .finish-cover').count(), 6, 'tiap artifact punya cara menutupi');
  const coverText = (await texts('#finish-artifacts .finish-cover')).join(' ');
  ['Crop', 'cutaway', 'teks di layar', 'Percepat'].forEach(word => assert.ok(coverText.toLowerCase().includes(word.toLowerCase()), `cara menutupi memuat ${word}`));
  assert.ok((await page.locator('#finishing-panel').textContent()).includes('0.5x'), 'cek di kecepatan 0.5x');

  // ===== Export sesuai rasio =====
  assert.ok((await page.locator('#finish-export').textContent()).includes('Export 1080x1920, 9:16, 30fps'), 'export vertikal');
  await page.evaluate(() => { getActiveProject().aspectRatio = '16:9'; renderFlowWorkbench(); });
  assert.ok((await page.locator('#finish-export').textContent()).includes('Export 1920x1080, 16:9, 30fps'), 'export lanskap ikut rasio');
  await page.evaluate(() => { getActiveProject().aspectRatio = '9:16'; renderFlowWorkbench(); });

  // ===== QC 7 poin bisa dicentang per proyek =====
  const qc = (await texts('#finish-qc .audio-layer-text > strong')).map(t => t.replace(/^\d+\. /, ''));
  assert.deepEqual(qc, ['Warna seragam', 'Tidak ada bagian rusak', 'Lipsync pas', 'Suara jelas', 'Ukuran sesuai platform', '3 detik pertama menarik', 'CTA jelas'], 'QC 7 poin');
  assert.equal(await page.locator('[data-finish-progress="qc"]').textContent(), '0 dari 7 selesai');
  assert.equal(await page.locator('#finish-qc-done').isVisible(), false, 'pesan selesai tersembunyi');
  for (const id of ['warna', 'rusak', 'lipsync', 'suara', 'ukuran', 'hook', 'cta']) {
    await page.locator(`label[for="finish-qc-${id}"]`).click();
  }
  assert.equal(await page.locator('[data-finish-progress="qc"]').textContent(), '7 dari 7 selesai', 'semua 7 poin tercentang');
  assert.equal(await page.locator('#finish-qc-done').isVisible(), true, 'pesan siap unggah tampil');
  await page.locator('label[for="finish-color-suhu"]').click();
  await page.locator('label[for="finish-artifacts-melting"]').click();
  await page.locator('label[for="finish-export-spec"]').click();
  assert.equal(await page.locator('[data-finish-progress="artifacts"]').textContent(), '1 dari 6 selesai');
  assert.equal(await noHorizontalScroll(), true, 'Langkah 7 tanpa scroll horizontal di 375px');
  const panelText = await page.locator('#finishing-panel').textContent();
  assert.ok(!panelText.includes('\u2014'), 'tanpa em dash');

  // Duplikat (misalnya versi B uji A/B) mulai dengan checklist kosong, sumbernya tetap.
  const sourceId = await page.evaluate(() => getActiveProject().id);
  await page.evaluate(async id => { await duplicateProject(id); }, sourceId);
  await page.waitForFunction(() => projects.length === 2);
  const states = await page.evaluate(id => ({
    copy: ensureFinishingState(getActiveProject()),
    source: ensureFinishingState(projects.find(p => p.id === id))
  }), sourceId);
  assert.ok(Object.values(states.copy).every(group => Object.values(group).every(v => v === false)), 'salinan mulai dengan checklist kosong');
  assert.ok(Object.values(states.source.qc).every(Boolean), 'proyek sumber tetap tercentang');

  // ===== Reload dan backup =====
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 2);
  const saved = await page.evaluate(() => projects.map(p => ensureFinishingState(p)).find(f => Object.values(f.qc).every(Boolean)));
  assert.ok(saved, 'QC 7 poin tersimpan setelah reload');
  assert.equal(saved.color.suhu, true, 'langkah warna tersimpan');
  assert.equal(saved.artifacts.melting, true, 'artifact tersimpan');
  assert.equal(saved.export.spec, true, 'export tersimpan');
  const restored = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(projects.find(p => Object.values(ensureFinishingState(p).qc).every(Boolean))));
    raw.finishing.qc.cta = 'ya';
    raw.finishing.qc.palsu = true;
    raw.finishing.artifacts = ['bukan objek'];
    return readBackupProject(raw, 'uji').finishing;
  });
  assert.equal(restored.qc.cta, false, 'nilai aneh jadi false');
  assert.ok(!('palsu' in restored.qc), 'kunci tak dikenal dibuang');
  assert.ok(Object.values(restored.artifacts).every(v => v === false), 'grup rusak jadi kosong');
  assert.equal(restored.qc.warna, true, 'QC ikut backup');
  assert.equal(restored.audio.dialog, false, 'audio tetap ada di backup');

  assert.deepEqual(errors, [], 'tanpa error JavaScript');
  console.log('test-p13c-finishing: semua lulus');
} finally {
  await browser.close();
}
