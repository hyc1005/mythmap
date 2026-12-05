import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { publishingFiles } from './scripts/publish-files.mjs';

function publishAssets() {
  let publicDir;
  return {
    name: 'publish-optimized-assets',
    apply: 'build',
    configResolved(config) { publicDir = config.publicDir; },
    async generateBundle() {
      const files = await publishingFiles(publicDir, new URL('./src/optimized-assets.json', import.meta.url));
      for (const filename of files) this.emitFile({ type: 'asset', fileName: filename, source: await readFile(join(publicDir, filename)) });
    },
  };
}

const version = bytes => createHash('sha256').update(bytes).digest('hex');

export default defineConfig(async () => {
  const [world, basemap] = await Promise.all([
    readFile(new URL('./public/data/myth-world.json', import.meta.url)),
    readFile(new URL('./public/data/geography/natural-earth-50m-v5.1.2.geojson', import.meta.url)),
  ]);
  return {
    plugins: [react(), publishAssets()],
    define: {
      'import.meta.env.WORLD_VERSION': JSON.stringify(version(world)),
      'import.meta.env.WORLD_REVISION': JSON.stringify(JSON.parse(world).revision || ''),
      'import.meta.env.BASEMAP_VERSION': JSON.stringify(version(basemap)),
    },
    server: { host: '0.0.0.0' },
    build: { copyPublicDir: false, rollupOptions: { output: { manualChunks: { openlayers: ['ol'], react: ['react', 'react-dom', 'react-dom/client'] } } } },
  };
});
