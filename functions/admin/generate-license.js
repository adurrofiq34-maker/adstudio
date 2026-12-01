// Menerbitkan kode lisensi pembeli dari halaman /admin/.
// Hanya berjalan sebagai Cloudflare Pages Function di belakang _middleware.js
// (Cloudflare Access + daftar email admin). Kunci pribadi dibaca dari secret
// LICENSE_PRIVATE_KEY dan tidak pernah dikirim ke browser.
//
// Skema sama persis dengan scripts/lisensi.mjs dan validator di studio/index.html:
//   ADS1.<base64url(JSON payload)>.<base64url(tanda tangan ECDSA P-256 SHA-256, format r||s)>
//   payload: { v: 1, id, n: nama, d: tanggal terbit, e?: tanggal terakhir berlaku }

// Kunci publik yang dibawa studio/index.html (LICENSE_PUBLIC_KEY). Kunci pribadi di env harus pasangannya.
export const LICENSE_PUBLIC_KEY = { kty: 'EC', crv: 'P-256', x: 'jQJ8h0NnnFcv_AQUn4fKSxpRXNP2UO0J9xpSnzpw87c', y: 'B_7DUZwDxJFebE6nzueUSrpfQQXOutuCnZyU0_LIiwQ' };
export const STUDIO_URL = 'https://adstudio.stackdevv.com/studio/';
// Huruf tanpa I, L, O, U supaya ID mudah dibaca saat dikirim lewat chat
const ID_CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const DURASI_HARI = { selamanya: 0, '30': 30, '90': 90, '365': 365 };
const WIB_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const json = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

class AdminError extends Error {
  constructor(status, pesan) { super(pesan); this.status = status; }
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function tanggalWib(ms) {
  return new Date(ms + WIB_MS).toISOString().slice(0, 10);
}

function acakId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, byte => ID_CHARS[byte % ID_CHARS.length]).join('');
}

async function bacaKunciPribadi(env) {
  const pem = String(env.LICENSE_PRIVATE_KEY || '');
  const isi = pem
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  if (!isi) throw new AdminError(503, 'Kunci penandatanganan belum dipasang. Isi secret LICENSE_PRIVATE_KEY di Cloudflare Pages, lalu deploy ulang.');
  let key;
  try {
    const der = Uint8Array.from(atob(isi), char => char.charCodeAt(0));
    key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  } catch {
    throw new AdminError(503, 'Isi LICENSE_PRIVATE_KEY tidak terbaca. Tempel ulang seluruh isi file .secrets/lisensi-private.pem, termasuk baris BEGIN dan END.');
  }
  const jwk = await crypto.subtle.exportKey('jwk', key);
  if (jwk.x !== LICENSE_PUBLIC_KEY.x || jwk.y !== LICENSE_PUBLIC_KEY.y) {
    throw new AdminError(503, 'LICENSE_PRIVATE_KEY bukan pasangan kunci publik di aplikasi studio. Kode tidak diterbitkan supaya pembeli tidak menerima kode yang ditolak.');
  }
  return key;
}

function rapikanMasukan(masukan) {
  const nama = String(masukan?.nama ?? '').replace(/\s+/g, ' ').trim();
  const email = String(masukan?.email ?? '').trim().toLowerCase();
  const catatan = String(masukan?.catatan ?? '').replace(/\s+/g, ' ').trim();
  const durasi = String(masukan?.durasi ?? 'selamanya');
  if (nama.length < 2 || nama.length > 60) throw new AdminError(400, 'Nama pembeli wajib diisi, 2 sampai 60 huruf.');
  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new AdminError(400, 'Format email pembeli belum benar. Kosongkan saja kalau tidak ada.');
  if (catatan.length > 200) throw new AdminError(400, 'Catatan order terlalu panjang, maksimal 200 huruf.');
  if (!Object.hasOwn(DURASI_HARI, durasi)) throw new AdminError(400, 'Pilih masa aktif lisensi yang tersedia.');
  return { nama, email, catatan, durasi };
}

// Dipisah dari handler supaya bisa diuji langsung dengan waktu tertentu
export async function terbitkanLisensi(masukan, env, now = Date.now()) {
  const { nama, email, catatan, durasi } = rapikanMasukan(masukan);
  const key = await bacaKunciPribadi(env);
  const payload = { v: 1, id: acakId(), n: nama, d: tanggalWib(now) };
  const hari = DURASI_HARI[durasi];
  // Berlaku sampai akhir hari ke-N (inklusif), dihitung dari tanggal terbit
  if (hari) payload.e = tanggalWib(now + (hari - 1) * DAY_MS);
  const data = new TextEncoder().encode(JSON.stringify(payload));
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, data);
  const kode = `ADS1.${bytesToBase64Url(data)}.${bytesToBase64Url(signature)}`;
  return {
    kode,
    link: `${STUDIO_URL}#aktivasi=${kode}`,
    id: payload.id,
    nama,
    email,
    catatan,
    durasi,
    tanggal: payload.d,
    berlakuSampai: payload.e || null
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return json(403, { pesan: 'Permintaan ditolak karena tidak berasal dari halaman admin.' });
  if (!String(request.headers.get('Content-Type') || '').includes('application/json')) return json(415, { pesan: 'Format permintaan tidak dikenali.' });
  const teks = await request.text();
  if (teks.length > 4000) return json(413, { pesan: 'Isian terlalu panjang.' });
  let masukan;
  try { masukan = JSON.parse(teks); } catch { return json(400, { pesan: 'Format permintaan tidak dikenali.' }); }
  try {
    const hasil = await terbitkanLisensi(masukan, env);
    return json(200, { ...hasil, diterbitkanOleh: context.data?.adminEmail || '' });
  } catch (err) {
    if (err instanceof AdminError) return json(err.status, { pesan: err.message });
    return json(500, { pesan: 'Kode belum bisa dibuat. Coba lagi sebentar lagi.' });
  }
}
