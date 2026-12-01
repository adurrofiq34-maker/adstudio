// Kode lisensi adstudio atas nama pembeli.
//
// Kode ditandatangani dengan kunci pribadi (ECDSA P-256) di laptop penjual
// (.secrets/lisensi-private.pem, tidak masuk git) dan salinannya di secret Cloudflare
// LICENSE_PRIVATE_KEY untuk generator /admin/. Aplikasi hanya membawa kunci publik,
// jadi bisa memeriksa keaslian kode tanpa server, tapi tidak bisa membuat kode baru.
//
// Pemakaian:
//   node scripts/lisensi.mjs kunci                      buat pasangan kunci (sekali saja, lalu backup!)
//   node scripts/lisensi.mjs buat "Budi Santoso"        terbitkan kode untuk satu pembeli
//   node scripts/lisensi.mjs buat "Budi Santoso" "INV-123"   dengan catatan (misal nomor pesanan Scalev)
//   node scripts/lisensi.mjs daftar                     lihat semua kode yang sudah terbit
//
// Kode yang bocor: salin ID-nya ke REVOKED_LICENSE_IDS di studio/index.html lalu rilis ulang.
import { createPrivateKey, createPublicKey, generateKeyPairSync, randomInt, sign } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SECRETS = resolve('.secrets');
const PRIVATE_KEY = resolve(SECRETS, 'lisensi-private.pem');
const LOG = resolve(SECRETS, 'lisensi-terbit.csv');
const STUDIO_URL = 'https://adstudio.stackdevv.com/studio/';
export const STORAGE_KEY_LICENSE = 'svr_license_v1';

const b64url = buf => Buffer.from(buf).toString('base64url');
// Huruf tanpa I, L, O, U supaya ID mudah dibaca saat dikirim lewat chat
const ID_CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function bacaKunciPribadi() {
  if (!existsSync(PRIVATE_KEY)) {
    throw new Error(`Kunci pribadi belum ada di ${PRIVATE_KEY}. Jalankan: node scripts/lisensi.mjs kunci`);
  }
  return createPrivateKey(readFileSync(PRIVATE_KEY));
}

export function buatKode(nama, { id, tanggal } = {}) {
  const bersih = String(nama || '').replace(/\s+/g, ' ').trim();
  if (bersih.length < 2 || bersih.length > 60) throw new Error('Nama pembeli wajib diisi, 2 sampai 60 huruf.');
  const payload = {
    v: 1,
    id: id || Array.from({ length: 8 }, () => ID_CHARS[randomInt(ID_CHARS.length)]).join(''),
    n: bersih,
    d: tanggal || new Date().toISOString().slice(0, 10)
  };
  const data = Buffer.from(JSON.stringify(payload), 'utf8');
  const sig = sign('sha256', data, { key: bacaKunciPribadi(), dsaEncoding: 'ieee-p1363' });
  return { payload, kode: `ADS1.${b64url(data)}.${b64url(sig)}` };
}

// Untuk skrip uji: pasang lisensi sah di browser sebelum halaman studio dimuat.
export async function pasangLisensiUji(contextAtauPage) {
  const { kode } = buatKode('Uji Otomatis', { id: 'UJI00000', tanggal: '2026-11-30' });
  await contextAtauPage.addInitScript(([key, value]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, value);
  }, [STORAGE_KEY_LICENSE, kode]);
  return kode;
}

function perintahKunci() {
  if (existsSync(PRIVATE_KEY)) {
    console.error(`Kunci sudah ada di ${PRIVATE_KEY}. Tidak ditimpa, karena semua kode lama akan jadi tidak sah.`);
    process.exit(1);
  }
  mkdirSync(SECRETS, { recursive: true });
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  writeFileSync(PRIVATE_KEY, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const jwk = createPublicKey(privateKey).export({ format: 'jwk' });
  console.log(`Kunci pribadi tersimpan di ${PRIVATE_KEY}`);
  console.log('PENTING: simpan salinan file itu di tempat aman (misal flashdisk atau Google Drive pribadi).');
  console.log('Kalau hilang, kamu tidak bisa menerbitkan kode baru yang cocok dengan aplikasi.\n');
  console.log('Tempel kunci publik ini ke LICENSE_PUBLIC_KEY di studio/index.html:');
  console.log(JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }));
}

function perintahBuat(nama, catatan = '') {
  const { payload, kode } = buatKode(nama);
  const sel = value => `"${String(value).replace(/"/g, '""')}"`;
  if (!existsSync(LOG)) writeFileSync(LOG, 'id,nama,tanggal,catatan\n');
  appendFileSync(LOG, [payload.id, payload.n, payload.d, catatan].map(sel).join(',') + '\n');
  console.log(`Lisensi untuk ${payload.n} (ID ${payload.id}, ${payload.d})\n`);
  console.log('Kode lisensi:');
  console.log(kode + '\n');
  console.log('Link aktivasi sekali klik (kirim ke pembeli):');
  console.log(`${STUDIO_URL}#aktivasi=${kode}\n`);
  console.log(`Tercatat di ${LOG}`);
}

function perintahDaftar() {
  if (!existsSync(LOG)) return console.log('Belum ada kode yang terbit.');
  console.log(readFileSync(LOG, 'utf8'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [perintah, ...args] = process.argv.slice(2);
  try {
    if (perintah === 'kunci') perintahKunci();
    else if (perintah === 'buat') perintahBuat(args[0], args[1]);
    else if (perintah === 'daftar') perintahDaftar();
    else console.log('Perintah: kunci | buat "Nama Pembeli" ["catatan"] | daftar');
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
