// Uji P13d bagian 2 (P8-7 di roadmap): Ide dulu, lalu storyboard otomatis dari ide.
// Sejak P13r (1.24.0) panel ini lipatan di Langkah Naskah (6 langkah), 5 ide per klik: target, masalah, solusi
// jadi 10 ide (templat tanpa API Key, atau AI). Pakai satu ide: Sudut cerita disetel,
// naskah ditulis mengikuti ide, storyboard langsung disusun, latar khusus lewat jalur
// lokasi (kunci lokasi tetap menang), gaya visual di prompt adegan. Proyek tanpa ide tetap.
// Tanpa API Key asli dan tanpa engine video. Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';

// 13o-4: Gaya visual proyek diganti satu Gaya konten di Langkah 3.
const STUDIO_STYLE = 'dominant content style: commercial TVC';
const BG_TEMPLATE = 'a cozy home kitchen in the morning';
const BG_AI = 'a sunny rooftop garden';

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
  const toast = () => page.locator('#toast-container').textContent();

  // ===== Proyek tanpa ide: prompt naskah dan storyboard tidak berubah =====
  const plain = await page.evaluate(() => {
    const proj = getActiveProject();
    return { idea: 'idea' in proj, ideas: 'ideas' in proj, script: scriptPromptsFor(proj).userQuery, board: storyboardPromptsFor(proj).userQuery, location: locationTextOf(proj) };
  });
  assert.equal(plain.idea || plain.ideas, false, 'proyek lama tanpa field ide');
  assert.ok(!plain.script.includes('Ide terpilih') && !plain.board.includes('Ide cerita'), 'tanpa ide, prompt naskah dan storyboard tetap');

  // ===== Panel di Langkah 5, tanpa nomor langkah baru =====
  await page.evaluate(() => goToStep(4));
  assert.equal(await page.evaluate(() => STEPS.length), 6, 'P13r: 6 langkah');
  const panel = page.locator('#idea-panel');
  assert.equal(await panel.evaluate(el => el.closest('.step-section').id), 'step-5', 'panel ide ada di lipatan Naskah (P13r)');
  const product = await page.evaluate(() => getActiveProject().product);
  assert.equal(await page.locator('#idea-target').inputValue(), product.audience.trim(), 'target terisi dari data produk');
  assert.equal(await page.locator('#idea-problem').inputValue(), product.problem.trim(), 'masalah terisi dari data produk');
  assert.equal(await page.locator('#idea-solution').inputValue(), product.benefit.trim(), 'solusi terisi dari data produk');

  // Target kosong ditolak
  await page.locator('#idea-target').fill('');
  await page.locator('#btn-ideas').click();
  assert.ok((await toast()).includes('Isi target market dan masalah dulu'), 'target kosong ditolak');
  await page.locator('#idea-target').fill('pekerja kantoran yang sering lembur');

  // ===== Tanpa API Key: 10 ide dari templat =====
  await page.locator('#btn-ideas').click();
  assert.equal(await page.locator('#idea-list .idea-card').count(), 5, '5 ide muncul tanpa API Key');
  assert.ok(await page.locator('#idea-source-note').isVisible(), 'catatan ide dari templat tampil');
  const ideas = await page.evaluate(() => getActiveProject().ideas);
  const count = await page.evaluate(() => sceneCountFor(getActiveProject()));
  assert.equal(new Set(ideas.map(idea => idea.title)).size, 5, '5 judul berbeda');
  assert.equal(new Set(ideas.map(idea => idea.angleId)).size, 5, '5 sudut cerita berbeda');
  ideas.forEach((idea, i) => {
    assert.ok(idea.hook.includes('pekerja kantoran yang sering lembur') || idea.hook.includes(product.name) || idea.hook.length > 20, `ide ${i + 1} punya kalimat pembuka`);
    assert.equal(idea.lines.length, count, `ide ${i + 1}: satu baris per adegan`);
    assert.equal(idea.beats.length, count, `ide ${i + 1}: satu alur per adegan`);
    assert.ok(![idea.title, idea.hook, ...idea.lines, ...idea.beats].join(' ').includes('\u2014'), `ide ${i + 1} tanpa em dash`);
  });
  assert.equal(await noHorizontalScroll(), true, 'daftar ide 375px tanpa scroll horizontal');

  // Buka ide 2 (Pertanyaan), isi latar dan gaya, lalu pakai
  await page.locator('#idea-list .idea-card').nth(1).locator('.idea-pick').click();
  assert.equal(await page.locator('#idea-list .idea-card').nth(1).getAttribute('data-open'), 'true', 'ide terbuka');
  assert.equal(await page.locator('#idea-list .idea-beats li').count(), count, 'alur per adegan tampil');
  await page.locator('#idea-background').fill(BG_TEMPLATE);
  await page.evaluate(() => setContentStyle('commercial'));
  assert.equal(await noHorizontalScroll(), true, 'detail ide 375px tanpa scroll horizontal');
  await page.locator('#btn-use-idea').click();
  // 13h-1: naskah dibaca dulu di Langkah 5, lalu Pecah ke Storyboard.
  await page.waitForFunction(() => currentStep === 5 && getActiveProject().idea);
  await page.evaluate(() => proceedToStoryboard());
  await page.waitForFunction(() => currentStep === 6 && getActiveProject().storyboard.length > 0);

  const used = await page.evaluate(() => {
    const proj = getActiveProject();
    return {
      idea: proj.idea, angle: proj.scriptAngle, script: proj.script,
      scenes: proj.storyboard.length, notes: proj.storyboard.map(s => s.cameraNotes),
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s)),
      location: locationTextOf(proj)
    };
  });
  assert.equal(used.idea.title, ideas[1].title, 'ide 2 dipakai');
  assert.equal(used.angle, 'pertanyaan', 'Sudut cerita ikut ide');
  assert.equal(used.script.split(/\n\s*\n/)[0].trim(), ideas[1].hook, 'naskah dibuka dengan kalimat pembuka ide');
  assert.equal(used.scenes, count, 'storyboard terbentuk sesuai jumlah adegan');
  used.notes.forEach((note, i) => assert.ok(note.startsWith('Alur ide:') && note.includes(ideas[1].beats[i]), `catatan adegan ${i + 1} mengikuti alur ide`));
  assert.equal(used.location, BG_TEMPLATE, 'latar khusus jadi lokasi utama');
  used.copy.forEach((text, i) => assert.ok(text.includes(STUDIO_STYLE), `gaya visual di prompt adegan ${i + 1}`));
  assert.ok(used.copy.some(text => text.includes(BG_TEMPLATE)) && used.flow.some(text => text.includes(BG_TEMPLATE)), 'latar khusus ikut prompt salin dan Langkah 7');
  assert.ok((await toast()).includes('Belum ada API Key'), 'storyboard cadangan tanpa API Key');

  // Panel menampilkan ide terpakai; kunci lokasi tetap menang
  await page.evaluate(() => goToStep(4));
  assert.ok((await page.locator('#idea-status').textContent()).includes(ideas[1].title), 'status ide dipakai');
  assert.equal(await page.locator('#idea-list .idea-card[data-used="true"]').count(), 1, 'kartu ide terpakai ditandai');
  const locked = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.locks = { ...(proj.locks || {}), location: 'locked studio set' };
    const text = locationTextOf(proj);
    renderIdeaPanel();
    const warn = document.getElementById('idea-status').textContent.includes('Kunci lokasi');
    delete proj.locks.location;
    renderIdeaPanel();
    return { text, warn };
  });
  assert.deepEqual(locked, { text: 'locked studio set', warn: true }, 'kunci lokasi menang atas latar ide');

  // Multi-format P6-4 membawa ide yang sama
  assert.equal(await page.evaluate(() => projectForFormat(getActiveProject(), 'podcast').idea.title), ideas[1].title, 'multi-format ikut ide');

  // Lepas ide: latar khusus hilang dari prompt, naskah dan gaya visual proyek (P13e) tetap
  await page.getByRole('button', { name: 'Lepas ide' }).click();
  const released = await page.evaluate(() => {
    const proj = getActiveProject();
    return { idea: 'idea' in proj, location: locationTextOf(proj), script: proj.script, prompt: scriptPromptsFor(proj).userQuery };
  });
  assert.equal(released.idea, false, 'ide dilepas');
  assert.notEqual(released.location, BG_TEMPLATE, 'lokasi kembali ke lokasi utama');
  assert.equal(released.script, used.script, 'naskah tidak diubah saat lepas ide');
  assert.ok(!released.prompt.includes('Ide terpilih'), 'prompt naskah kembali tanpa ide');
  assert.ok(await page.evaluate(([style]) => realisticScenePrompt(getActiveProject(), 0).includes(style), [STUDIO_STYLE]), 'gaya visual tetap setelah ide dilepas');

  // ===== Dengan API Key (AI tiruan) =====
  await page.evaluate(([bg]) => {
    window.__ai = { calls: [], mode: 'ok' };
    apiSettings.gemini = 'uji';
    requestText = async (system, user, jsonMode) => {
      __ai.calls.push({ system, user, jsonMode });
      if (system.includes('ide video')) {
        const n = __ai.mode === 'short' ? 4 : 5;
        const beats = [...Array(sceneCountFor(getActiveProject()))].map((_, i) => `Alur AI adegan ${i + 1}`);
        return JSON.stringify({ ideas: [...Array(n)].map((_, i) => ({ title: `Ide AI nomor ${i + 1}`, angleId: i === 2 ? 'mitos' : 'tidak-ada', hook: `Pembuka AI ${i + 1} yang singkat`, beats })) });
      }
      if (system.includes('Terjemahkan deskripsi latar')) return `"${bg}"`;
      if (!jsonMode) return [...Array(sceneCountFor(getActiveProject()))].map((_, i) => `Paragraf AI ${i + 1} untuk naskah dari ide yang dipilih hari ini.`).join('\n\n');
      const sheet = /Character Sheet \(wajib dipakai di setiap visualPrompt\): (.*)/.exec(user)[1];
      const acts = [...user.matchAll(/^- Scene \d+: (.*)$/gm)].map(m => m[1]).slice(0, sceneCountFor(getActiveProject()));
      return JSON.stringify({ scenes: acts.map((act, i) => ({
        visualPrompt: `${sheet}, ${act}, medium shot talking to the camera`,
        dialogue: `Dialog scene ${i + 1}.`, onScreenText: `Teks ${i + 1}`, cameraNotes: 'Medium shot.',
        handPosition: 'right hand holding the product, left hand relaxed'
      })) });
    };
  }, [BG_AI]);
  // Jawaban AI kurang dari 5 ide ditolak, daftar lama tetap
  await page.evaluate(() => { __ai.mode = 'short'; });
  await page.locator('#btn-ideas').click();
  await page.waitForFunction(() => !document.getElementById('btn-ideas').disabled);
  assert.equal(await page.evaluate(() => getActiveProject().ideas[0].source), 'templat', 'jawaban AI rusak tidak menimpa daftar');
  await page.evaluate(() => { __ai.mode = 'ok'; });
  await page.locator('#btn-ideas').click();
  await page.waitForFunction(() => getActiveProject().ideas[0].source === 'ai');
  assert.equal(await page.locator('#idea-list .idea-card').count(), 5, '5 ide AI');
  assert.equal(await page.locator('#idea-source-note').isVisible(), false, 'tanpa catatan templat');
  const ideaCall = await page.evaluate(() => __ai.calls.at(-1));
  assert.ok(ideaCall.jsonMode && ideaCall.user.includes('Target market: pekerja kantoran yang sering lembur') && ideaCall.user.includes('Masalah:') && ideaCall.user.includes('Solusi:'), 'permintaan ide memuat target, masalah, solusi');
  assert.equal(await page.evaluate(() => getActiveProject().ideas[0].angleId), 'masalah', 'sudut cerita asing jadi Masalah dulu');

  await page.locator('#idea-list .idea-card').nth(2).locator('.idea-pick').click();
  await page.locator('#idea-background').fill('taman di atap gedung yang cerah');
  await page.locator('#btn-use-idea').click();
  // 13h-1: naskah dibaca dulu di Langkah 5, lalu Pecah ke Storyboard.
  await page.waitForFunction(() => currentStep === 5 && getActiveProject().idea);
  await page.evaluate(() => proceedToStoryboard());
  await page.waitForFunction(() => currentStep === 6 && getActiveProject().storyboard.length > 0);
  const ai = await page.evaluate(() => {
    const proj = getActiveProject();
    const calls = __ai.calls;
    return {
      translate: calls.some(c => c.system.includes('Terjemahkan deskripsi latar') && c.user === 'taman di atap gedung yang cerah'),
      script: calls.find(c => !c.jsonMode && c.user.includes('Ide terpilih'))?.user || '',
      board: calls.filter(c => c.jsonMode && c.user.includes('Ide cerita:')).at(-1)?.user || '',
      idea: proj.idea, angle: proj.scriptAngle, location: locationTextOf(proj),
      firstPrompt: realisticScenePrompt(proj, 0), scenes: proj.storyboard.length
    };
  });
  assert.equal(ai.translate, true, 'latar khusus diterjemahkan');
  assert.equal(ai.idea.backgroundEn, BG_AI, 'terjemahan latar tersimpan tanpa tanda kutip');
  assert.equal(ai.location, BG_AI, 'latar terjemahan jadi lokasi utama');
  assert.ok(ai.firstPrompt.includes(BG_AI), 'latar ikut prompt adegan');
  assert.ok(ai.script.includes('Judul ide: Ide AI nomor 3') && ai.script.includes('Pembuka AI 3') && ai.script.includes('1. Alur AI adegan 1'), 'naskah AI diminta mengikuti ide');
  assert.ok(ai.board.includes('Ide cerita: Ide AI nomor 3') && ai.board.includes('- Scene 1: Alur AI adegan 1') && ai.board.includes(BG_AI), 'storyboard AI diminta mengikuti alur ide dan latar');
  assert.equal(ai.angle, 'mitos', 'Sudut cerita ikut ide AI');
  assert.equal(ai.scenes, count, 'storyboard AI terbentuk');

  // ===== Backup membawa ide, data rusak dibuang =====
  const backup = await page.evaluate(() => {
    const proj = JSON.parse(JSON.stringify(getActiveProject()));
    const kept = readBackupProject(proj, 'uji-1');
    const broken = readBackupProject({ ...proj, idea: { title: '', hook: 'x' }, ideas: [null, 5, { title: 'Oke', hook: 'Pembuka', angleId: 'zzz' }], ideaBrief: [1] }, 'uji-2');
    const old = { ...proj }; delete old.idea; delete old.ideas; delete old.ideaBrief;
    const fromOld = readBackupProject(old, 'uji-3');
    return {
      title: kept.idea?.title, bg: kept.idea?.backgroundEn, ideas: kept.ideas?.length, target: kept.ideaBrief?.target,
      brokenIdea: broken.idea, brokenIdeas: broken.ideas.map(i => i.angleId), brokenBrief: broken.ideaBrief,
      oldIdea: 'idea' in fromOld && fromOld.idea !== undefined
    };
  });
  assert.equal(backup.title, 'Ide AI nomor 3', 'backup menyimpan ide terpakai');
  assert.equal(backup.bg, BG_AI, 'backup menyimpan latar');
  assert.equal(backup.ideas, 5, 'backup menyimpan 5 ide');
  assert.equal(backup.target, 'pekerja kantoran yang sering lembur', 'backup menyimpan isian');
  assert.equal(backup.brokenIdea, undefined, 'ide rusak dibuang');
  assert.deepEqual(backup.brokenIdeas, ['masalah'], 'daftar ide rusak disaring');
  assert.equal(backup.brokenBrief, undefined, 'isian rusak dibuang');
  assert.equal(backup.oldIdea, false, 'backup lama tetap tanpa ide');

  assert.equal(await noHorizontalScroll(), true, 'Langkah 6 375px tanpa scroll horizontal');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => goToStep(5));
  assert.equal(await noHorizontalScroll(), true, 'desktop tanpa scroll horizontal');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-p13d-ide: semua lulus');
} finally {
  await browser.close();
}
