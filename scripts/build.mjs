// Menyusun situs utuh di dist/:
//   /         landing page penjualan (landing-page/index.html)
//   /studio/  aplikasi (studio/index.html)
import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';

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
