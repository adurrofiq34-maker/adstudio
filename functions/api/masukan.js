// Usul fitur dan laporan kendala dari pembeli, dikirim dari /studio/ (hardening 1.8.1).
// Publik, tetapi hanya menerima ID lisensi yang berformat benar dan belum dicabut, dan
// dibatasi 5 kiriman per lisensi per hari. Tidak ada API Key yang dikirim atau disimpan.
//
// Penyimpanan: KV binding LISENSI_KV yang sama dengan pencabutan lisensi.
//   key   masukan:<waktu ISO>:<acak>     value JSON { kunci, id, nama, jenis, pesan, info, status, waktu }
//   key   batas-masukan:<ID>:<tanggal>   value jumlah kiriman hari itu, kedaluwarsa 2 hari
// Dibaca dan diubah dari /admin/ lewat functions/admin/masukan.js.

const ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{8}$/;
export const JENIS = { usul: 'Usul fitur', kendala: 'Laporan kendala' };
export const PREFIX = 'masukan:';
export const BATAS_HARIAN = 5;
export const PESAN_MIN = 10;
export const PESAN_MAX = 1000;

const jawab = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

class MasukanError extends Error {
  constructor(status, pesan) { super(pesan); this.status = status; }
}

const bersihkan = (nilai, max) => String(nilai ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);

// Info teknis hanya teks pendek yang dikenal; kolom lain dibuang.
function rapikanInfo(info) {
  if (!info || typeof info !== 'object' || Array.isArray(info)) return null;
  const hasil = {
    versi: bersihkan(info.versi, 20),
    perangkat: bersihkan(info.perangkat, 120),
    langkah: bersihkan(info.langkah, 40),
    penyedia: bersihkan(info.penyedia, 40)
  };
  return Object.values(hasil).some(Boolean) ? hasil : null;
}

export function rapikan(masukan) {
  const id = String(masukan?.id ?? '').trim().toUpperCase();
  const jenis = String(masukan?.jenis ?? '');
  const pesan = bersihkan(masukan?.pesan, PESAN_MAX + 1).replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n');
  if (!ID_PATTERN.test(id)) throw new MasukanError(400, 'Lisensi di perangkat ini belum aktif, jadi masukan belum bisa dikirim. Kirim lewat email bantuan saja.');
  if (!Object.hasOwn(JENIS, jenis)) throw new MasukanError(400, 'Pilih Usul fitur atau Laporan kendala dulu.');
  if (pesan.length < PESAN_MIN) throw new MasukanError(400, `Ceritakan sedikit lebih lengkap, minimal ${PESAN_MIN} huruf.`);
  if (pesan.length > PESAN_MAX) throw new MasukanError(400, `Ceritanya terlalu panjang. Ringkas jadi paling banyak ${PESAN_MAX} huruf.`);
  return { id, jenis, pesan, nama: bersihkan(masukan?.nama, 60), info: rapikanInfo(masukan?.info) };
}

export async function simpanMasukan(masukan, env, now = Date.now(), acak = () => crypto.randomUUID().slice(0, 8)) {
  const data = rapikan(masukan);
  const store = env?.LISENSI_KV;
  if (!store) throw new MasukanError(503, 'Kotak masukan belum siap. Kirim lewat email bantuan dulu, ya.');
  if (await store.get(`cabut:${data.id}`)) throw new MasukanError(403, 'Lisensi ini sudah tidak aktif, jadi masukan belum bisa dikirim. Hubungi email bantuan.');
  const waktu = new Date(now).toISOString();
  const kunciBatas = `batas-masukan:${data.id}:${waktu.slice(0, 10)}`;
  const jumlah = Number(await store.get(kunciBatas)) || 0;
  if (jumlah >= BATAS_HARIAN) throw new MasukanError(429, `Kamu sudah mengirim ${BATAS_HARIAN} masukan hari ini. Terima kasih! Kirim lagi besok, atau lewat email bantuan bila mendesak.`);
  const kunci = `${PREFIX}${waktu}:${acak()}`;
  const catatan = { kunci, ...data, status: 'baru', waktu };
  await store.put(kunci, JSON.stringify(catatan), { metadata: { jenis: data.jenis, status: 'baru', waktu } });
  await store.put(kunciBatas, String(jumlah + 1), { expirationTtl: 60 * 60 * 48 });
  return { ok: true, sisaHariIni: BATAS_HARIAN - jumlah - 1 };
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return jawab(403, { pesan: 'Masukan hanya bisa dikirim dari aplikasi adstudio.' });
  if (!String(request.headers.get('Content-Type') || '').includes('application/json')) return jawab(415, { pesan: 'Format kiriman tidak dikenali.' });
  const teks = await request.text();
  if (teks.length > 4000) return jawab(413, { pesan: `Ceritanya terlalu panjang. Ringkas jadi paling banyak ${PESAN_MAX} huruf.` });
  let masukan;
  try { masukan = JSON.parse(teks); } catch { return jawab(400, { pesan: 'Format kiriman tidak dikenali.' }); }
  try {
    return jawab(200, await simpanMasukan(masukan, env));
  } catch (err) {
    if (err instanceof MasukanError) return jawab(err.status, { pesan: err.message });
    return jawab(500, { pesan: 'Masukan belum terkirim. Coba lagi sebentar lagi, atau kirim lewat email bantuan.' });
  }
}
