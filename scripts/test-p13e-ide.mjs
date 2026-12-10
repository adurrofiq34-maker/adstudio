// Uji P13e (pelengkap P8-7), disesuaikan P13r: Ide jadi lipatan di Naskah (6 langkah), boleh dilewati, proyek
// lama tetap terbuka, pakai ide dari templat jadi naskah dan storyboard, Gaya visual
// milik proyek (Langkah 4 dan 6), Custom Background per adegan, judul Render.
// Tanpa API Key asli dan tanpa engine video. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

const CANDID = 'casual phone-camera look with natural handheld framing';
const NIGHT = 'cozy night look with dim warm practical lamps and soft shadows';
const ROOF = 'a rooftop garden at sunset';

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
  const nextLabel = () => page.locator('#mobile-next-label').textContent();

  // ===== P13r: 6 langkah, Ide jadi lipatan di Naskah, langkah terakhir bernama Render =====
  assert.deepEqual(await page.evaluate(() => STEPS.map(step => `${step.num}:${step.label}`)),
    ['1:Produk', '2:Karakter', '3:Format', '5:Naskah', '6:Storyboard', '7:Render'], 'urutan 6 langkah');
  for (const n of [1, 2, 3, 5, 6, 7]) assert.equal(await page.locator(`#step-${n}`).count(), 1, `section step-${n} ada`);
  assert.equal(await page.locator('#step-4').count(), 0, 'tidak ada section Ide lagi');

  // Bilah bawah HP: Format lanjut ke Naskah, Naskah ke Storyboard
  await page.evaluate(() => goToStep(3));
  assert.equal(await nextLabel(), 'Lanjut ke Naskah', 'Langkah 3 lanjut ke Naskah');
  assert.equal(await page.locator('.stepper-toggle-pos').textContent(), '3 dari 6', 'posisi 3 dari 6');
  const before = await page.evaluate(() => JSON.stringify({ s: getActiveProject().script, b: getActiveProject().storyboard }));
  await page.locator('#mobile-next-btn').click();
  assert.equal(await page.evaluate(() => currentStep), 5, 'tombol Lanjut membuka Naskah');
  assert.equal(await page.locator('.stepper-toggle-name').textContent(), 'Naskah', 'stepper menyebut Naskah');
  assert.equal(await page.locator('.stepper-toggle-pos').textContent(), '4 dari 6', 'posisi 4 dari 6');
  assert.ok(await page.locator('#idea-fold').isVisible(), 'lipatan Butuh ide tampil di Naskah');

  // ===== Ide boleh dilewati: tidak membuka lipatan, tidak menambah data =====
  assert.equal(await page.evaluate(() => 'idea' in getActiveProject() || 'ideas' in getActiveProject()), false, 'melewati tidak menambah data ide');
  assert.equal(await page.evaluate(() => JSON.stringify({ s: getActiveProject().script, b: getActiveProject().storyboard })), before, 'naskah dan storyboard tidak berubah');
  assert.equal(await page.locator('#idea-script-note').isVisible(), false, 'tanpa ide, catatan ide di Naskah tersembunyi');
  assert.equal(await nextLabel(), 'Pecah ke Storyboard', 'Naskah tetap Pecah ke Storyboard');
  await page.evaluate(() => { document.getElementById('idea-fold').open = true; });
  assert.ok(await page.locator('#idea-empty').isVisible(), 'pesan belum ada ide tampil di lipatan');
  assert.equal(await noHorizontalScroll(), true, 'lipatan ide 375px tanpa scroll horizontal');
  await page.locator('#mobile-prev-btn').click();
  assert.equal(await page.evaluate(() => currentStep), 3, 'Kembali dari Naskah ke Format');

  // Langkah terakhir berjudul Render, tombol terakhir tetap Kembali ke Awal atau Ke scene
  await page.evaluate(() => goToStep(7));
  assert.equal(await page.locator('#step-pill-7').textContent().then(t => t.includes('Render')), true, 'chip Render ada');

  // ===== Proyek lama 1.10.0: gaya di ide, tanpa field P13e, tetap terbuka =====
  const legacy = await page.evaluate(([candid]) => {
    const proj = JSON.parse(JSON.stringify(getActiveProject()));
    delete proj.visualStyle; delete proj.sceneBackgrounds;
    proj.idea = { title: 'Ide lama', hook: 'Pembuka lama yang cukup panjang', angleId: 'masalah', beats: [], source: 'templat', background: '', backgroundEn: '', styleId: 'candid' };
    // Prompt 1.10.0 menanam gaya di visualPrompt
    proj.storyboard = (proj.storyboard || []).map(scene => ({ ...scene, visualPrompt: `${scene.visualPrompt}, ${candid}` }));
    const read = readBackupProject(proj, 'lama-1');
    read.id = 'lama-1';
    projects.push(read);
    activeProjectId = read.id;
    saveToStorage();
    loadActiveProjectIntoUI();
    goToStep(4);
    const p = getActiveProject();
    return {
      style: visualStyleOf(p).id,
      content: contentStyleInfo(p),
      prompt: p.storyboard.length ? realisticScenePrompt(p, 0) : '',
      select: document.getElementById('content-style').value
    };
  }, [CANDID]);
  assert.equal(legacy.style, 'candid', 'gaya dari ide lama dipakai');
  // 13o-4: gaya lama dipetakan ke Gaya konten (candid jadi UGC natural), kalimat lama dibuang.
  assert.equal(legacy.content.style.id, 'ugc', 'gaya lama candid dipetakan ke UGC natural');
  assert.equal(legacy.content.source, 'lama', 'sumbernya gaya lama');
  assert.equal(legacy.select, 'ugc', 'pilihan Gaya konten terisi gaya lama yang dipetakan');
  if (legacy.prompt) {
    assert.equal(legacy.prompt.split(CANDID).length - 1, 0, 'kalimat gaya lama tidak ikut keluar');
    assert.equal(legacy.prompt.split('dominant content style: UGC natural').length - 1, 1, 'gaya konten tertulis sekali');
  }
  // Lepas ide: gaya pindah ke proyek
  await page.getByRole('button', { name: 'Lepas ide' }).click();
  assert.equal(await page.evaluate(() => getActiveProject().visualStyle), 'candid', 'gaya ide dipindah ke gaya proyek saat dilepas');
  // Ganti gaya: kalimat gaya lama diganti, bukan ditambah
  await page.evaluate(() => setContentStyle('storytelling'));
  const swapped = await page.evaluate(() => getActiveProject().storyboard.length ? realisticScenePrompt(getActiveProject(), 0) : '');
  if (swapped) assert.ok(swapped.includes('dominant content style: storytelling') && !swapped.includes('UGC natural'), 'gaya lama diganti gaya baru');
  // Kembali ke proyek Scripta
  await page.evaluate(() => { activeProjectId = projects[0].id; saveToStorage(); loadActiveProjectIntoUI(); goToStep(4); });

  // ===== Pakai ide dari templat (tanpa API Key) =====
  assert.equal(await page.evaluate(() => hasTextKey()), false, 'tanpa API Key');
  await page.locator('#idea-target').fill('mahasiswa yang sering begadang');
  await page.locator('#btn-ideas').click();
  assert.equal(await page.locator('#idea-list .idea-card').count(), 5, '5 ide templat');
  assert.equal(await page.locator('#idea-empty').isVisible(), false, 'pesan kosong hilang');
  await page.locator('#idea-list .idea-card').nth(3).locator('.idea-pick').click();
  await page.locator('#idea-background').fill('a bright campus library');
  // Ganti Gaya visual setelah mengetik latar: isian tidak hilang
  await page.evaluate(() => setContentStyle('ugc'));
  assert.equal(await page.locator('#idea-background').inputValue(), 'a bright campus library', 'isian latar tetap setelah ganti gaya');
  assert.equal(await page.locator('#idea-list [data-content-style-label]').textContent(), 'UGC natural', 'label gaya di kartu ide ikut');
  assert.equal(await noHorizontalScroll(), true, 'kartu ide terbuka 375px tanpa scroll horizontal');
  const picked = await page.evaluate(() => getActiveProject().ideas[3]);
  await page.locator('#btn-use-idea').click();
  // 13h-1: naskah dibaca dulu di Langkah 5, lalu Pecah ke Storyboard.
  await page.waitForFunction(() => currentStep === 5 && getActiveProject().idea);
  await page.evaluate(() => proceedToStoryboard());
  await page.waitForFunction(() => currentStep === 6 && getActiveProject().storyboard.length > 0);
  const used = await page.evaluate(() => {
    const p = getActiveProject();
    return {
      title: p.idea.title, script: p.script, count: sceneCountFor(p), scenes: p.storyboard.length,
      notes: p.storyboard.map(s => s.cameraNotes), prompts: p.storyboard.map((_, i) => realisticScenePrompt(p, i)),
      flow: p.storyboard.map(s => buildFlowPrompt(p, s))
    };
  });
  assert.equal(used.title, picked.title, 'ide yang dipilih dipakai');
  assert.equal(used.script.split(/\n\s*\n/)[0].trim(), picked.hook, 'naskah dibuka dengan kalimat pembuka ide');
  assert.equal(used.scenes, used.count, 'storyboard terbentuk otomatis');
  used.notes.forEach((note, i) => assert.ok(note.includes(picked.beats[i]), `adegan ${i + 1} mengikuti alur ide`));
  used.prompts.forEach((text, i) => assert.ok(text.includes('dominant content style: UGC natural'), `gaya konten di prompt adegan ${i + 1}`));
  assert.ok(used.flow.some(text => text.includes('a bright campus library')), 'Custom Background semua adegan ikut prompt render');
  assert.ok(await page.locator('#step-6').isVisible(), 'Langkah 6 Storyboard setelah Pecah ke Storyboard');
  // Naskah menunjukkan ide yang dipakai
  await page.evaluate(() => goToStep(5));
  assert.ok(await page.locator('#idea-script-note').isVisible(), 'catatan ide tampil di Naskah');
  assert.ok((await page.locator('#idea-script-note').textContent()).includes(picked.title), 'catatan menyebut judul ide');

  // Isian panjang: paragraf pertama naskah tidak terpotong di tengah kalimat
  const long = await page.evaluate(() => {
    const p = getActiveProject();
    p.ideaBrief = { target: 'kreator affiliate, pemilik UMKM, dan penjual online yang butuh konten video rutin tapi malu tampil di kamera', problem: 'mau rutin posting video jualan, tapi tiap mau rekam selalu malu, nggak pede sama wajah sendiri, dan bayar talent atau studio terlalu mahal', solution: 'satu wajah karakter AI yang konsisten' };
    p.ideas = templateIdeas(p);
    p.idea = { ...normalizeIdea(p.ideas[1]) };
    const first = ideaTemplateScript(p).split(/\n\s*\n/)[0];
    return { first, hook: p.ideas[1].hook };
  });
  assert.ok(long.hook.length > 240, 'kalimat pembuka panjang');
  assert.equal(long.first, long.hook, 'paragraf pertama naskah utuh, tidak terpotong');

  // ===== Gaya visual di Langkah 6 =====
  await page.evaluate(() => goToStep(6));
  // 13o-4: Langkah 6 hanya menampilkan gaya dari Langkah 3, tanpa pilihan sendiri.
  assert.equal(await page.locator('#visual-style-6').count(), 0, 'pilihan gaya di Langkah 6 sudah tidak ada');
  assert.ok((await page.locator('#content-style-6-label').textContent()).includes('UGC natural'), 'Langkah 6 menampilkan gaya yang sama');
  await page.evaluate(() => setContentStyle('commercial'));
  const tvc = await page.evaluate(() => getActiveProject().storyboard.map((_, i) => realisticScenePrompt(getActiveProject(), i)));
  tvc.forEach((text, i) => assert.ok(text.includes('dominant content style: commercial TVC') && !text.includes('UGC natural') && !text.includes(NIGHT), `adegan ${i + 1} pindah ke Commercial`));

  // ===== Custom Background per adegan =====
  await page.evaluate(() => clearIdea());
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(1).click();
  const select = page.getByRole('combobox', { name: 'Aktivitas atau lokasi scene 2' });
  assert.equal(await select.locator('option[value="custom"]').textContent(), 'Custom Background', 'pilihan bernama Custom Background');
  await select.selectOption('custom');
  const input = page.getByRole('textbox', { name: 'Custom Background scene 2' });
  await input.waitFor();
  await input.fill(ROOF);
  await input.dispatchEvent('change');
  await page.waitForFunction(roof => (getActiveProject().sceneBackgrounds || [])[1]?.text === roof, ROOF);
  const custom = await page.evaluate(() => {
    const p = getActiveProject();
    return { two: buildFlowPrompt(p, p.storyboard[1]), one: buildFlowPrompt(p, p.storyboard[0]), visual: p.storyboard[1].visualPrompt };
  });
  assert.ok(custom.visual.includes(`set in ${ROOF}`), 'prompt adegan 2 memuat latar sendiri');
  assert.ok(custom.two.includes(`background locked to ${ROOF}`), 'latar adegan 2 dikunci ke Custom Background');
  assert.ok(!custom.one.includes(ROOF), 'adegan 1 tidak ikut pindah');
  assert.equal(await noHorizontalScroll(), true, 'Custom Background 375px tanpa scroll horizontal');
  // Backup membawa Custom Background dan Gaya visual
  const backup = await page.evaluate(() => {
    const p = JSON.parse(JSON.stringify(getActiveProject()));
    p.visualStyle = 'hangat';
    const kept = readBackupProject(p, 'u1');
    const broken = readBackupProject({ ...p, visualStyle: 'zzz', sceneBackgrounds: [5, { text: '' }, { text: 'ok', en: 7 }] }, 'u2');
    return { bg: kept.sceneBackgrounds[1], style: kept.visualStyle, brokenStyle: broken.visualStyle, brokenBg: broken.sceneBackgrounds };
  });
  assert.deepEqual(backup.bg, { text: ROOF, en: '' }, 'backup menyimpan Custom Background');
  assert.equal(backup.style, 'hangat', 'backup menyimpan Gaya visual');
  assert.equal(backup.brokenStyle, undefined, 'gaya rusak dibuang');
  assert.deepEqual(backup.brokenBg, [null, null, { text: 'ok', en: '' }], 'latar rusak disaring');
  // Kunci lokasi menang: Custom Background dimatikan, pilihannya tetap tersimpan
  const locked = await page.evaluate(() => {
    const p = getActiveProject();
    p.locks = { ...(p.locks || {}), location: 'locked studio set' };
    syncSceneActivities(p); // sama seperti afterLockChange saat tombol Kunci lokasi diklik
    const out = { id: sceneActivityId(p, 1), flow: buildFlowPrompt(p, p.storyboard[1]), stored: p.sceneActivities[1] };
    delete p.locks.location;
    syncSceneActivities(p);
    renderStoryboard();
    return out;
  });
  assert.deepEqual([locked.id, locked.stored], ['latar', 'custom'], 'kunci lokasi menahan Custom Background');
  assert.ok(!locked.flow.includes(ROOF), 'prompt terkunci tanpa latar sendiri');
  // Kosongkan: kembali ke lokasi utama
  await input.fill('');
  await input.dispatchEvent('change');
  await page.waitForFunction(() => !(getActiveProject().sceneBackgrounds || [])[1]);
  assert.ok(!(await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[1]))).includes(ROOF), 'latar sendiri dilepas');

  // Desktop: Langkah 4 dan 6 tanpa scroll horizontal
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const n of [4, 6]) {
    await page.evaluate(step => goToStep(step), n);
    assert.equal(await noHorizontalScroll(), true, `desktop Langkah ${n} tanpa scroll horizontal`);
  }

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-p13e-ide: semua lulus (7 langkah, lewati Ide, proyek lama, ide templat ke naskah dan storyboard, Gaya visual, Custom Background per adegan, Render).');
} finally {
  await browser.close();
}
