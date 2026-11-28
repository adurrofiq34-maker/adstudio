import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { crc32 } from 'node:zlib';

const target = process.argv[2];
if (!['app', 'landing'].includes(target)) throw new Error('Pilih app atau landing.');
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const root = resolve(target === 'app' ? 'dist' : 'landing-page');
if (!existsSync(join(root, 'index.html')) || !existsSync(join(root, '_headers'))) {
  throw new Error(`Isi ${root} belum lengkap. Jalankan npm run build untuk aplikasi.`);
}

function filesIn(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? filesIn(path) : entry.isFile() ? [path] : [];
  });
}

function dosTime(date) {
  const year = Math.max(1980, Math.min(2107, date.getFullYear()));
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}

const chunks = [];
const directory = [];
let offset = 0;
for (const file of filesIn(root).sort()) {
  const name = relative(root, file).split(sep).join('/');
  const nameBytes = Buffer.from(name, 'utf8');
  const data = readFileSync(file);
  const checksum = crc32(data);
  const { time, date } = dosTime(statSync(file).mtime);
  if (nameBytes.length > 65535 || data.length > 0xffffffff) throw new Error(`Berkas terlalu besar untuk ZIP: ${name}`);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6);
  local.writeUInt16LE(time, 10);
  local.writeUInt16LE(date, 12);
  local.writeUInt32LE(checksum, 14);
  local.writeUInt32LE(data.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBytes.length, 26);
  chunks.push(local, nameBytes, data);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(time, 12);
  central.writeUInt16LE(date, 14);
  central.writeUInt32LE(checksum, 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(nameBytes.length, 28);
  central.writeUInt32LE(offset, 42);
  directory.push(central, nameBytes);
  offset += local.length + nameBytes.length + data.length;
}

const directorySize = directory.reduce((total, chunk) => total + chunk.length, 0);
const count = directory.length / 2;
if (count > 65535 || offset > 0xffffffff || directorySize > 0xffffffff) throw new Error('ZIP terlalu besar.');
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(count, 8);
end.writeUInt16LE(count, 10);
end.writeUInt32LE(directorySize, 12);
end.writeUInt32LE(offset, 16);

mkdirSync('release', { recursive: true });
const output = resolve('release', `adstudio-${target === 'app' ? '' : 'landing-'}v${version}.zip`);
writeFileSync(output, Buffer.concat([...chunks, ...directory, end]));
console.log(`ZIP siap: ${output} (${count} berkas)`);
