// Bantuan tes untuk tata letak v4: isian opsional ada di Grup lanjutan
// (<details class="adv-group">) yang tertutup bawaan, dan cerita lewat suara
// ada di tab "Lewat suara". Tes membukanya dulu seperti pengguna sungguhan.

// Buka grup lanjutan dengan mengklik kepalanya, bila belum terbuka.
export async function bukaGrup(page, selector) {
  const group = page.locator(selector).first();
  if (!(await group.evaluate(el => el.open))) await group.locator(':scope > summary').click();
}

// Buka grup "Atur adegan" di kartu adegan Langkah 5 (index mulai 0).
export async function bukaAturAdegan(page, index) {
  await bukaGrup(page, `[data-scene-adv="${index}"]`);
}

// Pilih tab "Lewat suara" di Langkah 1 supaya panel cerita tampil.
export async function bukaTabSuara(page) {
  const radio = page.locator('input[name="prod-entry"][value="suara"]');
  if (!(await radio.isChecked())) await page.locator('label:has(input[name="prod-entry"][value="suara"])').click();
}
