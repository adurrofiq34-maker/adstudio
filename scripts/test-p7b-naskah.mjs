// Uji P7b bagian naskah: mode dialog dua orang di Langkah 2 sampai 4. Label pembicara
// dibaca kode (nama, a/b, 1/2, Tokoh 1/2), ganti nama ikut mengganti label, ambang
// 10 sampai 22 kata dan maksimal 2 giliran per adegan, contoh Scripta untuk 4/6/8/10
// adegan, format khusus 1 orang, dan proyek 1 orang tetap sama persis.
// Tanpa API Key dan tanpa Flow (AI ditiru). Butuh: npm run build.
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
  const lastToast = () => page.evaluate(() => document.getElementById('toast-container').lastElementChild?.textContent || '');
  const pickCast = mode => page.locator(`label:has(input[name="cast-mode"][value="${mode}"])`).click();

  // Keluaran proyek 1 orang sebelum mode dialog disentuh (pembanding regresi).
  const soloOutputs = () => page.evaluate(() => {
    const proj = getActiveProject();
    const angle = SCRIPT_ANGLES.find(item => item.id === 'masalah');
    let copied = '';
    const original = copyTextValue;
    copyTextValue = text => { copied = text; };
    copyAllPrompts();
    copyTextValue = original;
    return {
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(scene => buildFlowPrompt(proj, scene)),
      still: proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i)),
      script: scriptPromptsFor(proj, false, angle).systemPrompt + scriptPromptsFor(proj, false, angle).userQuery,
      board: storyboardPromptsFor(proj).systemPrompt + storyboardPromptsFor(proj).userQuery,
      voice: proj.storyboard.map((scene, i) => voiceDirection(proj, scene, i)),
      copied,
      keys: Object.keys(proj).sort().join(','),
      flowKeys: Object.keys(ensureFlowState(proj)).sort().join(',')
    };
  });
  const before = await soloOutputs();
  const savedBoard = await page.evaluate(() => JSON.stringify(getActiveProject().storyboard));
  assert.ok(!before.keys.includes('cast') && !before.keys.includes('character2'), 'proyek 1 orang tanpa field dua orang');

  // ===== Langkah 2: pilih 2 orang =====
  await page.evaluate(() => goToStep(2));
  assert.equal(await page.locator('#cast-duo-panel').isVisible(), false, 'panel dua orang tersembunyi di mode 1 orang');
  await pickCast('duo');
  await page.waitForFunction(() => getActiveProject().cast?.mode === 'duo');
  const cast = await page.evaluate(() => ({ cast: getActiveProject().cast, b: getActiveProject().character2.gender, format: getActiveProject().formatId }));
  assert.deepEqual(cast.cast.names, { a: 'Rina', b: 'Dimas' }, 'nama bawaan mengikuti jenis kelamin');
  assert.equal(cast.b, 'Laki-laki', 'Tokoh 2 bawaan dibuat berbeda dari Tokoh 1');
  assert.equal(cast.format, 'ugc-review', 'format yang cocok untuk dua orang tidak diganti');
  assert.equal(await page.locator('#cast-duo-panel').isVisible(), true, 'panel dua orang tampil');
  assert.equal(await page.locator('#cast-tab-b').textContent(), 'Tokoh 2 · Dimas', 'tab Tokoh 2 berlabel nama');
  assert.ok(await noHorizontalScroll(), 'Langkah 2 dua orang tanpa scroll horizontal di 375px');

  // ===== Pembaca naskah dialog =====
  const parsed = await page.evaluate(() => {
    const proj = getActiveProject();
    const run = text => parseDuoScript(proj, text);
    return {
      aliases: run('Rina: satu\nDimas: dua\n\nrina : tiga\nB: empat\n\nTokoh 2: lima\n1: enam').blocks,
      merged: run('Rina: satu\nRina: dua\nDimas: tiga').blocks,
      unknown: run('Budi: halo semua\nRina: hai'),
      unlabeled: run('Dimas: kamu tahu?\nbaris tanpa nama di sini'),
      strip: stripSpeakerLabels(proj, 'Rina: halo kamu\nDimas: hai juga'),
      timing: [
        duoTiming([{ speaker: 'b', text: 'satu dua tiga empat lima' }, { speaker: 'a', text: 'enam tujuh delapan sembilan sepuluh sebelas dua belas' }]),
        duoTiming([{ speaker: 'a', text: 'satu dua tiga' }]),
        duoTiming([{ speaker: 'a', text: Array(23).fill('kata').join(' ') }]),
        duoTiming([{ speaker: 'a', text: 'satu dua tiga empat' }, { speaker: 'b', text: 'lima enam tujuh delapan' }, { speaker: 'a', text: 'sembilan sepuluh sebelas dua belas' }])
      ],
      split2: duoScenesFromScript(proj, 'Rina: satu dua\nDimas: tiga empat\n\nRina: lima enam\nDimas: tujuh delapan', 4).map(lines => lines.length),
      split8: duoScenesFromScript(proj, 'Rina: a\nDimas: b\nRina: c\nDimas: d\n\nRina: e\nDimas: f\nRina: g\nDimas: h', 2).map(lines => lines.length)
    };
  });
  assert.deepEqual(parsed.aliases.map(block => block.map(line => line.speaker).join('')), ['ab', 'ab', 'ba'], 'label nama, huruf kecil, a/b, Tokoh 2, dan angka dikenali');
  assert.deepEqual(parsed.merged.map(block => block.map(line => `${line.speaker}:${line.text}`)), [['a:satu dua', 'b:tiga']], 'baris berurutan dari pembicara yang sama digabung');
  assert.equal(parsed.unknown.issues[0].type, 'unknown', 'label tidak dikenal dicatat');
  assert.equal(parsed.unknown.issues[0].label, 'Budi', 'label tidak dikenal disebut');
  assert.equal(parsed.unlabeled.issues[0].type, 'unlabeled', 'baris tanpa nama dicatat');
  assert.deepEqual(parsed.unlabeled.blocks[0].map(line => line.speaker), ['b', 'a'], 'baris tanpa nama jadi giliran lawan bicara');
  assert.equal(parsed.strip, 'halo kamu\nhai juga', 'label nama dibuang untuk hitung kata');
  assert.deepEqual(parsed.timing.map(t => t.status), ['ok', 'short', 'long', 'turns'], 'ambang 10 sampai 22 kata dan maksimal 2 giliran');
  assert.equal(parsed.timing[0].words, 13, 'kata dihitung tanpa label');
  assert.deepEqual(parsed.split2, [1, 1, 1, 1], '2 adegan dibagi rata ke 4 scene');
  assert.deepEqual(parsed.split8, [4, 4], '2 adegan tetap 2 scene');

  // ===== Contoh dialog Scripta untuk 4, 6, 8, dan 10 adegan =====
  const samples = await page.evaluate(() => {
    const proj = getActiveProject();
    return [4, 6, 8, 10].map(count => {
      const text = duoSampleScript(proj, count);
      const { blocks, issues } = parseDuoScript(proj, text);
      return { count, blocks: blocks.length, issues: issues.length, scenes: blocks.map(lines => ({ first: lines[0].speaker, ...duoTiming(lines) })), dash: text.includes('\u2014') };
    });
  });
  for (const sample of samples) {
    assert.equal(sample.blocks, sample.count, `contoh ${sample.count} adegan punya ${sample.count} blok`);
    assert.equal(sample.issues, 0, `contoh ${sample.count} adegan tanpa label asing`);
    assert.equal(sample.dash, false, 'contoh tanpa em dash');
    sample.scenes.forEach((scene, i) => {
      assert.equal(scene.status, 'ok', `contoh ${sample.count} adegan, scene ${i + 1}: ${scene.words} kata, ${scene.turns} giliran`);
      assert.ok(scene.words >= 12 && scene.words <= 21, `contoh scene ${i + 1} di rentang ideal (${scene.words})`);
      assert.equal(scene.first, 'b', 'Tokoh 2 membuka, Tokoh 1 menjawab');
    });
  }

  // ===== Ganti nama: label naskah ikut, nama kembar ditolak =====
  await page.evaluate(() => {
    const proj = getActiveProject();
    proj.script = duoSampleScript(proj);
    updateScriptUI();
  });
  await page.locator('#cast-name-a').fill('Nina');
  await page.locator('#cast-name-a').dispatchEvent('change');
  const renamed = await page.evaluate(() => ({ script: getActiveProject().script, tab: document.getElementById('cast-tab-a').textContent }));
  assert.ok(renamed.script.includes('\nNina: ') && !renamed.script.includes('Rina:'), 'label Rina di naskah ikut jadi Nina');
  assert.equal(renamed.tab, 'Tokoh 1 · Nina', 'tab ikut nama baru');
  await page.locator('#cast-name-b').fill('nina');
  await page.locator('#cast-name-b').dispatchEvent('change');
  assert.equal(await page.evaluate(() => castName(getActiveProject(), 'b')), 'Dimas', 'nama yang sama dengan Tokoh 1 ditolak');
  assert.equal(await page.locator('#cast-name-b').inputValue(), 'Dimas', 'kolom nama kembali ke nama lama');
  await page.locator('#cast-name-a').fill('Rina');
  await page.locator('#cast-name-a').dispatchEvent('change');
  assert.ok(await page.evaluate(() => getActiveProject().script.startsWith('Dimas: ') && getActiveProject().script.includes('\nRina: ')), 'nama dikembalikan, label ikut');

  // ===== Langkah 3: format khusus 1 orang =====
  await page.evaluate(() => goToStep(3));
  for (const id of ['pov-hand', 'unboxing-pov', 'mirror-selfie', 'asmr-product']) {
    const card = page.locator(`[data-format-id="${id}"]`);
    assert.equal(await card.isDisabled(), true, `${id} tidak bisa dipilih di mode dua orang`);
    assert.ok((await card.textContent()).includes('Khusus 1 orang'), `${id} berlabel Khusus 1 orang`);
  }
  assert.equal(await page.locator('[data-format-id="podcast"]').isDisabled(), false, 'Gaya podcast tetap bisa dipilih');
  await page.evaluate(() => selectFormat('pov-hand'));
  assert.equal(await page.evaluate(() => getActiveProject().formatId), 'ugc-review', 'selectFormat ditahan untuk format 1 orang');
  await page.evaluate(() => { multiFormatPick = []; toggleMultiFormat('mirror-selfie'); toggleMultiFormat('podcast'); });
  assert.deepEqual(await page.evaluate(() => multiFormatPick), ['podcast'], 'multi-format menolak format 1 orang');
  await page.evaluate(() => { multiFormatPick = []; });
  assert.ok(await noHorizontalScroll(), 'Langkah 3 tanpa scroll horizontal');

  // Format 1 orang yang sudah terpilih diganti Gaya podcast saat pindah ke 2 orang.
  await page.evaluate(() => { setCastMode('solo'); selectFormat('pov-hand'); setCastMode('duo'); });
  const switched = { format: await page.evaluate(() => getActiveProject().formatId), toast: await lastToast() };
  assert.equal(switched.format, 'podcast', 'format 1 orang diganti Gaya podcast');
  assert.ok(switched.toast.includes('khusus 1 orang') && switched.toast.includes('Gaya podcast'), `toast menjelaskan penggantian: ${switched.toast}`);

  // ===== Langkah 4: petunjuk, contoh, hitung kata, dan peringatan =====
  await page.evaluate(() => goToStep(4));
  assert.equal(await page.locator('#script-duo-hint').isVisible(), true, 'petunjuk naskah dialog tampil');
  assert.ok((await page.locator('#script-duo-example').textContent()).startsWith('Dimas: '), 'contoh format memakai nama tokoh');
  assert.ok((await page.locator('#script-editor').getAttribute('placeholder')).startsWith('Dimas: '), 'placeholder editor format dialog');
  await page.evaluate(() => { getActiveProject().script = ''; updateScriptUI(); });
  await page.locator('#btn-duo-sample').click();
  const sampleUi = await page.evaluate(() => ({
    value: document.getElementById('script-editor').value,
    sample: duoSampleScript(getActiveProject()),
    badge: document.getElementById('word-count-badge').textContent,
    rows: [...document.querySelectorAll('[data-scene-timing]')].map(li => li.textContent),
    note: document.querySelector('#script-scene-timing .scene-timing-note')?.textContent || ''
  }));
  assert.equal(sampleUi.value, sampleUi.sample, 'tombol contoh mengisi dialog Scripta');
  assert.ok(/^69 kata \(patokan ~60 kata\)$/.test(sampleUi.badge), `hitung kata tanpa label: ${sampleUi.badge}`);
  assert.equal(sampleUi.rows.length, 4, 'empat baris panjang dialog');
  assert.ok(sampleUi.rows.every(row => row.includes('2 giliran') && row.includes('Pas')), 'setiap scene contoh pas dan 2 giliran');
  assert.equal(sampleUi.note, '', 'contoh tanpa peringatan');
  assert.ok(await noHorizontalScroll(), 'Langkah 4 tanpa scroll horizontal');

  const timingNote = () => page.evaluate(() => document.querySelector('#script-scene-timing .scene-timing-note')?.textContent || '');
  await page.locator('#script-editor').fill('Dimas: Kamu udah coba belum?\nRina: Udah dong, enak banget dipakai tiap hari.\n\nDimas: Serius nih kamu nggak bohong?\nRina: Serius, coba aja sendiri biar percaya ya.\n\nDimas: Oke deh aku coba sekarang juga ya.\nRina: Mantap, nanti cerita hasilnya ke aku.');
  assert.ok((await timingNote()).includes('Naskah berisi 3 adegan, jadi baris dialognya dibagi otomatis ke 4 scene'), 'jumlah adegan tidak pas diberi tahu');
  await page.locator('#script-editor').fill('Dimas: Ini kalimat yang sangat panjang sekali untuk satu adegan karena terus bertambah tanpa henti sampai lewat batas aman dua orang ya\nRina: Iya.\nDimas: Lagi.\n\nBudi: Halo kamu apa kabar hari ini\nbaris tanpa nama pembicara di sini ya\n\nRina: Pendek.\n\nDimas: Oke deh aku coba sekarang juga ya.\nRina: Mantap, nanti cerita hasilnya ke aku.');
  const warn = await timingNote();
  assert.ok(!warn.includes('Naskah berisi'), 'empat adegan tidak dibagi ulang');
  assert.ok(warn.includes('kurang dari 10 kata'), 'adegan terlalu pendek diberi tahu');
  assert.ok(warn.includes('Label "Budi" tidak dikenal'), 'label asing diberi tahu');
  assert.ok(warn.includes('1 baris belum punya nama pembicara'), 'baris tanpa nama diberi tahu');
  assert.ok(warn.includes('lebih dari 22 kata'), 'adegan terlalu panjang diberi tahu');
  assert.ok(warn.includes('lebih dari 2 giliran'), 'giliran berlebih diberi tahu');
  assert.ok(!warn.includes('\u2014'), 'peringatan tanpa em dash');

  // ===== Prompt penulis naskah dialog dan AI tiruan =====
  const prompts = await page.evaluate(() => {
    const proj = getActiveProject();
    const { systemPrompt, userQuery } = scriptPromptsFor(proj, false, SCRIPT_ANGLES.find(item => item.id === 'masalah'));
    return { systemPrompt, userQuery };
  });
  for (const part of ['"Rina:" atau "Dimas:"', 'Tepat 4 adegan, dipisah satu baris kosong', '1 atau 2 giliran bicara saja, total 12 sampai 18 kata', 'Jangan lebih dari 22 kata', 'satu-satunya yang memegang produk', 'Wawancara atau tanya jawab', 'Sudut cerita wajib: Masalah dulu']) {
    assert.ok(prompts.systemPrompt.includes(part), `prompt naskah dialog memuat: ${part}`);
  }
  assert.ok(prompts.userQuery.includes('- Rina: Perempuan') && prompts.userQuery.includes('- Dimas: Laki-laki'), 'kedua tokoh disebut di permintaan');
  assert.ok(!prompts.systemPrompt.includes('\u2014') && !prompts.userQuery.includes('\u2014'), 'prompt naskah tanpa em dash');

  const aiScript = await page.evaluate(async () => {
    const proj = getActiveProject();
    const original = requestText;
    apiSettings.deepseek = 'uji';
    requestText = async () => '**Dimas:** Kamu kok kelihatan santai banget?\n- rina: Soalnya naskahku udah jadi dari pagi.\n\n\nAdegan 2\nB: Pakai apa?\nTokoh 1: Scripta, isi sekali langsung jadi.';
    try { return await writeScriptFor(proj); }
    finally { requestText = original; apiSettings.deepseek = ''; }
  });
  assert.equal(aiScript, 'Dimas: Kamu kok kelihatan santai banget?\nRina: Soalnya naskahku udah jadi dari pagi.\n\nDimas: Pakai apa?\nRina: Scripta, isi sekali langsung jadi.', 'naskah AI dirapikan: tanpa markdown, label persis, judul adegan dibuang');

  // ===== Kembali ke 1 orang: keluaran sama persis dengan sebelum mode dialog =====
  await page.evaluate(() => goToStep(2));
  await pickCast('solo');
  await page.waitForFunction(() => getActiveProject().cast?.mode === 'solo');
  assert.equal(await page.locator('#cast-duo-panel').isVisible(), false, 'panel dua orang tersembunyi lagi');
  await page.evaluate(() => {
    const proj = getActiveProject();
    const fresh = createDefaultScriptaProject();
    proj.script = fresh.script;
    applyFormatToProject(proj, 'ugc-review');
    updateScriptUI();
  });
  // Contoh dialog mengosongkan storyboard (seperti Tulis naskah), jadi storyboard asal dipasang lagi.
  await page.evaluate(board => { getActiveProject().storyboard = JSON.parse(board); }, savedBoard);
  const after = await soloOutputs();
  for (const key of ['copy', 'flow', 'still', 'script', 'board', 'voice', 'copied']) {
    assert.deepEqual(after[key], before[key], `keluaran 1 orang tidak berubah: ${key}`);
  }
  assert.equal(after.flowKeys, before.flowKeys, 'state Flow 1 orang tanpa nama Tokoh 2');
  assert.ok(!(await page.evaluate(() => buildFlowPrompt(getActiveProject(), getActiveProject().storyboard[0]))).includes('Two people'), 'prompt 1 orang tanpa blok dua orang');

  assert.deepEqual(errors, [], 'tanpa pageerror');
  console.log('Uji P7b naskah lolos: pilih 2 orang (nama bawaan, Tokoh 2 berbeda), pembaca label (nama, a/b, 1/2, Tokoh 1/2, gabung, label asing, tanpa nama), ambang 10-22 kata dan 2 giliran, contoh Scripta 4/6/8/10 adegan, ganti nama ikut label, format khusus 1 orang (kartu, multi-format, ganti otomatis ke podcast), Langkah 4 (petunjuk, contoh, hitung tanpa label, peringatan), prompt naskah dialog, AI dirapikan, kembali ke 1 orang tanpa perubahan, 375px.');
} finally {
  await browser.close();
}
