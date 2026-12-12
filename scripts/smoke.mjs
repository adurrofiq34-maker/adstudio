import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { buatKode, pasangLisensiUji } from './lisensi.mjs';
import { bukaAturAdegan, bukaLanjutan } from './grup-v4.mjs';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, acceptDownloads: true });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  const remoteFonts = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(request.url())) remoteFonts.push(request.url());
  });
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  assert.ok(existsSync(resolve('dist/fonts/fraunces-latin.woff2')), 'Fraunces ikut hasil build');
  assert.ok(existsSync(resolve('dist/fonts/plus-jakarta-sans-latin.woff2')), 'Plus Jakarta Sans ikut hasil build');
  assert.ok(!/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(readFileSync(resolve('dist/_headers'), 'utf8')), 'CSP tanpa Google Fonts');
  const fontSiap = await page.evaluate(async () => {
    await Promise.all([document.fonts.load('700 24px Fraunces'), document.fonts.load('400 16px "Plus Jakarta Sans"')]);
    return { fraunces: [...document.fonts].some(font => font.family === 'Fraunces' && font.status === 'loaded'), jakarta: [...document.fonts].some(font => font.family === 'Plus Jakarta Sans' && font.status === 'loaded') };
  });
  assert.deepEqual(fontSiap, { fraunces: true, jakarta: true }, 'fonta lokal termuat');
  assert.deepEqual(remoteFonts, [], 'tidak ada permintaan ke Google Fonts');
  await page.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di 375px');
  assert.equal(await page.locator('#mobile-sticky-bar').isVisible(), true);
  for (const step of [1, 2, 3, 5, 6, 7]) {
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
  // 13ab-2: tanpa mode Unggah manual. Petak acuan gerak selalu bisa diunggah dari lipatan Cara lanjutan.
  await page.evaluate(() => { goToStep(2); document.getElementById('char-result-adv').open = true; });
  assert.equal(await page.locator('input[name="character-mode"]').count(), 0, 'pilihan mode manual/Gemini sudah dibuang');
  assert.equal(await page.locator('#manual-prompt-list').count(), 0, '4 prompt pose manual sudah dibuang');
  assert.equal(await page.locator('#generate-character-wrap').isHidden(), true, 'tombol buat pose tersembunyi tanpa Gemini Key');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di acuan gerak');
  const { prompts, sheet } = await page.evaluate(() => ({ prompts: buildPosePrompts(), sheet: document.getElementById('character-sheet-text').value.trim() }));
  assert.ok(sheet && prompts[0].includes(sheet), 'prompt 01 memuat character sheet');
  assert.ok(prompts.slice(1).every(p => p.startsWith('Keep the exact same person')), 'prompt 02-04 menjaga wajah');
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

  // Bantuan, privasi, versi
  assert.equal(await page.locator('#app-version-label').textContent(), 'Versi 1.32.0');
  await page.evaluate(() => { apiSettings.deepseek = 'sk-rahasia-uji-123'; apiSettings.gemini = 'AIza-rahasia-uji'; });
  const mailto = await page.evaluate(() => buildSupportMailto());
  const mailBody = decodeURIComponent(mailto);
  assert.ok(mailto.startsWith('mailto:contact@stackdevv.com?subject='), 'mailto ke contact@stackdevv.com');
  assert.ok(mailBody.includes('Versi aplikasi: 1.32.0') && mailBody.includes('Browser/perangkat: Chrome'), 'info teknis di email');
  assert.ok(!mailBody.includes('rahasia'), 'API Key tidak ikut di email bantuan');
  await page.evaluate(() => { apiSettings.deepseek = ''; apiSettings.gemini = ''; });
  await page.locator('footer').scrollIntoViewIfNeeded();
  assert.equal(await page.locator('#support-mailto').isVisible(), true);
  assert.equal(await page.locator('#whats-new-dot').isVisible(), true, 'penanda versi baru tampil sebelum dibaca');
  await page.locator('#whats-new-link').click();
  assert.equal(await page.locator('#whats-new-modal').isVisible(), true, 'catatan pembaruan terbuka');
  assert.equal(await page.locator('#whats-new-modal li').count(), 10, 'daftar pembaruan tampil: 5 poin 1.32.0 + 5 poin 1.31.0');
  assert.equal(await page.locator('#whats-new-dot').isHidden(), true, 'penanda hilang setelah dibaca');
  assert.equal(await page.evaluate(() => localStorage.getItem('svr_seen_version_v1')), '1.32.0', 'versi yang dilihat tersimpan');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#whats-new-modal').isHidden(), true, 'Escape menutup catatan pembaruan');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'whats-new-link', 'fokus kembali ke tautan pembaruan');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && getActiveProject());
  assert.equal(await page.locator('#whats-new-dot').isHidden(), true, 'penanda tetap hilang setelah muat ulang');
  await page.evaluate(() => { localStorage.setItem('svr_seen_version_v1', '1.1.1'); updateWhatsNewIndicator(); });
  assert.equal(await page.locator('#whats-new-dot').isVisible(), true, 'versi lama menampilkan penanda');
  await page.evaluate(() => { localStorage.setItem('svr_seen_version_v1', '1.3.0'); updateWhatsNewIndicator(); });
  await page.getByRole('button', { name: 'Privasi & ketentuan' }).click();
  assert.equal(await page.locator('#legal-modal').isVisible(), true, 'modal privasi terbuka');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di modal privasi');
  for (let index = 0; index < 20; index++) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.getElementById('legal-modal').contains(document.activeElement)), true, 'Tab tetap di modal privasi');
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#legal-modal').isHidden(), true, 'modal privasi tertutup dengan Escape');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-controls')), 'legal-modal', 'fokus kembali ke tombol privasi');

  await page.evaluate(() => openApiSettings());
  for (let index = 0; index < 20; index++) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.getElementById('api-settings-modal').contains(document.activeElement)), true, 'Tab tetap di pengaturan API');
  }
  await page.evaluate(() => openApiGuide());
  for (let index = 0; index < 20; index++) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.getElementById('api-guide-modal').contains(document.activeElement)), true, 'Tab tetap di panduan API');
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#api-guide-modal').isHidden(), true, 'Escape menutup panduan paling atas');
  assert.equal(await page.locator('#api-settings-modal').isVisible(), true, 'pengaturan di bawah panduan tetap terbuka');
  assert.equal(await page.evaluate(() => document.getElementById('api-settings-modal').contains(document.activeElement)), true, 'fokus kembali ke pengaturan');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#api-settings-modal').isHidden(), true, 'Escape menutup pengaturan');

  await page.evaluate(() => { goToStep(2); toggleCharacterLibraryModal(); });
  for (let index = 0; index < 20; index++) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.getElementById('char-library-modal').contains(document.activeElement)), true, 'Tab tetap di perpustakaan karakter');
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#char-library-modal').isHidden(), true, 'Escape menutup perpustakaan');
  await page.evaluate(() => toggleProjectsDrawer());
  for (let index = 0; index < 20; index++) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.getElementById('projects-drawer').contains(document.activeElement)), true, 'Tab tetap di panel proyek');
  }
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#projects-drawer').isHidden(), true, 'Escape menutup panel proyek');

  // Pengingat backup: muncul bila lama tidak backup, hilang setelah ekspor
  await page.evaluate(() => { localStorage.setItem('svr_backup_meta_v1', JSON.stringify({ firstSeenAt: Date.now() - 10 * 86400000 })); updateBackupReminder(); });
  assert.equal(await page.locator('#backup-reminder').isVisible(), true, 'pengingat backup tampil');
  await Promise.all([page.waitForEvent('download'), page.locator('#backup-reminder button', { hasText: 'Ekspor backup' }).click()]);
  assert.equal(await page.locator('#backup-reminder').isHidden(), true, 'pengingat hilang setelah ekspor');

  // Batas waktu: jaringan menggantung harus berakhir dengan pesan ramah
  await page.route('https://api.deepseek.com/**', () => {});
  const timeoutMessage = await page.evaluate(async () => {
    try { await fetchWithBackoff('https://api.deepseek.com/chat/completions', { method: 'POST' }, 3, 300); return 'tidak timeout'; }
    catch (err) { return apiErrorMessage(err); }
  });
  assert.equal(timeoutMessage, await page.evaluate(() => API_MESSAGES.timeout));
  await page.unroute('https://api.deepseek.com/**');

  // Jawaban AI rusak harus memberi petunjuk dan menjaga storyboard sebelumnya.
  const previousStoryboard = await page.evaluate(() => {
    const project = getActiveProject();
    project.script = 'Naskah contoh yang tetap tersimpan.';
    project.storyboard = [1, 2, 3, 4].map(sceneNumber => ({ sceneNumber, duration: '00:00 - 00:08', visualPrompt: `Previous visual ${sceneNumber}`, dialogue: `Dialog ${sceneNumber}`, onScreenText: `Teks ${sceneNumber}`, cameraNotes: `Catatan ${sceneNumber}` }));
    apiSettings.deepseek = 'kunci-uji-lokal';
    apiSettings.textProvider = 'deepseek';
    saveToStorage();
    renderStoryboard();
    goToStep(6);
    return JSON.stringify(project.storyboard);
  });
  await page.route('https://api.deepseek.com/chat/completions', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: 'bukan JSON valid' } }] }) }));
  await page.evaluate(() => generateStoryboardFromScript(true));
  assert.equal(await page.locator('#toast-container').getByText('Jawaban AI terpotong atau tidak sesuai format.', { exact: false }).isVisible(), true, 'pesan jawaban AI rusak tampil');
  assert.equal(await page.evaluate(() => JSON.stringify(getActiveProject().storyboard)), previousStoryboard, 'storyboard lama tetap tersimpan');
  assert.equal(await page.getByRole('textbox', { name: 'Prompt visual scene 1' }).inputValue(), 'Previous visual 1', 'storyboard lama tetap terlihat');
  await page.unroute('https://api.deepseek.com/chat/completions');
  await page.route('https://api.deepseek.com/chat/completions', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{rusak' }));
  const invalidBodyMessage = await page.evaluate(async () => {
    try { await fetchWithBackoff('https://api.deepseek.com/chat/completions', { method: 'POST' }); return 'tidak gagal'; }
    catch (err) { return apiErrorMessage(err); }
  });
  assert.equal(invalidBodyMessage, await page.evaluate(() => API_MESSAGES.badOutput), 'respons JSON rusak memakai pesan yang sama');
  await page.unroute('https://api.deepseek.com/chat/completions');

  // v1.4: foto produk, preset karakter, format, gambar scene (v1.6: jumlah adegan 2/4/6/8, diuji lewat 6 adegan)
  await page.evaluate(() => { apiSettings.deepseek = ''; apiSettings.gemini = ''; goToStep(1); });
  assert.equal(await page.locator('#product-photos-grid .product-slot').count(), 4, '4 slot foto produk (depan, belakang, tutup, tulisan label)');
  await page.locator('#product-photo-0').setInputFiles({ name: 'produk.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(() => getActiveProject().productImages?.length === 1);
  assert.equal(await page.locator('#product-photos-grid img').count(), 1, 'foto produk tampil');
  assert.equal(await page.evaluate(() => localStorage.getItem('svr_projects_v1').includes('data:image')), false, 'foto produk tidak masuk localStorage');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di slot foto produk');

  await page.evaluate(() => { goToStep(2); applyCharacterPreset('ibu-muda'); });
  assert.equal(await page.locator('#char-hair').inputValue(), 'Hijab instan warna krem', 'preset mengisi kolom');
  assert.ok((await page.locator('#character-sheet-text').inputValue()).includes('a cream slip-on hijab'), 'preset memperbarui character sheet dalam bahasa Inggris');

  await page.evaluate(() => goToStep(3));
  assert.equal(await page.locator('#formats-container .format-card').count(), 24, '24 format konten');
  assert.equal(await page.locator('#formats-container .format-num').last().textContent(), '24', 'nomor format dua digit');
  assert.equal(await page.locator('#duration-options .duration-card').count(), 4, 'pilihan 2, 4, 6, 8 adegan');
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await page.locator('.duration-card', { hasText: '6 adegan' }).click();
  assert.equal(await page.evaluate(() => sceneCountFor(getActiveProject())), 6, 'pilihan 6 adegan');
  await page.evaluate(() => selectFormat('pov-hand'));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di Langkah 3');
  await page.evaluate(() => goToStep(5));
  assert.equal(await page.locator('#step-5 h1 [data-duration-label]').textContent(), '±48 detik', 'judul naskah mengikuti durasi dan sama dengan kartu');

  await page.evaluate(() => { goToStep(6); return generateStoryboardFromScript(true); });
  const shortBoard = await page.evaluate(() => getActiveProject().storyboard.map(s => s.duration));
  assert.deepEqual(shortBoard, ['00:00 - 00:08', '00:08 - 00:16', '00:16 - 00:24', '00:24 - 00:32', '00:32 - 00:40', '00:40 - 00:48'], 'storyboard contoh 6 adegan');
  assert.equal(await page.locator('#storyboard-film-sheet .film-scene').count(), 6);
  assert.equal(await page.locator('#storyboard-scene-tabs .scene-tab').count(), 6, 'tab adegan HP mengikuti jumlah adegan');
  assert.ok(await page.evaluate(() => getActiveProject().storyboard[0].visualPrompt.includes('first-person POV')), 'arahan format masuk prompt');
  await bukaAturAdegan(page, 0);
  assert.equal(await page.locator('#storyboard-film-sheet .scene-frame-box').first().getByRole('button', { name: 'Salin prompt frame' }).isVisible(), true, 'tanpa kunci Gemini tampil salin prompt gambar');

  // Gambar scene lewat Gemini Image tiruan: harus mengirim foto karakter + produk dan rasio 9:16
  let imagePayload = null;
  await page.route('https://generativelanguage.googleapis.com/**', route => {
    imagePayload = JSON.parse(route.request().postData());
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: png } }] } }] }) });
  });
  await page.evaluate(() => { apiSettings.gemini = 'kunci-uji-lokal'; renderStoryboard(); });
  await page.locator('#storyboard-film-sheet .film-scene').first().getByRole('button', { name: 'Buat frame awal' }).click();
  await page.waitForFunction(() => getActiveProject().sceneImages?.length === 1);
  assert.equal(imagePayload.generationConfig.imageConfig.aspectRatio, '9:16', 'gambar scene vertikal');
  assert.equal(imagePayload.contents[0].parts.filter(part => part.inlineData).length, 3, '2 foto karakter + 1 foto produk terkirim');
  assert.ok(imagePayload.contents[0].parts[0].text.includes('product reference photo'), 'prompt menjaga tampilan produk');
  await page.unroute('https://generativelanguage.googleapis.com/**');
  await page.locator('#scene-upload-1').setInputFiles({ name: 'scene.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await page.waitForFunction(() => getActiveProject().sceneImages?.length === 2);
  assert.equal(await page.locator('#storyboard-film-sheet .scene-frame-thumb img').count(), 2, 'kedua gambar scene tampil');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di Langkah 6 dengan gambar');

  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('#step-7 h1 [data-flow-scene-count]').textContent(), '6', 'Flow mengikuti jumlah adegan');
  assert.equal(await page.locator('#flow-scenes .flow-scene').count(), 6);
  assert.ok(await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]).includes('product reference photo')), 'prompt Flow menyebut foto produk');
  assert.equal(await page.evaluate(() => flowDownloadFiles(getActiveProject()).length), 4 + 1 + 2, 'ZIP berisi karakter, produk, scene');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'scroll horizontal di Langkah 7');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && getActiveProject().sceneImages?.length === 2 && getActiveProject().productImages?.length === 1);
  assert.equal(await page.evaluate(() => getActiveProject().durationSec), 48, 'durasi tersimpan');
  const v14Download = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())]).then(([item]) => item);
  const v14Backup = JSON.parse(await (await import('node:fs/promises')).readFile(await v14Download.path(), 'utf8'));
  const v14Project = v14Backup.projects.find(p => p.id === v14Backup.activeProjectId);
  assert.ok(v14Project.productImages[0].dataUrl.startsWith('data:image/') && v14Project.sceneImages.length === 2, 'backup memuat foto produk dan scene');
  const projectCount = await page.evaluate(() => projects.length);
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...v14Backup, projects: [v14Project] })) });
  await page.waitForFunction(count => projects.length === count + 1, projectCount);
  assert.deepEqual(await page.evaluate(() => [getActiveProject().productImages.length, getActiveProject().sceneImages.length, getActiveProject().durationSec]), [1, 2, 48], 'impor memulihkan foto dan durasi');
  await page.evaluate(() => duplicateProject(activeProjectId));
  await page.waitForFunction(count => projects.length === count + 2, projectCount);
  assert.deepEqual(await page.evaluate(() => [getActiveProject().productImages.length, getActiveProject().sceneImages.length]), [1, 2], 'duplikat menyalin foto produk dan scene');

  const migrationContext = await browser.newContext();
  await pasangLisensiUji(migrationContext);
  const migrationPage = await migrationContext.newPage();
  await migrationPage.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await migrationPage.waitForFunction(() => imageDb && projects.length === 1);
  await migrationPage.evaluate(oldBackup => {
    localStorage.setItem('svr_projects_v1', JSON.stringify([oldBackup.projects[0]]));
    localStorage.setItem('svr_active_project_id_v1', oldBackup.projects[0].id);
  }, backup);
  await migrationPage.reload({ waitUntil: 'domcontentloaded' });
  await migrationPage.waitForFunction(() => imageDb && getActiveProject().character.images.length === 4);
  await migrationPage.waitForFunction(() => !localStorage.getItem('svr_projects_v1').includes('data:image'), null, { timeout: 5000 }).catch(() => {});
  assert.equal(await migrationPage.evaluate(() => localStorage.getItem('svr_projects_v1').includes('data:image')), false);
  await migrationContext.close();

  // Lisensi: tanpa kode aplikasi terkunci, kode palsu ditolak, kode sah dan link aktivasi membuka aplikasi
  const studioUrl = pathToFileURL(resolve('dist/studio/index.html')).href;
  const lockContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const lockPage = await lockContext.newPage();
  lockPage.on('pageerror', error => errors.push(error.message));
  await lockPage.goto(studioUrl, { waitUntil: 'load' });
  assert.equal(await lockPage.locator('#license-gate').isVisible(), true, 'layar aktivasi tampil tanpa lisensi');
  assert.equal(await lockPage.evaluate(() => projects.length), 0, 'aplikasi belum dimuat sebelum aktivasi');
  assert.equal(await lockPage.evaluate(() => document.querySelector('.studio-shell').inert), true, 'aplikasi di belakang layar aktivasi tidak bisa disentuh');
  assert.equal(await lockPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'layar aktivasi tanpa scroll horizontal');
  const asli = buatKode('Budi Santoso', { id: 'UJIBUDI1', tanggal: '2026-11-30' }).kode;
  const [kepala, isi, tanda] = asli.split('.');
  const isiPalsu = Buffer.from(JSON.stringify({ v: 1, id: 'UJIBUDI1', n: 'Orang Lain', d: '2026-11-30' })).toString('base64url');
  await lockPage.fill('#license-input', [kepala, isiPalsu, tanda].join('.'));
  await lockPage.click('#license-submit');
  await lockPage.waitForFunction(() => !document.getElementById('license-error').classList.contains('hidden'));
  assert.ok((await lockPage.textContent('#license-error')).includes('tidak dikenali'), 'kode yang namanya diubah ditolak');
  await lockPage.fill('#license-input', asli.slice(0, 40));
  await lockPage.click('#license-submit');
  await lockPage.waitForFunction(() => document.getElementById('license-error').textContent.includes('belum lengkap'));
  await lockPage.fill('#license-input', `  ${asli.slice(0, 60)}\n${asli.slice(60)}  `);
  await lockPage.click('#license-submit');
  await lockPage.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await lockPage.locator('#license-gate').isVisible(), false, 'kode sah (walau terpotong baris) membuka aplikasi');
  assert.ok((await lockPage.textContent('#license-owner-label')).includes('Budi Santoso'), 'nama pemilik lisensi tampil');
  await lockPage.evaluate(() => openBuyerModal());
  assert.equal(await lockPage.textContent('#buyer-id'), 'UJIBUDI1', 'area pembeli menampilkan ID lisensi');
  assert.equal(await lockPage.locator('#buyer-community').isVisible(), false, 'grup pembeli tersembunyi selama link kosong');
  assert.equal(await lockPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'area pembeli tanpa scroll horizontal');
  assert.ok(decodeURIComponent(await lockPage.evaluate(() => buildSupportMailto())).includes('ID lisensi: UJIBUDI1'), 'email bantuan memuat ID lisensi');
  await lockPage.reload({ waitUntil: 'load' });
  await lockPage.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await lockPage.locator('#license-gate').isVisible(), false, 'lisensi tetap aktif setelah muat ulang');
  await lockContext.close();

  const linkContext = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const linkPage = await linkContext.newPage();
  linkPage.on('pageerror', error => errors.push(error.message));
  await linkPage.goto(`${studioUrl}#aktivasi=${asli}`, { waitUntil: 'load' });
  await linkPage.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await linkPage.evaluate(() => location.hash), '', 'kode dihapus dari alamat setelah aktivasi');
  assert.equal(await linkPage.evaluate(key => localStorage.getItem(key), 'svr_license_v1'), asli, 'link aktivasi menyimpan lisensi');
  await linkContext.close();
  assert.deepEqual(errors, []);
  console.log('Smoke test lulus: 375px, 6 langkah, IndexedDB, reload, perpustakaan, duplikasi, backup, migrasi, bantuan, privasi, pengingat backup, timeout.');
} finally {
  await browser.close();
}
