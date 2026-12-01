// Uji Langkah 6 (meja kerja Google Flow): prompt, progres tersimpan, ZIP, backup, layout 375px.
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const shotDir = process.argv[2] || 'mockups/flow-step6';
mkdirSync(shotDir, { recursive: true });
const url = pathToFileURL(resolve('dist/studio/index.html')).href;
const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });

function readZipEntries(buffer) {
  const entries = [];
  let pos = 0;
  while (buffer.readUInt32LE(pos) === 0x04034b50) {
    const method = buffer.readUInt16LE(pos + 8);
    const time = buffer.readUInt16LE(pos + 10);
    const date = buffer.readUInt16LE(pos + 12);
    const crc = buffer.readUInt32LE(pos + 14);
    const size = buffer.readUInt32LE(pos + 18);
    const nameLen = buffer.readUInt16LE(pos + 26);
    const name = buffer.toString('utf8', pos + 30, pos + 30 + nameLen);
    const start = pos + 30 + nameLen;
    entries.push({ name, method, time, date, crc, data: buffer.subarray(start, start + size) });
    pos = start + size;
  }
  assert.equal(buffer.readUInt32LE(buffer.length - 22), 0x06054b50, 'akhir ZIP valid');
  return entries;
}

try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, acceptDownloads: true });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);

  // Tanpa foto: tampil ajakan ke Langkah 2
  await page.evaluate(() => goToStep(6));
  assert.match(await page.locator('#flow-character-thumbs').innerText(), /Belum ada foto karakter/);
  assert.equal(await page.locator('#flow-scenes article').count(), 4, '4 kartu scene');
  assert.equal(await page.locator('#flow-open-link').getAttribute('href'), 'https://flow.google.com');

  // Prompt memuat @karakter, dialog, tanpa em dash
  const prompt = await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]));
  assert.ok(prompt.startsWith('@karakter_scripta, '), 'prompt diawali @karakter');
  assert.ok(prompt.includes('saying: "Jujur ya'), 'prompt memuat dialog');
  assert.ok(!prompt.includes('\u2014'), 'tanpa em dash');

  // Isi 4 foto contoh
  await page.evaluate(async () => {
    const proj = getActiveProject();
    const colors = ['#C9B8A0', '#A8B89C', '#B8A0A8', '#9CA8B8'];
    proj.character.images = POSE_DEFINITIONS.slice(0, 4).map((pose, i) => {
      const c = document.createElement('canvas'); c.width = 60; c.height = 80;
      const g = c.getContext('2d'); g.fillStyle = colors[i]; g.fillRect(0, 0, 60, 80);
      return { id: pose.id, label: pose.label, dataUrl: c.toDataURL('image/png') };
    });
    await replaceOwnerImages(imageOwner('project', proj.id), proj.character.images);
    saveToStorage();
    renderFlowWorkbench();
  });
  assert.equal(await page.locator('#flow-character-thumbs img').count(), 4, '4 thumbnail');

  // ZIP valid berisi 4 file
  const [zipDl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Unduh semua (ZIP)' }).click()]);
  assert.equal(zipDl.suggestedFilename(), 'karakter_scripta-foto-karakter.zip');
  const entries = readZipEntries(readFileSync(await zipDl.path()));
  const names = entries.map(entry => entry.name);
  assert.equal(entries.length, 4, 'ZIP berisi 4 foto');
  assert.ok(names.every(n => /^karakter_scripta-0\d-.+\.png$/.test(n)), `nama file ZIP: ${names}`);
  const sources = await page.evaluate(() => getActiveProject().character.images.map(img => img.dataUrl.split(',')[1]));
  entries.forEach((entry, i) => {
    assert.equal(entry.method, 0, `tanpa kompresi: ${entry.name}`);
    assert.equal(crc32(entry.data), entry.crc, `CRC cocok: ${entry.name}`);
    assert.ok(entry.data.equals(Buffer.from(sources[i], 'base64')), `isi foto utuh: ${entry.name}`);
    const year = 1980 + (entry.date >> 9);
    assert.ok(year >= 2024, `tanggal file masuk akal (${year}): ${entry.name}`);
  });
  assert.equal(await page.locator('#flow-setup-photos').isChecked(), true, 'unduh ZIP mencentang persiapan foto');

  // Salin scene 1 -> status disalin, scene 1 selesai -> scene 2 jadi berikutnya
  await page.getByRole('button', { name: 'Salin prompt scene 1' }).click();
  assert.match(await page.locator('#flow-scene-0').innerText(), /Prompt disalin/);
  await page.locator('#flow-scene-0 input[type=checkbox]').check();
  assert.match(await page.locator('#flow-scene-progress').innerText(), /1 dari 4/);
  assert.equal(await page.locator('#flow-scene-1').evaluate(el => el.classList.contains('is-next')), true);
  assert.equal(await page.locator('#mobile-next-label').innerText(), 'Ke scene 2');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'tanpa scroll horizontal 375px');
  await page.screenshot({ path: `${shotDir}/mobile-375-top.png` });
  await page.locator('#flow-scenes').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${shotDir}/mobile-375-scenes.png` });

  // Ganti nama karakter
  await page.locator('#flow-char-name').fill('Rani Kreator!');
  assert.equal(await page.evaluate(() => getActiveProject().flow.charName), 'rani_kreator');

  // Progres tetap setelah reload
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && getActiveProject().character.images.length === 4);
  await page.evaluate(() => goToStep(6));
  assert.match(await page.locator('#flow-scene-progress').innerText(), /1 dari 4/);
  assert.equal(await page.locator('#flow-char-name').inputValue(), 'rani_kreator');

  // Mode tanpa menu Karakter -> tanpa @
  await page.locator('#flow-no-char-menu').check();
  const promptNoChar = await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[1]));
  assert.ok(!promptNoChar.startsWith('@'), 'tanpa @ saat menu Karakter tidak dipakai');
  assert.equal(await page.locator('#flow-upload-guide').isVisible(), true);

  // Backup membawa status Flow
  const [backupDl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())]);
  const backupPath = await backupDl.path();
  await page.evaluate(() => { const p = getActiveProject(); p.flow = undefined; saveToStorage(); });
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: readFileSync(backupPath) });
  await page.waitForFunction(() => projects.length >= 2);
  const imported = await page.evaluate(() => projects.find(p => p.flow?.charName === 'rani_kreator') && true);
  assert.equal(imported, true, 'status Flow ikut impor backup');

  // "Ulangi progres klip" hanya mengulang klip, centang persiapan tetap
  await page.evaluate(() => goToStep(6));
  await page.evaluate(() => { ensureFlowState(getActiveProject()).setup.photos = true; saveToStorage(); renderFlowWorkbench(); });
  await page.getByRole('button', { name: 'Ulangi progres klip' }).click();
  assert.match(await page.locator('#flow-scene-progress').innerText(), /0 dari 4/);
  assert.equal(await page.locator('#flow-setup-photos').isChecked(), true, 'centang persiapan tidak ikut terhapus');
  assert.match(await page.locator('#flow-setup-progress').innerText(), /1 dari 4 selesai/);

  // Toast dibatasi 2 supaya tidak menutupi kartu di layar HP
  await page.evaluate(() => { for (let i = 0; i < 4; i++) showToast('Uji toast ' + i); });
  assert.equal(await page.locator('#toast-container > div').count(), 2, 'maksimal 2 toast di layar');
  await page.evaluate(() => { document.getElementById('toast-container').innerHTML = ''; });

  // Desktop
  const desk = await browser.newContext({ viewport: { width: 1360, height: 900 } });
  await pasangLisensiUji(desk);
  const dp = await desk.newPage();
  dp.on('pageerror', e => errors.push(e.message));
  await dp.goto(url, { waitUntil: 'domcontentloaded' });
  await dp.waitForFunction(() => imageDb && projects.length === 1);
  await dp.evaluate(() => goToStep(6));
  await dp.waitForTimeout(300);
  await dp.screenshot({ path: `${shotDir}/desktop-1360.png`, fullPage: true });
  await desk.close();

  assert.deepEqual(errors, []);
  console.log('Flow smoke lulus: prompt @karakter + dialog, ZIP 4 foto (CRC + tanggal + isi utuh), progres tersimpan, ulangi klip menjaga persiapan, backup, 375px, desktop.');
} finally {
  await browser.close();
}
