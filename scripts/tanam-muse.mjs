// P13x: tanam tiga prompt Sheet-generator Muse (docs/muse/*.md) ke studio/index.html,
// kata per kata, sebagai JSON di <script type="application/json" id="muse-sheet-prompts">.
// Jalankan ulang setiap kali file di docs/muse/ berubah: node scripts/tanam-muse.mjs
// test-p13x.mjs memeriksa isi yang tertanam sama persis dengan file-file ini.
import { readFileSync, writeFileSync } from 'node:fs';

export const MUSE_FILES = {
  character: 'docs/muse/muse-character-sheet-generator-v1.0.md',
  product: 'docs/muse/muse-product-sheet-generator-v1.0.md',
  location: 'docs/muse/muse-location-sheet-generator-v1.0.md'
};

// P14c (1.34.0): pembuka berbahasa Indonesia (asal-usul dan daftar perubahan) tetap di docs/muse/
// tapi tidak ikut ditanam. Yang disalin pengguna ke Gemini dimulai dari "### ROLE".
export const MUSE_START = '### ROLE';
export function potongPembuka(text) {
  const at = text.indexOf(MUSE_START);
  if (at < 0) throw new Error('Penanda ### ROLE tidak ketemu di file Muse.');
  return text.slice(at);
}

export function bacaMuse() {
  return Object.fromEntries(Object.entries(MUSE_FILES).map(([kind, path]) => [kind, potongPembuka(readFileSync(path, 'utf8').replace(/\r\n/g, '\n'))]));
}

const START = '<script type="application/json" id="muse-sheet-prompts">';
const END = '</script><!-- /muse-sheet-prompts -->';

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('tanam-muse.mjs')) {
  const html = readFileSync('studio/index.html', 'utf8');
  // < supaya tidak ada "</script" di dalam isi JSON.
  const json = JSON.stringify(bacaMuse()).replace(/</g, '\\u003c');
  const block = `${START}${json}${END}`;
  const a = html.indexOf(START);
  const next = a >= 0
    ? html.slice(0, a) + block + html.slice(html.indexOf(END, a) + END.length)
    : html.replace('  <!-- Script Aplikasi Utama -->', `  ${block}\n\n  <!-- Script Aplikasi Utama -->`);
  if (next === html && a < 0) throw new Error('Penanda Script Aplikasi Utama tidak ketemu.');
  writeFileSync('studio/index.html', next);
  console.log('Prompt Muse tertanam di studio/index.html.');
}
