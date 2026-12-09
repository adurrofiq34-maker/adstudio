// 13j-3: membaca judul (metadata /Title) PDF panduan. Judul ditulis Chrome dari <title>
// panduan.html, yang wajib memuat "versi X.Y.Z" (diperiksa build-guide-v2.mjs).
import { readFileSync } from 'node:fs';

export function judulPdf(path) {
  const isi = readFileSync(path).toString('latin1');
  const m = /\/Title\s*(\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]+>)/.exec(isi);
  if (!m) return '';
  const nilai = m[1];
  if (nilai.startsWith('(')) return nilai.slice(1, -1).replace(/\\([()\\])/g, '$1');
  const hex = nilai.slice(1, -1).replace(/\s/g, '');
  const buf = Buffer.from(hex, 'hex');
  if (buf[0] === 0xfe && buf[1] === 0xff) return Buffer.from(buf.subarray(2)).swap16().toString('utf16le');
  return buf.toString('latin1');
}

export function versiPdf(path) {
  return (/versi (\d+\.\d+\.\d+)/i.exec(judulPdf(path)) || [])[1] || '';
}
