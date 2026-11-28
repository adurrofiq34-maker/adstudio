import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, rmSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/assets', { recursive: true });
execFileSync('node', ['node_modules/tailwindcss/lib/cli.js', '-i', 'src/styles.css', '-o', 'dist/assets/styles.css', '--minify'], { stdio: 'inherit' });
copyFileSync('index.html', 'dist/index.html');
copyFileSync('_headers', 'dist/_headers');
cpSync('static', 'dist', { recursive: true });
