import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Mete en el service worker la lista de archivos compilados, para que abra sin conexion desde la primera visita.
const precache = () => ({
  name: 'precache',
  apply: 'build',
  closeBundle() {
    const assets = readdirSync('dist/assets')
      .filter((file) => !file.endsWith('.woff2') || /-latin-wght/.test(file))
      .map((file) => `./assets/${file}`);
    const source = readFileSync('dist/sw.js', 'utf8');
    const version = createHash('sha256').update(source + readFileSync('dist/index.html') + assets.join()).digest('hex').slice(0, 10);
    writeFileSync('dist/sw.js', source.replace('${PREFIX}__VERSION__', '${PREFIX}' + version).replace('...__ASSETS__', `...${JSON.stringify(assets)}`));
  },
});

export default defineConfig({ plugins: [react(), precache()] });
