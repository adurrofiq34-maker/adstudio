// Uji tinjauan iklan 5 Des 2026: pilihan jumlah adegan (2, 4, 6, 8 sejak v1.6.0) dan lokasi per adegan.
// Lokasi terkunci = semua adegan di satu tempat; tanpa kunci, tiap adegan bisa pindah
// tempat (kafe, warung, kamar, dan lain-lain). Butuh: npm run build.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { bukaLanjutan } from './grup-v4.mjs';
import { pasangLisensiUji } from './lisensi.mjs';

const CAFE = 'sitting by the window of a bright cafe with an iced coffee on the table';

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
  const noHorizontalScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

  // 1. Langkah 3: pilihan ditulis sebagai jumlah adegan.
  await page.evaluate(() => goToStep(3));
  // 13y-3: jumlah adegan ada di Cara lanjutan Langkah 3.
  await page.locator('#format-adv > summary').click();
  const titles = await page.locator('#duration-options .duration-card strong').allTextContents();
  assert.deepEqual(titles, ['2 adegan', '4 adegan', '6 adegan', '8 adegan'], 'kartu durasi berjudul jumlah adegan');
  assert.ok(await page.getByRole('heading', { name: 'Jumlah adegan', exact: true }).isVisible(), 'judul bagian Jumlah adegan');
  await page.locator('#duration-options .duration-card').filter({ has: page.locator('strong', { hasText: /^8 adegan$/ }) }).click();
  assert.equal(await page.evaluate(() => sceneCountFor(getActiveProject())), 8, 'pilih 8 adegan');
  await page.locator('#duration-options .duration-card').filter({ has: page.locator('strong', { hasText: /^4 adegan$/ }) }).click();
  assert.equal(await page.evaluate(() => sceneCountFor(getActiveProject())), 4, 'kembali ke 4 adegan');
  assert.ok(await noHorizontalScroll(), 'Langkah 3 tanpa scroll horizontal di 375px');

  // 2. Langkah 6: menu dibagi Di lokasi utama dan Pindah tempat, lokasi baru masuk prompt.
  await page.evaluate(() => goToStep(6));
  const select = page.getByRole('combobox', { name: 'Aktivitas atau lokasi scene 3' });
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(2).click();
  await select.waitFor();
  const groups = await select.locator('optgroup').evaluateAll(list => list.map(g => ({ label: g.label, disabled: g.disabled })));
  assert.deepEqual(groups, [{ label: 'Di lokasi utama', disabled: false }, { label: 'Pindah tempat', disabled: false }, { label: 'Tulis sendiri', disabled: false }], 'tiga grup menu tanpa kunci (P13e: Custom Background)');
  for (const id of ['kafe', 'warung', 'kamar', 'ruang-tamu', 'teras', 'mobil', 'kantor']) {
    assert.equal(await select.locator(`option[value="${id}"]`).count(), 1, `pilihan lokasi ${id} tersedia`);
  }
  await select.selectOption('kafe');
  const cafe = await page.evaluate(() => {
    const proj = getActiveProject();
    return { prompt: proj.storyboard[2].visualPrompt, flow: buildFlowPrompt(proj, proj.storyboard[2]), next: buildFlowPrompt(proj, proj.storyboard[3]) };
  });
  assert.ok(cafe.prompt.includes(CAFE), 'scene 3 memuat lokasi kafe');
  assert.ok(cafe.flow.includes('background locked to the same bright cafe window seat'), 'latar scene 3 dikunci ke kafe');
  assert.ok(!cafe.next.includes(CAFE), 'scene 4 tidak ikut pindah ke kafe');

  // 3. Kunci lokasi: semua adegan di lokasi utama, grup Pindah tempat dimatikan, pilihan kafe disimpan.
  await page.evaluate(() => goToStep(2));
  await bukaLanjutan(page); // 13y-3: buka Cara lanjutan
  await page.locator('#location-lock-row').getByRole('button', { name: 'Kunci lokasi' }).click();
  assert.ok(await page.locator('#location-lock-row').getByText('Semua adegan di lokasi ini', { exact: false }).isVisible(), 'petunjuk satu lokasi tampil');
  await page.evaluate(() => goToStep(6));
  await page.locator('#storyboard-scene-tabs .scene-tab').nth(2).click();
  const lockedGroup = await page.getByRole('combobox', { name: 'Aktivitas atau lokasi scene 3' }).locator('optgroup').nth(1)
    .evaluate(g => ({ label: g.label, disabled: g.disabled }));
  assert.deepEqual(lockedGroup, { label: 'Pindah tempat (buka kunci lokasi di Langkah 2)', disabled: true }, 'grup pindah tempat mati saat terkunci');
  const locked = await page.evaluate(() => {
    const proj = getActiveProject();
    return { id: sceneActivityId(proj, 2), flow: buildFlowPrompt(proj, proj.storyboard[2]), stored: proj.sceneActivities[2], lock: locationLockOf(proj) };
  });
  assert.equal(locked.id, 'latar', 'scene 3 kembali ke lokasi utama');
  assert.ok(!locked.flow.includes(CAFE) && locked.flow.includes(locked.lock), 'prompt scene 3 memakai teks lokasi kunci');
  assert.equal(locked.stored, 'kafe', 'pilihan kafe tetap tersimpan');
  assert.ok(await noHorizontalScroll(), 'Langkah 6 tanpa scroll horizontal di 375px');

  // 4. Buka kunci: kafe kembali.
  await page.evaluate(() => goToStep(2));
  await page.locator('#location-lock-row').getByRole('button', { name: 'Ubah kunci' }).click();
  assert.ok(await page.locator('#location-lock-row').getByText('Tanpa kunci, tiap adegan bisa pindah tempat', { exact: false }).isVisible(), 'petunjuk pindah tempat tampil');
  assert.equal(await page.evaluate(() => sceneActivityId(getActiveProject(), 2)), 'kafe', 'kafe kembali setelah kunci dibuka');

  assert.deepEqual(errors, [], 'tanpa error halaman');
  console.log('Uji lokasi adegan lolos: kartu 2/4/6/8 adegan, menu Di lokasi utama dan Pindah tempat, 7 lokasi baru, kunci lokasi menahan pindah tempat lalu kembali, 375px.');
} finally {
  await browser.close();
}
