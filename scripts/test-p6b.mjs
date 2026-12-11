// Uji P6b (2 Des 2026): multi-format sekaligus (P6-4), caption + hashtag siap posting
// (P6-5), dan bab "Jual jasa" di Panduan PDF (P6-6). Tanpa API Key sungguhan dan tanpa
// Flow: requestText/fetchWithBackoff dipalsukan. Butuh: npm run build.
import assert from 'node:assert/strict';
import { cpSync, copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const HAND = 'only two hands, each with five fingers, correct anatomy, no extra limbs';
const SKIN = 'natural skin texture true to the character reference';
const PICK = ['ai-viral', 'day-in-life', 'animasi'];

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe'
});
try {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, acceptDownloads: true });
  await pasangLisensiUji(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(pathToFileURL(resolve('dist/studio/index.html')).href, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  // Proyek asal punya satu foto karakter supaya penyalinan foto ikut teruji.
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 8;
    canvas.getContext('2d').fillRect(0, 0, 8, 8);
    const proj = getActiveProject();
    proj.character.images = [{ id: POSE_DEFINITIONS[0].id, label: POSE_DEFINITIONS[0].label, dataUrl: canvas.toDataURL('image/png') }];
    await writeProjectImages(proj);
    saveToStorage();
  });

  // Pemalsu AI: menulis naskah biasa, atau storyboard JSON yang memakai Character Sheet
  // dan aktivitas dari permintaan. Mencatat permintaan dan jumlah yang berjalan bersamaan.
  const installFakeAi = failOn => page.evaluate(failOn => {
    window.__realRequestText = window.__realRequestText || requestText;
    window.__ai = { calls: [], inFlight: 0, maxInFlight: 0 };
    apiSettings.gemini = 'uji';
    requestText = async (system, user, jsonMode) => {
      __ai.inFlight++; __ai.maxInFlight = Math.max(__ai.maxInFlight, __ai.inFlight);
      __ai.calls.push({ system, user, jsonMode });
      await new Promise(r => setTimeout(r, 15));
      __ai.inFlight--;
      for (const [needle, error] of Object.entries(failOn || {})) if (user.includes(needle)) throw error;
      if (!jsonMode) return 'Kalimat satu untuk scene pertama.\nKalimat dua untuk scene kedua.\nKalimat tiga untuk scene ketiga.\nKalimat empat untuk scene keempat.';
      const sheet = /Character Sheet \(wajib dipakai di setiap visualPrompt\): (.*)/.exec(user)[1];
      const acts = [...user.matchAll(/- Scene \d+: (.*)/g)].map(m => m[1]);
      return JSON.stringify({ scenes: acts.map((act, i) => ({
        visualPrompt: `${sheet}, ${act}, medium shot talking to the camera, vertical 9:16`,
        dialogue: `Dialog scene ${i + 1}.`, onScreenText: `Teks ${i + 1}`, cameraNotes: 'Medium shot.',
        handPosition: 'right hand holding the product, left hand relaxed'
      })) });
    };
  }, failOn);

  // ===== P6-4: pilih maksimal 3 format =====
  await page.evaluate(() => goToStep(3));
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await page.locator('#multi-format-toggle').check();
  assert.ok(await page.locator('#multi-format-panel').isVisible(), 'panel multi-format tampil');
  assert.ok(await page.locator('#btn-multi-format').isDisabled(), 'tombol nonaktif sebelum ada pilihan');
  for (const id of PICK) await page.locator(`[data-format-id="${id}"]`).click();
  await page.locator('[data-format-id="premium-tvc"]').click();
  assert.deepEqual(await page.evaluate(() => multiFormatPick), PICK, 'pilihan keempat ditolak');
  assert.ok((await page.locator('#toast-container').textContent()).includes('Maksimal 3 format'), 'pesan batas 3 format tampil');
  assert.equal(await page.locator('[data-format-id="ai-viral"] .format-badge').textContent(), 'Pilihan 1', 'kartu menandai urutan pilihan');
  assert.ok(await noHorizontalScroll(), 'Langkah 3 multi-format tanpa scroll horizontal di 375px');
  const btnBox = await page.locator('#btn-multi-format').boundingBox();
  assert.ok(btnBox.height >= 44, 'tombol buat multi-format minimal 44px');

  // ===== P6-4: tiga naskah dan storyboard dengan API palsu =====
  const before = await page.evaluate(() => {
    const p = getActiveProject();
    return { id: p.id, json: JSON.stringify({ formatId: p.formatId, script: p.script, storyboard: p.storyboard, product: p.product }), product: p.product, sheet: p.character.sheet, durationSec: p.durationSec, count: projects.length };
  });
  await installFakeAi();
  await page.evaluate(() => runMultiFormat());
  const multi = await page.evaluate(ids => {
    const made = projects.slice(0, ids.length);
    const scriptSystems = __ai.calls.filter(c => !c.jsonMode).map(c => c.system);
    return {
      count: projects.length,
      maxInFlight: __ai.maxInFlight,
      calls: __ai.calls.length,
      source: projects.find(p => p.id === getActiveProject().id),
      made: made.map((p, i) => ({
        id: p.id, formatId: p.formatId, product: p.product, sheet: p.character.sheet, durationSec: p.durationSec,
        title: projectTitle(p), script: p.script,
        scriptSystemMatches: scriptSystems[i] === scriptPromptsFor(p, false, scriptAngleById(p.scriptAngleUsed)).systemPrompt,
        storyboardHasDirection: __ai.calls.filter(c => c.jsonMode)[i].system.includes(FORMAT_MODES.find(f => f.id === p.formatId).direction),
        scriptHint: FORMAT_MODES.find(f => f.id === p.formatId).scriptHint,
        scriptSystem: scriptSystems[i],
        activities: p.storyboard.map((_, j) => sceneActivityClause(p, j)),
        activityIds: [0, 1, 2, 3].map(j => sceneActivityId(p, j)),
        prompts: p.storyboard.map(s => s.visualPrompt),
        out: p.storyboard.map((_, j) => realisticScenePrompt(p, j)),
        flow: p.storyboard.map(s => buildFlowPrompt(p, s)),
        image: buildSceneImagePrompt(p, 0)
      }))
    };
  }, PICK);
  assert.equal(multi.count, before.count + 3, '3 proyek baru dibuat');
  assert.equal(multi.maxInFlight, 1, 'permintaan AI dijalankan satu per satu');
  assert.equal(multi.calls, 6, 'dua permintaan per format');
  assert.deepEqual(multi.made.map(m => m.formatId), PICK, 'proyek baru sesuai urutan pilihan');
  const after = await page.evaluate(id => { const p = projects.find(x => x.id === id); return JSON.stringify({ formatId: p.formatId, script: p.script, storyboard: p.storyboard, product: p.product }); }, before.id);
  assert.equal(after, before.json, 'proyek asal tidak berubah');
  for (const m of multi.made) {
    assert.deepEqual(m.product, before.product, `${m.formatId}: produk sama dengan proyek asal`);
    assert.equal(m.sheet, before.sheet, `${m.formatId}: Character Sheet sama`);
    assert.equal(m.durationSec, before.durationSec, `${m.formatId}: durasi sama`);
    assert.ok(m.title.endsWith(` · ${await page.evaluate(id => FORMAT_MODES.find(f => f.id === id).title, m.formatId)}`), `${m.formatId}: nama proyek memuat format`);
    assert.ok(m.scriptSystemMatches, `${m.formatId}: aturan naskah sama persis dengan mode satu format`);
    if (m.scriptHint) assert.ok(m.scriptSystem.includes(m.scriptHint), `${m.formatId}: gaya naskah format ikut`);
    assert.equal(m.prompts.length, 4, `${m.formatId}: 4 scene`);
    assert.ok(m.storyboardHasDirection, `${m.formatId}: gaya visual format ikut ke penyusun storyboard`);
    m.prompts.forEach((prompt, i) => {
      assert.ok(prompt.startsWith(m.sheet), `${m.formatId}: scene ${i + 1} diawali Character Sheet (P1)`);
      assert.ok(prompt.includes(m.activities[i]), `${m.formatId}: scene ${i + 1} memakai aktivitas scene (P2)`);
      assert.ok(m.out[i].includes(HAND), `${m.formatId}: scene ${i + 1} kunci tangan (P3)`);
      assert.ok(!/\u2014/.test(m.out[i] + m.flow[i]), `${m.formatId}: scene ${i + 1} tanpa em dash`);
    });
    if (m.formatId === 'animasi') {
      // Sheet bawaan Scripta tidak memuat "shot on 35mm lens"; kata photorealistic tetap harus hilang.
      [...m.out, ...m.flow, m.image].forEach((t, i) => {
        assert.ok(!t.includes(SKIN), `animasi: prompt ${i + 1} tanpa kunci kulit realistis`);
        assert.ok(!/photorealistic/i.test(t), `animasi: prompt ${i + 1} tanpa kata photorealistic`);
        assert.ok(t.includes('stylized 3D animation'), `animasi: prompt ${i + 1} bergaya animasi`);
      });
    } else {
      m.out.forEach((t, i) => assert.ok(t.includes(SKIN) && t.includes('photorealistic'), `${m.formatId}: scene ${i + 1} tetap fotorealistis dengan kunci kulit (P3)`));
    }
    if (m.formatId === 'day-in-life') assert.deepEqual(m.activityIds, ['lari-pagi', 'duduk', 'makan', 'jalan-santai'], 'day in life: pola aktivitas satu hari');
  }
  assert.equal(await page.locator('#multi-format-progress [data-state="done"]').count(), 3, 'tiga status Selesai');
  await page.evaluate(() => { toggleProjectsDrawer(); });
  assert.ok((await page.locator('#projects-list').textContent()).includes('Scripta · AI viral'), 'daftar proyek menampilkan nama format');
  await page.evaluate(() => toggleProjectsDrawer());

  // Foto karakter ikut tersalin ke penyimpanan foto proyek baru.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(n => imageDb && projects.length === n, multi.count);
  await page.waitForFunction(ids => ids.every(id => projects.find(p => p.id === id)?.character.images?.[0]?.dataUrl), multi.made.map(m => m.id), { timeout: 10000 }).catch(() => {});
  const photos = await page.evaluate(ids => ids.map(id => Boolean(projects.find(p => p.id === id).character.images?.[0]?.dataUrl)), multi.made.map(m => m.id));
  assert.deepEqual(photos, [true, true, true], 'foto karakter ikut ke tiap proyek baru');

  // Buka dari daftar hasil langsung ke storyboard proyek itu.
  await page.evaluate(() => goToStep(3));
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await installFakeAi({ 'Format video: Testimoni': { status: 429 } });
  await page.evaluate(() => { setMultiFormatMode(true); multiFormatPick = ['premium-tvc', 'testimoni', 'podcast']; renderFormats(); });
  await page.evaluate(() => runMultiFormat());
  const partial = await page.evaluate(() => ({
    created: projects.slice(0, 2).map(p => p.formatId),
    failedText: document.querySelector('[data-multi-status="testimoni"]').textContent,
    failedState: document.querySelector('[data-multi-status="testimoni"]').dataset.state,
    quota: API_MESSAGES.quota
  }));
  assert.deepEqual(partial.created, ['premium-tvc', 'podcast'], 'satu format gagal, dua lainnya tetap dibuat');
  assert.equal(partial.failedState, 'failed', 'format yang gagal ditandai');
  assert.ok(partial.failedText.includes(partial.quota) && !partial.failedText.includes('429'), 'pesan gagal ramah, tanpa kode 429');
  await page.locator('#multi-format-progress [data-state="done"] button').first().click();
  assert.equal(await page.evaluate(() => [currentStep, getActiveProject().formatId].join()), '6,premium-tvc', 'tombol Buka membuka storyboard proyek itu');

  // Kunci salah: format sisanya tidak dicoba lagi.
  await page.evaluate(() => goToStep(3));
  await installFakeAi({ 'Format video': { status: 401 } });
  const keyFail = await page.evaluate(async () => {
    const n = projects.length;
    multiFormatPick = ['podcast', 'try-on'];
    await runMultiFormat();
    return { created: projects.length - n, calls: __ai.calls.length };
  });
  assert.deepEqual(keyFail, { created: 0, calls: 1 }, 'API Key salah menghentikan format berikutnya');

  // Tanpa API Key: naskah proyek dipakai ulang, storyboard contoh tetap jadi.
  const offline = await page.evaluate(async () => {
    apiSettings.gemini = ''; apiSettings.deepseek = '';
    const source = getActiveProject();
    const n = projects.length;
    multiFormatPick = ['ugc-review', 'asmr-product'];
    await runMultiFormat();
    return {
      created: projects.length - n,
      sameScript: projects.slice(0, 2).every(p => p.script === source.script),
      scenes: projects.slice(0, 2).map(p => p.storyboard.length),
      direction: projects[1].storyboard[0].visualPrompt.includes(FORMAT_MODES.find(f => f.id === 'asmr-product').direction)
    };
  });
  assert.deepEqual(offline, { created: 2, sameScript: true, scenes: [4, 4], direction: true }, 'mode tanpa API Key tetap menghasilkan proyek');
  await page.locator('#multi-format-toggle').uncheck();
  assert.ok(await page.locator('#multi-format-panel').isHidden(), 'panel tertutup saat mode dimatikan');

  // ===== P6-5: caption dan hashtag =====
  await page.evaluate(() => { activeProjectId = projects.find(p => p.product.name === 'Scripta' && !p.fromMultiFormat).id; loadActiveProjectIntoUI(); goToStep(7); });
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  assert.ok(await page.locator('#caption-panel').isVisible(), 'panel caption tampil di Langkah 7');
  assert.ok(await page.locator('#btn-copy-caption-all').isDisabled(), 'tombol salin nonaktif sebelum ada caption');
  assert.ok((await page.locator('#flow-scenes').textContent()).includes('Teks di layar untuk CapCut'), 'teks CapCut per scene tetap ada');
  await page.getByRole('button', { name: 'Buat caption', exact: true }).click();
  const offlineCaption = await page.evaluate(() => ({ c: getActiveProject().caption, full: composeCaption(getActiveProject().caption), box: document.getElementById('caption-text').value }));
  assert.ok(offlineCaption.full.length > 0 && offlineCaption.full.length <= 2200, 'caption contoh maksimal 2.200 karakter');
  assert.ok(offlineCaption.c.text.includes('Scripta'), 'caption memuat nama produk');
  assert.ok(offlineCaption.c.hashtags.length >= 3 && offlineCaption.c.hashtags.length <= 5, 'hashtag 3 sampai 5');
  assert.ok(offlineCaption.c.hashtags.every(t => /^#[\p{L}\p{N}_]+$/u.test(t)), 'hashtag valid');
  assert.equal(new Set(offlineCaption.c.hashtags.map(t => t.toLowerCase())).size, offlineCaption.c.hashtags.length, 'hashtag tidak ganda');
  assert.ok(!/\u2014/.test(offlineCaption.full), 'caption tanpa em dash');
  assert.equal(offlineCaption.box, offlineCaption.c.text, 'caption tampil di kotak teks');

  // Jawaban AI yang kepanjangan, ber-em dash, dan kebanyakan hashtag dirapikan.
  const ai = await page.evaluate(async () => {
    requestText = window.__realRequestText;
    apiSettings.deepseek = 'uji'; apiSettings.textProvider = 'deepseek';
    let body = null;
    const original = fetchWithBackoff;
    const long = ('Kalimat caption yang cukup panjang untuk menguji batas Instagram \u2014 tetap jujur. ').repeat(40) + ' #nyelip';
    fetchWithBackoff = async (url, options) => {
      body = JSON.parse(options.body);
      return { choices: [{ message: { content: JSON.stringify({ caption: long, hashtags: Array.from({ length: 40 }, (_, i) => `#tag${i % 30}`) }) } }] };
    };
    await generateCaption();
    fetchWithBackoff = original;
    apiSettings.deepseek = ''; apiSettings.textProvider = 'auto';
    const c = getActiveProject().caption;
    return { system: body.messages[0].content, full: composeCaption(c), c };
  });
  assert.ok(!ai.system.includes('properti scenes') && ai.system.includes('properti caption'), 'petunjuk JSON caption tidak meminta scenes');
  assert.ok(ai.full.length <= 2200, 'caption AI dipotong sampai 2.200 karakter');
  assert.ok(!/\u2014/.test(ai.full), 'em dash dari AI dibuang');
  assert.equal(ai.c.hashtags.length, 5, 'hashtag dibatasi 5');
  assert.ok(ai.c.hashtags.includes('#tag0') && !ai.c.text.includes('#nyelip'), 'hashtag yang nyelip di teks dipindah keluar');

  // Tombol salin mengirim teks yang benar.
  await page.evaluate(() => { window.__copied = []; copyTextValue = text => __copied.push(text); });
  await page.getByRole('button', { name: 'Salin caption', exact: true }).click();
  await page.getByRole('button', { name: 'Salin hashtag', exact: true }).click();
  await page.getByRole('button', { name: 'Salin semua', exact: true }).click();
  const copied = await page.evaluate(() => ({ got: __copied, c: getActiveProject().caption, full: composeCaption(getActiveProject().caption) }));
  assert.deepEqual(copied.got, [copied.c.text, copied.c.hashtags.join(' '), copied.full], 'salin caption, hashtag, dan semua');
  assert.ok(await noHorizontalScroll(), 'Langkah 7 dengan caption tanpa scroll horizontal di 375px');

  // Hitungan karakter memberi tanda bila lewat batas, dan catatan saat naskah berubah.
  await page.locator('#caption-text').fill('a'.repeat(2300));
  assert.equal(await page.locator('#caption-count').getAttribute('data-over'), 'true', 'tanda lewat 2.200 karakter');
  assert.ok(await page.locator('#caption-stale-note').isHidden(), 'catatan caption usang tersembunyi');
  await page.evaluate(() => { getActiveProject().script += '\nTambahan kalimat.'; renderCaptionPanel(); });
  assert.ok(await page.locator('#caption-stale-note').isVisible(), 'catatan muncul setelah naskah berubah');
  await page.evaluate(() => { getActiveProject().caption.text = 'Caption final untuk backup.'; saveToStorage(); renderCaptionPanel(); });

  // Caption ikut Prompt Formula dan backup.
  const formula = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadPromptFormulaTxt())]).then(([d]) => d.path()).then(p => readFile(p, 'utf8'));
  assert.ok(formula.includes('CAPTION INSTAGRAM') && formula.includes('Caption final untuk backup.'), 'caption ikut Prompt Formula');
  const backup = await Promise.all([page.waitForEvent('download'), page.evaluate(() => exportBackup())]).then(([d]) => d.path()).then(p => readFile(p, 'utf8'));
  const total = await page.evaluate(() => projects.length);
  await page.locator('#backup-file-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await page.waitForFunction(n => projects.length === n * 2, total);
  const restored = await page.evaluate(n => ({
    caption: projects.slice(0, n).find(p => p.caption?.text === 'Caption final untuk backup.')?.caption,
    multi: projects.slice(0, n).filter(p => p.fromMultiFormat).length
  }), total);
  assert.ok(restored.caption && restored.caption.hashtags.length === 5, 'caption dan hashtag pulih dari backup');
  assert.equal(restored.multi, 7, 'penanda proyek multi-format pulih dari backup');

  assert.deepEqual(errors, [], 'aplikasi tanpa pageerror');

  // ===== P6-6: bab Jual jasa di Panduan PDF =====
  const dir = mkdtempSync(join(tmpdir(), 'panduan-uji-'));
  try {
    copyFileSync(resolve('docs/panduan/panduan.html'), join(dir, 'panduan.html'));
    cpSync(resolve('docs/panduan/shots'), join(dir, 'shots'), { recursive: true });
    cpSync(resolve('static/fonts'), join(dir, 'fonts'), { recursive: true });
    const guide = await context.newPage();
    await guide.setViewportSize({ width: 1000, height: 1200 });
    await guide.goto(pathToFileURL(join(dir, 'panduan.html')).href, { waitUntil: 'networkidle' });
    await guide.evaluate(() => document.fonts.ready);
    const g = await guide.evaluate(() => {
      const pages = [...document.querySelectorAll('.page')];
      return {
        versi: document.documentElement.dataset.versi,
        feet: pages.map(p => p.querySelector('.foot b')?.textContent ?? null),
        toc: [...document.querySelectorAll('.toc li')].map(li => ({ n: li.querySelector('.n').textContent, t: li.querySelector('.t').textContent, p: Number(li.querySelector('.p').textContent) })),
        babOf: pages.map(p => p.querySelector('.bab-no')?.textContent ?? null),
        h2: pages.map(p => p.querySelector('h2')?.textContent ?? ''),
        text: document.body.innerText,
        priceRows: [...document.querySelectorAll('.price-row:not(.price-head)')].map(r => r.textContent),
        overflow: pages.map((p, i) => {
          const foot = p.querySelector('.foot, .cover-foot');
          const bottom = Math.max(...[...p.children].filter(c => c !== foot).map(c => c.getBoundingClientRect().bottom));
          return bottom > foot.getBoundingClientRect().top + 1 ? i + 1 : null;
        }).filter(Boolean)
      };
    });
    await guide.close();
    const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
    // 13g: panduan boleh tertinggal satu rilis (isi panduan tidak diubah di paket perbaikan),
    // tapi tidak boleh lebih baru dari aplikasi.
    const versiAngka = v => v.split('.').map(Number).reduce((sum, part) => sum * 1000 + part, 0);
    assert.ok(/^\d+\.\d+\.\d+$/.test(g.versi) && versiAngka(g.versi) <= versiAngka(pkg.version), `versi panduan ${g.versi} tidak lebih baru dari aplikasi ${pkg.version}`);
    assert.equal(g.feet.length, 11, 'panduan 11 halaman');
    assert.deepEqual(g.feet.slice(1), ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11'], 'nomor halaman berurutan');
    g.toc.forEach(item => assert.equal(g.babOf[item.p - 1], item.n, `daftar isi bab ${item.n} menunjuk halaman ${item.p} yang benar`));
    const jual = g.toc.find(item => item.t === 'Menjual jasa video iklan ke brand');
    assert.ok(jual && g.h2[jual.p - 1] === 'Menjual jasa video iklan ke brand', 'bab Jual jasa ada di daftar isi dan halamannya');
    assert.equal(g.priceRows.length, 4, 'tabel harga 4 paket');
    g.priceRows.forEach(row => assert.ok(/Rp\s?\d/.test(row), 'tiap paket punya patokan harga'));
    for (const must of ['Yang diserahkan ke klien', 'Contoh teks penawaran', 'Hitung modalmu dulu', 'Jujur dan aman', '24 pendekatan cerita']) {
      assert.ok(g.text.includes(must), `panduan memuat "${must}"`);
    }
    assert.ok(!/\u2014/.test(g.text), 'panduan tanpa em dash');
    assert.ok(!/revolusioner|canggih|seamless|tak tertandingi|dijamin|pasti untung|passive income|juta per bulan/i.test(g.text), 'panduan tanpa klaim penghasilan atau kata klise');
    assert.deepEqual(g.overflow, [], 'isi tidak menabrak kaki halaman');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }

  console.log('Uji P6b lolos: multi-format (maks. 3, berurutan, P1-P3, gagal sebagian, tanpa API Key, foto ikut), caption (2.200 karakter, 5 hashtag, salin, CapCut tetap, backup), bab Jual jasa di panduan.');
} finally {
  await browser.close();
}
