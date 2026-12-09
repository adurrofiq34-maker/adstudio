// Menyusun situs utuh di dist/:
//   /         landing page penjualan (landing-page/index.html)
//   /studio/  aplikasi (studio/index.html)
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { versiPdf } from './versi-pdf.mjs';

// 13j-3: PDF panduan yang disajikan di /panduan/ harus hasil npm run guide untuk versi ini,
// bukan salinan lama. Bila versinya beda, build berhenti.
const versiAplikasi = JSON.parse(readFileSync('package.json', 'utf8')).version;
const versiPanduanPdf = versiPdf('static/panduan/panduan-adstudio.pdf');
if (versiPanduanPdf !== versiAplikasi) {
  throw new Error(`PDF panduan di static/panduan/ berversi ${versiPanduanPdf || 'tanpa cap'}, aplikasi ${versiAplikasi}. Jalankan npm run guide dulu.`);
}

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/assets', { recursive: true });
mkdirSync('dist/studio', { recursive: true });
mkdirSync('dist/admin', { recursive: true });
execFileSync('node', ['node_modules/tailwindcss/lib/cli.js', '-i', 'src/styles.css', '-o', 'dist/assets/styles.css', '--minify'], { stdio: 'inherit' });
copyFileSync('landing-page/index.html', 'dist/index.html');
copyFileSync('studio/index.html', 'dist/studio/index.html');
copyFileSync('admin/index.html', 'dist/admin/index.html');
copyFileSync('_headers', 'dist/_headers');
cpSync('static', 'dist', { recursive: true });
if (existsSync('landing-page/media')) cpSync('landing-page/media', 'dist/media', { recursive: true });
