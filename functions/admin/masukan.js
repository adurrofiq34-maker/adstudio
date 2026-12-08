// Daftar usul fitur dan laporan kendala pembeli untuk /admin/ (hardening 1.8.1).
// Berjalan di belakang _middleware.js (Cloudflare Access + daftar email admin).
// Data ditulis oleh functions/api/masukan.js ke KV LISENSI_KV dengan awalan masukan:.

// Sama dengan PREFIX di functions/api/masukan.js.
const PREFIX = 'masukan:';

const BATAS_DAFTAR = 300;
const AKSI = ['selesai', 'buka', 'hapus'];

const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

class AdminError extends Error {
  constructor(status, pesan) { super(pesan); this.status = status; }
}

function kv(env) {
  if (!env?.LISENSI_KV) throw new AdminError(503, 'Penyimpanan masukan belum dipasang. Tambahkan binding KV bernama LISENSI_KV di Cloudflare Pages (Settings, Bindings), lalu deploy ulang.');
  return env.LISENSI_KV;
}

// Terbaru dulu, paling banyak BATAS_DAFTAR catatan.
export async function daftarMasukan(env) {
  const store = kv(env);
  const kunci = [];
  let cursor;
  do {
    const halaman = await store.list({ prefix: PREFIX, cursor });
    kunci.push(...halaman.keys.map(key => key.name));
    cursor = halaman.list_complete ? undefined : halaman.cursor;
  } while (cursor);
  const terbaru = kunci.sort().reverse().slice(0, BATAS_DAFTAR);
  const isi = await Promise.all(terbaru.map(async name => {
    try { return JSON.parse(await store.get(name)); } catch { return null; }
  }));
  return { masukan: isi.filter(Boolean), total: kunci.length };
}

export async function ubahMasukan(masukan, env, oleh = '', now = Date.now()) {
  const store = kv(env);
  const kunci = String(masukan?.kunci ?? '');
  const aksi = String(masukan?.aksi ?? '');
  if (!kunci.startsWith(PREFIX) || kunci.length > 120) throw new AdminError(400, 'Masukan tidak dikenali.');
  if (!AKSI.includes(aksi)) throw new AdminError(400, 'Pilih tandai selesai, buka lagi, atau hapus.');
  if (aksi === 'hapus') {
    await store.delete(kunci);
    return { kunci, dihapus: true };
  }
  const lama = await store.get(kunci);
  if (!lama) throw new AdminError(404, 'Masukan ini sudah tidak ada. Muat ulang daftarnya.');
  const catatan = JSON.parse(lama);
  catatan.status = aksi === 'selesai' ? 'selesai' : 'baru';
  catatan.diubahOleh = oleh;
  catatan.diubahPada = new Date(now).toISOString();
  await store.put(kunci, JSON.stringify(catatan), { metadata: { jenis: catatan.jenis, status: catatan.status, waktu: catatan.waktu } });
  return catatan;
}

export async function onRequestGet({ env }) {
  try {
    return json(200, await daftarMasukan(env));
  } catch (err) {
    if (err instanceof AdminError) return json(err.status, { pesan: err.message });
    return json(500, { pesan: 'Daftar masukan belum bisa dimuat. Coba muat ulang halaman.' });
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json(403, { pesan: 'Permintaan ditolak karena tidak berasal dari halaman admin.' });
  if (!String(request.headers.get('Content-Type') || '').includes('application/json')) return json(415, { pesan: 'Format permintaan tidak dikenali.' });
  const teks = await request.text();
  if (teks.length > 1000) return json(413, { pesan: 'Isian terlalu panjang.' });
  let masukan;
  try { masukan = JSON.parse(teks); } catch { return json(400, { pesan: 'Format permintaan tidak dikenali.' }); }
  try {
    return json(200, await ubahMasukan(masukan, env, context.data?.adminEmail || ''));
  } catch (err) {
    if (err instanceof AdminError) return json(err.status, { pesan: err.message });
    return json(500, { pesan: 'Masukan belum bisa diubah. Coba lagi sebentar lagi.' });
  }
}
