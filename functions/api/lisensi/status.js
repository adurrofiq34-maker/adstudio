// Status pencabutan satu kode lisensi, dibaca /studio/ setiap kali dibuka.
// Publik dan tanpa data pembeli: hanya menjawab apakah ID tertentu sudah dicabut dari /admin/.
// Data dicabut ada di KV binding LISENSI_KV dengan key `cabut:<ID>` (lihat functions/admin/revoke.js).
// Kalau binding belum dipasang atau KV bermasalah, jawabannya "tidak-diketahui" dan studio tetap terbuka.

// Sama dengan ID_CHARS di functions/admin/generate-license.js: 8 huruf tanpa I, L, O, U
const ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{8}$/;

const jawab = (status, body) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'no-store' }
});

export async function cekStatus(id, env) {
  const bersih = String(id || '').trim().toUpperCase();
  if (!ID_PATTERN.test(bersih)) return { http: 400, body: { pesan: 'ID lisensi tidak dikenali.' } };
  if (!env?.LISENSI_KV) return { http: 200, body: { id: bersih, status: 'tidak-diketahui' } };
  try {
    const catatan = await env.LISENSI_KV.get(`cabut:${bersih}`, { cacheTtl: 60 });
    return { http: 200, body: { id: bersih, status: catatan ? 'dicabut' : 'aktif' } };
  } catch {
    return { http: 200, body: { id: bersih, status: 'tidak-diketahui' } };
  }
}

export async function onRequestGet({ request, env }) {
  const { http, body } = await cekStatus(new URL(request.url).searchParams.get('id'), env);
  return jawab(http, body);
}
