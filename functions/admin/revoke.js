// Mencabut dan memulihkan kode lisensi dari halaman /admin/.
// Berjalan di belakang _middleware.js (Cloudflare Access + daftar email admin).
//
// Penyimpanan: KV binding LISENSI_KV (dipasang di dashboard Cloudflare Pages).
//   key   cabut:<ID>
//   value JSON { id, nama, alasan, oleh, waktu }, disalin juga ke metadata supaya daftar cukup satu list()
// Hanya kode yang dicabut yang disimpan. Kode tanpa key dianggap aktif, jadi kode lama tidak terpengaruh.
// /studio/ membaca status lewat functions/api/lisensi/status.js.

const ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{8}$/;
export const ALASAN = {
  dibagikan: 'Dibagikan ke orang lain',
  refund: 'Refund atau batal beli',
  'salah-nama': 'Salah nama, diganti kode baru',
  lainnya: 'Lainnya'
};
const PREFIX = 'cabut:';

const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

class AdminError extends Error {
  constructor(status, pesan) { super(pesan); this.status = status; }
}

function kv(env) {
  if (!env?.LISENSI_KV) throw new AdminError(503, 'Penyimpanan pencabutan belum dipasang. Tambahkan binding KV bernama LISENSI_KV di Cloudflare Pages (Settings, Bindings), lalu deploy ulang.');
  return env.LISENSI_KV;
}

function rapikan(masukan) {
  const id = String(masukan?.id ?? '').trim().toUpperCase();
  const aksi = String(masukan?.aksi ?? '');
  const alasan = String(masukan?.alasan ?? 'lainnya');
  const nama = String(masukan?.nama ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!ID_PATTERN.test(id)) throw new AdminError(400, 'ID lisensi harus 8 huruf atau angka, seperti yang tertulis di riwayat atau area pembeli.');
  if (aksi !== 'cabut' && aksi !== 'pulihkan') throw new AdminError(400, 'Pilih cabut atau pulihkan.');
  if (aksi === 'cabut' && !Object.hasOwn(ALASAN, alasan)) throw new AdminError(400, 'Pilih alasan pencabutan yang tersedia.');
  return { id, aksi, alasan, nama };
}

export async function ubahStatus(masukan, env, oleh = '', now = Date.now()) {
  const { id, aksi, alasan, nama } = rapikan(masukan);
  const store = kv(env);
  if (aksi === 'pulihkan') {
    await store.delete(PREFIX + id);
    return { id, status: 'aktif' };
  }
  const catatan = { id, nama, alasan, oleh, waktu: new Date(now).toISOString() };
  await store.put(PREFIX + id, JSON.stringify(catatan), { metadata: catatan });
  return { ...catatan, status: 'dicabut' };
}

export async function daftarDicabut(env) {
  const store = kv(env);
  const hasil = [];
  let cursor;
  do {
    const halaman = await store.list({ prefix: PREFIX, cursor });
    for (const key of halaman.keys) hasil.push({ id: key.name.slice(PREFIX.length), ...(key.metadata || {}) });
    cursor = halaman.list_complete ? undefined : halaman.cursor;
  } while (cursor);
  return hasil.sort((a, b) => String(b.waktu || '').localeCompare(String(a.waktu || '')));
}

export async function onRequestGet({ env }) {
  try {
    return json(200, { dicabut: await daftarDicabut(env) });
  } catch (err) {
    if (err instanceof AdminError) return json(err.status, { pesan: err.message });
    return json(500, { pesan: 'Daftar kode dicabut belum bisa dimuat. Coba muat ulang halaman.' });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json(403, { pesan: 'Permintaan ditolak karena tidak berasal dari halaman admin.' });
  if (!String(request.headers.get('Content-Type') || '').includes('application/json')) return json(415, { pesan: 'Format permintaan tidak dikenali.' });
  const teks = await request.text();
  if (teks.length > 2000) return json(413, { pesan: 'Isian terlalu panjang.' });
  let masukan;
  try { masukan = JSON.parse(teks); } catch { return json(400, { pesan: 'Format permintaan tidak dikenali.' }); }
  try {
    return json(200, await ubahStatus(masukan, env, context.data?.adminEmail || ''));
  } catch (err) {
    if (err instanceof AdminError) return json(err.status, { pesan: err.message });
    return json(500, { pesan: 'Status kode belum bisa diubah. Coba lagi sebentar lagi.' });
  }
}
