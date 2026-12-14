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

// 13y-3: fitur lanjutan pindah ke lipatan Cara lanjutan yang tertutup di proyek baru.
// Tes fitur lama membukanya dulu, seperti pengguna yang mengklik Cara lanjutan.
export const LIPATAN_13Y = ['char-result-adv', 'loc-adv', 'format-adv', 'sb-adv', 'after-render-adv'];
export async function bukaLanjutan(page) {
  await page.evaluate(ids => ids.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; }), LIPATAN_13Y);
}

// 1.37.0: 9 sudut karakter. Unggah foto sendiri ke satu sudut lewat tombol Isi/Ubah di petaknya,
// seperti pengguna. Sebelum ada Sheet, kisi dibuka dulu lewat Isi sendiri per sudut.
export async function unggahSudut(page, id, file) {
  if (await page.locator('[data-angle-manual]').count()) await page.locator('[data-angle-manual]').click();
  await page.locator(`[data-angle-ubah="${id}"]`).waitFor();
  if ((await page.locator(`[data-angle-actions="${id}"]`).count()) === 0) await page.locator(`[data-angle-ubah="${id}"]`).click();
  await page.locator('#angle-file').setInputFiles(file);
  await page.waitForFunction(slot => (getActiveProject().character.setImages || []).some(img => img.id === slot && img.dataUrl), id);
}
