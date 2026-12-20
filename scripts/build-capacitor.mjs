import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const webDir = path.join(root, 'www');
const excluded = new Set(['.git', '.github', 'node_modules', 'www', 'android', 'ios', 'functions', 'native', 'scripts']);

async function copyTree(src, dest) {
  await fs.mkdir(dest, { recursive: true });
  for (const entry of await fs.readdir(src, { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue;
    if (['package.json', 'package-lock.json', 'capacitor.config.json'].includes(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) await copyTree(from, to);
    else if (entry.isFile()) await fs.copyFile(from, to);
  }
}

await fs.rm(webDir, { recursive: true, force: true });
await copyTree(root, webDir);
await build({
  entryPoints: [path.join(root, 'native', 'browser-native-bridge.entry.js')],
  outfile: path.join(webDir, 'browser-native-bridge.js'),
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['safari15', 'chrome66'],
  minify: true,
  legalComments: 'none'
});
console.log('Capacitor web assets prepared at ./www (including native WebView bridge).');
