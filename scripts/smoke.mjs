import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di 375px');
  assert.equal(await page.locator('#mobile-sticky-bar').isVisible(), true);
  for (let step = 1; step <= 6; step++) {
    await page.evaluate(step => goToStep(step), step);
    assert.equal(await page.locator(`#step-${step}`).isVisible(), true, `Langkah ${step}`);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `scroll horizontal di Langkah ${step}`);
  }
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 4;
    canvas.getContext('2d').fillRect(0, 0, 4, 4);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  await page.evaluate(() => { goToStep(2); setCharacterMode('manual'); });
  assert.equal(await page.locator('#manual-upload-note').isVisible(), true, 'panduan mode manual tampil');
  assert.equal(await page.locator('#manual-prompt-list > div').count(), 4, '4 prompt pose manual');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di mode manual');
  const { prompts, sheet } = await page.evaluate(() => ({ prompts: buildManualPosePrompts(), sheet: document.getElementById('character-sheet-text').value.trim() }));
  assert.ok(sheet && prompts[0].includes(sheet), 'prompt 01 memuat character sheet');
  assert.ok(prompts.slice(1).every(p => p.startsWith('Using the exact same person')), 'prompt 02-04 menjaga wajah');
  for (let pose = 0; pose < 4; pose++) {
    await page.locator(`#manual-pose-${pose}`).setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
    await page.waitForFunction(expected => getActiveProject().character.images.length === expected, pose + 1);
  }
  assert.equal(await page.evaluate(() => localStorage.getItem('svr_projects_v1').includes('data:image')), false);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && getActiveProject().character.images.length === 4);
  assert.equal(await page.locator('#character-poses-grid img').count(), 4);
  const download = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())]).then(([item]) => item);
  const backup = JSON.parse(await (await import('node:fs/promises')).readFile(await download.path(), 'utf8'));
  assert.equal(backup.projects[0].character.images.length, 4);
  assert.ok(backup.projects[0].character.images[0].dataUrl.startsWith('data:image/'));
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await page.waitForFunction(() => projects.length === 2);
  assert.equal(await page.evaluate(() => getActiveProject().character.images.length), 4);
  await page.evaluate(() => saveCurrentCharacterToLibrary());
  assert.equal(await page.evaluate(() => characterLibrary[0].character.images.length), 4);
  await page.evaluate(() => duplicateProject(activeProjectId));
  await page.waitForFunction(() => projects.length === 3);
  assert.equal(await page.evaluate(() => getActiveProject().character.images.length), 4);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && characterLibrary[0]?.character.images.length === 4);
  assert.equal(await page.evaluate(() => getActiveProject().character.images.length), 4);

  const migrationContext = await browser.newContext();
  const migrationPage = await migrationContext.newPage();
  await migrationPage.goto(pathToFileURL(resolve('dist/index.html')).href, { waitUntil: 'domcontentloaded' });
  await migrationPage.waitForFunction(() => imageDb && projects.length === 1);
  await migrationPage.evaluate(oldBackup => {
    localStorage.setItem('svr_projects_v1', JSON.stringify([oldBackup.projects[0]]));
    localStorage.setItem('svr_active_project_id_v1', oldBackup.projects[0].id);
  }, backup);
  await migrationPage.reload({ waitUntil: 'domcontentloaded' });
  await migrationPage.waitForFunction(() => imageDb && getActiveProject().character.images.length === 4);
  assert.equal(await migrationPage.evaluate(() => localStorage.getItem('svr_projects_v1').includes('data:image')), false);
  await migrationContext.close();
  assert.deepEqual(errors, []);
  console.log('Smoke test lulus: 375px, Langkah 1–6, IndexedDB, reload, perpustakaan, duplikasi, backup, migrasi.');
} finally {
  await browser.close();
}
