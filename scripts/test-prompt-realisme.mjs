// Uji P3: kunci realisme di prompt (tangan, kulit, HP, latar), panjang dialog per scene,
// dan ejaan bunyi nama produk. Butuh: npm run build.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { pasangLisensiUji } from './lisensi.mjs';
import { bukaGrup } from './grup-v4.mjs';

const HANDS = 'only two hands, each with five fingers, correct anatomy, no extra limbs';
const SKIN = 'natural skin texture true to the character reference, keep the natural variation in skin tone, no added blemishes, no smoothing or airbrushed plastic skin';
const SCREEN = 'phone screen facing the camera showing the app interface';
const SOUND = 'Scripta, pronounced SKRIP-ta';
const count = (text, part) => text.split(part).length - 1;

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
  const url = pathToFileURL(resolve('dist/studio/index.html')).href;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);

  const outputs = () => page.evaluate(() => {
    const proj = getActiveProject();
    return {
      stored: proj.storyboard.map(s => s.visualPrompt),
      copy: proj.storyboard.map((_, i) => realisticScenePrompt(proj, i)),
      flow: proj.storyboard.map(s => buildFlowPrompt(proj, s)),
      image: proj.storyboard.map((_, i) => buildSceneImagePrompt(proj, i)),
      backgrounds: proj.storyboard.map((_, i) => sceneBackground(proj, i))
    };
  });

  // 1. Contoh Scripta: setiap keluaran memuat kunci tangan, kulit, dan latar tepat sekali.
  // 13y-1 (K3): Scripta tidak lagi di trotoar; adegan 2 dipindah ke Jalan santai di sini supaya
  // kunci trotoar yang sama tetap teruji.
  await page.evaluate(() => setSceneActivity(1, 'jalan-santai'));
  let o = await outputs();
  for (const [name, list] of Object.entries({ copy: o.copy, flow: o.flow, image: o.image })) {
    list.forEach((text, i) => {
      assert.equal(count(text, HANDS), 1, `${name} scene ${i + 1}: klausul tangan sekali`);
      assert.equal(count(text, SKIN), 1, `${name} scene ${i + 1}: klausul kulit sekali`);
      assert.ok(text.includes(`background locked to ${o.backgrounds[i]} for the whole clip`), `${name} scene ${i + 1}: latar terkunci`);
    });
  }
  assert.ok(o.copy[1].includes('the same quiet tree-lined sidewalk'), 'scene jalan santai terkunci di trotoar yang sama');
  assert.ok(o.copy[2].includes('background locked to a warm wooden work desk'), 'scene latar favorit terkunci di latar favorit');
  o.stored.forEach((p, i) => assert.ok(!p.includes(HANDS), `scene ${i + 1}: kunci tidak ditanam di prompt tersimpan`));
  assert.ok(o.copy.every(p => p.endsWith('no on-screen text, no subtitles, no watermark')), 'penjaga teks layar tetap di akhir');
  // Posisi tangan eksplisit di setiap scene contoh.
  o.stored.forEach((p, i) => assert.match(p, /(left|right) (hand|index finger)/, `contoh scene ${i + 1} punya posisi tangan`));

  // 2. HP: hanya scene yang menyebut HP, warna default hitam matte, layar menghadap kamera.
  assert.ok(o.copy[1].includes(`the smartphone is a matte black phone, ${SCREEN}`), 'scene 2 (HP) terkunci hitam matte');
  assert.ok(o.flow[1].includes(SCREEN), 'prompt Flow scene 2 memuat layar menghadap kamera');
  // 13y-1: hook (scene 1) kini memegang HP dengan layar aplikasi menghadap kamera.
  assert.ok(o.copy[0].includes(`the smartphone is a matte black phone, ${SCREEN}`), 'scene 1 (hook, HP terlihat) terkunci hitam matte');

  // Salin dua kali tetap satu klausul.
  await page.evaluate(() => goToStep(6));
  await page.evaluate(() => {
    const proj = getActiveProject();
    proj.storyboard[1].visualPrompt = realisticScenePrompt(proj, 1);
  });
  o = await outputs();
  assert.equal(count(o.copy[1], HANDS), 1, 'prompt yang sudah memuat kunci tidak digandakan');
  assert.equal(count(o.copy[1], SCREEN), 1, 'klausul HP tidak digandakan');

  // Ganti warna HP lewat Langkah 1.
  await page.evaluate(() => goToStep(1));
  assert.equal(await page.locator('#prod-phone-color').inputValue(), 'hitam-matte', 'menu warna HP default hitam matte');
  await page.getByLabel('Warna HP di video').selectOption('putih');
  o = await outputs();
  // Prompt scene 2 tadi menyimpan kunci hitam, jadi pakai scene 2 contoh baru untuk cek warna.
  const white = await page.evaluate(() => {
    const proj = getActiveProject();
    proj.storyboard[1].visualPrompt = createDefaultScriptaProject().storyboard[1].visualPrompt;
    return realisticScenePrompt(proj, 1);
  });
  assert.ok(white.includes(`the smartphone is a white phone, ${SCREEN}`), 'warna HP pilihan dipakai');
  assert.ok(!white.includes('matte black'), 'warna lama tidak ikut');

  // Mirror selfie: warna tetap dikunci, tapi layar tidak dipaksa menghadap kamera.
  const mirror = await page.evaluate(() => {
    const proj = getActiveProject();
    const before = proj.formatId;
    proj.formatId = 'mirror-selfie';
    const text = realisticScenePrompt(proj, 1);
    proj.formatId = before;
    return text;
  });
  assert.ok(mirror.includes('the smartphone is a white phone') && !mirror.includes(SCREEN), 'mirror selfie tanpa layar menghadap kamera');

  // 3. Ejaan bunyi nama produk.
  assert.equal(await page.locator('#prod-pronunciation').inputValue(), 'SKRIP-ta', 'contoh Scripta punya cara baca');
  o = await outputs();
  assert.ok(o.flow[1].includes(`Pronunciation guide: ${SOUND}.`), 'scene yang menyebut Scripta memuat ejaan bunyi');
  assert.ok(!o.flow[0].includes('pronounced'), 'scene tanpa nama produk tanpa ejaan bunyi');
  await bukaGrup(page, '#product-adv');
  await page.locator('#prod-pronunciation').fill('');
  o = await outputs();
  assert.ok(o.flow.every(p => !p.includes('pronounced')), 'kolom kosong: tanpa ejaan bunyi');
  await page.locator('#prod-pronunciation').fill('SKRIP-ta');

  // 4. Prompt Formula dan salin semua.
  await page.evaluate(() => goToStep(6));
  const download = await Promise.all([page.waitForEvent('download'), page.evaluate(() => downloadPromptFormulaTxt())]).then(([item]) => item);
  const formula = await readFile(await download.path(), 'utf8');
  assert.ok(formula.includes(HANDS) && formula.includes(SKIN), 'Prompt Formula memuat kunci realisme');
  assert.ok(formula.includes('Warna HP di video: Putih') && formula.includes(`Cara baca: ${SOUND}`), 'Prompt Formula memuat warna HP dan cara baca');
  assert.ok(formula.includes('Panjang dialog:'), 'Prompt Formula memuat panjang dialog');

  // 5. Langkah 6: kunci realisme dan lencana durasi terlihat.
  await page.evaluate(() => { const proj = getActiveProject(); proj.storyboard = createDefaultScriptaProject().storyboard; saveToStorage(); renderStoryboard(); });
  const note = page.locator('[data-realism-note="0"]');
  assert.ok((await note.textContent()).includes(HANDS), 'catatan kunci realisme di Langkah 6');
  assert.equal(await page.locator('#storyboard-film-sheet [data-timing]').count(), 4, 'lencana durasi di keempat scene');
  assert.equal(await page.locator('#storyboard-film-sheet [data-timing="ok"]').count(), 4, 'dialog contoh Scripta pas 6 sampai 8 detik');
  assert.equal(await page.locator('#storyboard-film-sheet').getByText(`Cara baca ikut di prompt: ${SOUND}`).count(), 2, 'cara baca tampil di dialog scene 2 dan 4');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Langkah 6 tanpa scroll horizontal');

  // 6. Langkah 5: peringatan dialog terlalu pendek dan terlalu panjang.
  await page.evaluate(() => goToStep(5));
  assert.equal(await page.locator('#script-scene-timing [data-timing="ok"]').count(), 4, 'naskah contoh tanpa peringatan');
  assert.equal(await page.locator('#script-scene-timing .scene-timing-note').count(), 0, 'tanpa catatan peringatan untuk contoh');
  const long = Array.from({ length: 30 }, (_, i) => `kata${i}`).join(' ');
  const mid = Array.from({ length: 18 }, (_, i) => `isi${i}`).join(' ');
  await page.locator('#script-editor').fill(`Halo semua ini singkat.\n\n${long}\n\n${mid}\n\n${mid}`);
  const rows = page.locator('#script-scene-timing [data-scene-timing]');
  assert.equal(await rows.count(), 4, 'empat baris durasi');
  assert.equal(await rows.nth(0).locator('[data-timing]').getAttribute('data-timing'), 'short', 'scene 1 terlalu pendek');
  assert.equal(await rows.nth(1).locator('[data-timing]').getAttribute('data-timing'), 'long', 'scene 2 terlalu panjang');
  assert.ok(await rows.nth(0).getByText('Terlalu pendek').isVisible(), 'label terlalu pendek terlihat');
  assert.ok(await rows.nth(1).getByText('Terlalu panjang').isVisible(), 'label terlalu panjang terlihat');
  const warn = await page.locator('#script-scene-timing .scene-timing-note').textContent();
  assert.ok(warn.includes('Scene 2 lebih dari 21 kata') && warn.includes('Scene 1 kurang dari 10 kata'), 'catatan peringatan menyebut scene');
  await page.locator('#script-editor').fill(`${mid}\n\n${mid}`);
  assert.ok((await page.locator('#script-scene-timing .scene-timing-note').textContent()).includes('Naskah berisi 2 paragraf'), 'jumlah paragraf tidak cocok diberi tahu');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Langkah 5 tanpa scroll horizontal');

  // 7. Jalur cadangan (tanpa kunci API): posisi tangan eksplisit per scene.
  await page.locator('#script-editor').fill(`${mid}\n\n${mid}\n\n${mid}\n\n${mid}`);
  await page.evaluate(() => generateStoryboardFromScript(true));
  const fallback = await page.evaluate(() => getActiveProject().storyboard.map(s => ({ prompt: s.visualPrompt, hands: s.handPosition, dialogue: s.dialogue })));
  const poseHands = await page.evaluate(() => [0, 1, 2, 3].map(i => defaultHandPosition(4, i)));
  fallback.forEach((s, i) => {
    assert.ok(s.hands && s.prompt.includes(poseHands[i]), `cadangan scene ${i + 1} memuat posisi tangan`);
    assert.equal(s.dialogue.split(/\s+/).length, 18, `cadangan scene ${i + 1} mendapat satu paragraf`);
  });

  // 8. Jalur AI tiruan: instruksi memuat aturan baru, handPosition disisipkan atau diisi bawaan.
  let systemPrompt = '';
  await page.route('https://api.deepseek.com/chat/completions', route => {
    const body = JSON.parse(route.request().postData());
    systemPrompt = body.messages[0].content;
    const scenes = [1, 2, 3, 4].map(n => ({
      visualPrompt: `Scene ${n} action, vertical 9:16`,
      ...(n === 3 ? {} : { handPosition: `right hand pose ${n}, left hand pose ${n}` }),
      dialogue: `Dialog ${n}`, onScreenText: `Teks ${n}`, cameraNotes: `Catatan ${n}`
    }));
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ scenes }) } }] }) });
  });
  await page.evaluate(() => { apiSettings.deepseek = 'kunci-uji-lokal'; apiSettings.textProvider = 'deepseek'; return generateStoryboardFromScript(true); });
  await page.unroute('https://api.deepseek.com/chat/completions');
  assert.ok(systemPrompt.includes('"handPosition"'), 'AI diminta posisi tangan');
  assert.ok(systemPrompt.includes('15 sampai 20 kata'), 'AI diberi patokan panjang dialog');
  assert.ok(systemPrompt.includes('Jangan menambah lokasi atau latar lain'), 'AI dilarang mengganti latar');
  const ai = await page.evaluate(() => getActiveProject().storyboard.map(s => s.visualPrompt));
  assert.ok(ai[0].includes('right hand pose 1, left hand pose 1'), 'posisi tangan dari AI disisipkan');
  assert.ok(ai[2].includes(poseHands[2]), 'posisi tangan bawaan bila AI melewatkannya');
  await page.evaluate(() => { apiSettings.deepseek = ''; });

  // 9. Naskah AI juga diberi patokan panjang per paragraf.
  let scriptPrompt = '';
  await page.route('https://api.deepseek.com/chat/completions', route => {
    scriptPrompt = JSON.parse(route.request().postData()).messages[0].content;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: 'Naskah uji.' } }] }) });
  });
  await page.evaluate(() => { apiSettings.deepseek = 'kunci-uji-lokal'; return generateScript(false); });
  await page.unroute('https://api.deepseek.com/chat/completions');
  assert.ok(scriptPrompt.includes('15 sampai 20 kata'), 'penulis naskah diberi patokan 15 sampai 20 kata per paragraf');
  await page.evaluate(() => { apiSettings.deepseek = ''; });

  // 10. Foto pose Langkah 2 memuat tangan dan kulit.
  const poses = await page.evaluate(() => buildPosePrompts());
  poses.forEach((p, i) => assert.ok(p.includes(HANDS) && p.includes(SKIN), `prompt pose ${i + 1} memuat tangan dan kulit`));

  // 11. Backup dan muat ulang mempertahankan warna HP dan cara baca.
  const restored = await page.evaluate(() => {
    const raw = JSON.parse(JSON.stringify(getActiveProject()));
    const copy = readBackupProject(raw, 'proj_uji');
    const bad = readBackupProject({ ...raw, product: { ...raw.product, phoneColor: 'emas' } }, 'proj_uji2');
    return { phone: copy.product.phoneColor, sound: copy.product.pronunciation, bad: bad.product.phoneColor };
  });
  assert.deepEqual(restored, { phone: 'putih', sound: 'SKRIP-ta', bad: 'hitam-matte' }, 'backup membawa field baru dan menolak warna asing');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => imageDb && projects.length === 1);
  assert.equal(await page.locator('#prod-phone-color').inputValue(), 'putih', 'warna HP tersimpan');
  assert.equal(await page.locator('#prod-pronunciation').inputValue(), 'SKRIP-ta', 'cara baca tersimpan');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Langkah 1 tanpa scroll horizontal');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('test-prompt-realisme: lulus');
} finally {
  await browser.close();
}
