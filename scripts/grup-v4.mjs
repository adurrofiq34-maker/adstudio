// Bantuan tes untuk tata letak v4: isian opsional ada di Grup lanjutan
// (<details class="adv-group">) yang tertutup bawaan, dan cerita lewat suara
// ada di tab "Lewat suara". Tes membukanya dulu seperti pengguna sungguhan.

// Buka grup lanjutan dengan mengklik kepalanya, bila belum terbuka.
// Event toggle datang sesaat setelah klik, dan aplikasi baru mencatat grup
// terbuka di situ (misalnya sceneAdvOpen). Tunggu event itu, supaya render
// ulang berikutnya tidak menutup grup lagi.
export async function bukaGrup(page, selector) {
  const group = page.locator(selector).first();
  if (await group.evaluate(el => el.open)) return;
  await group.evaluate(el => {
    el.dataset.ujiToggle = '';
    el.addEventListener('toggle', () => { el.dataset.ujiToggle = '1'; }, { once: true });
  });
  await group.locator(':scope > summary').click();
  await page.waitForFunction(el => el.dataset.ujiToggle === '1', await group.elementHandle());
}

// Buka grup "Atur adegan" di kartu adegan Langkah 6 (index mulai 0).
export async function bukaAturAdegan(page, index) {
  await bukaGrup(page, `[data-scene-adv="${index}"]`);
}

// Pilih tab "Lewat suara" di Langkah 1 supaya panel cerita tampil.
export async function bukaTabSuara(page) {
  const radio = page.locator('input[name="prod-entry"][value="suara"]');
  if (!(await radio.isChecked())) await page.locator('label:has(input[name="prod-entry"][value="suara"])').click();
}

// 13y-3: fitur lanjutan pindah ke lipatan Cara lanjutan yang tertutup di proyek baru.
// Tes fitur lama membukanya dulu, seperti pengguna yang mengklik Cara lanjutan.
export const LIPATAN_13Y = ['char-result-adv', 'loc-adv', 'format-adv', 'sb-adv', 'engine-adv', 'after-render-adv'];
export async function bukaLanjutan(page) {
  await page.evaluate(ids => ids.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; }), LIPATAN_13Y);
}
