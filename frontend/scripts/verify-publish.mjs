import assert from 'node:assert/strict';
import { access, readdir, readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { publishingFiles } from './publish-files.mjs';

const frontend = new URL('../', import.meta.url);
const dist = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + sep) : new URL('dist/', frontend);
const included = await publishingFiles(fileURLToPath(new URL('public/', frontend)), new URL('src/optimized-assets.json', frontend));
let retainedBytes = 0, excludedBytes = 0, files = 0;
async function check(directory, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = prefix + entry.name;
    if (entry.isDirectory()) await check(new URL(entry.name + '/', directory), filename + '/');
    else if (entry.isFile()) {
      const source = new URL(entry.name, directory);
      const published = new URL(filename, dist);
      if (!included.has(filename)) {
        await assert.rejects(access(published), { code: 'ENOENT' }, `${filename}: unused source stays out of publishing output`);
        excludedBytes += (await stat(source)).size;
      } else {
        const size = (await stat(source)).size;
        assert.equal((await stat(published)).size, size, `${filename}: publishing asset matches source`);
        assert.ok((await readFile(published)).equals(await readFile(source)), `${filename}: publishing asset bytes match`);
        retainedBytes += size; files++;
      }
    }
  }
}
await check(new URL('public/', frontend));
const allowedDirectories = new Set(['assets']);
for (const filename of included) {
  const segments = filename.split('/');
  for (let depth = 1; depth < segments.length; depth++) allowedDirectories.add(segments.slice(0, depth).join('/'));
}
async function checkOutput(directory, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (entry.isDirectory() && allowedDirectories.has(name)) {
      await checkOutput(new URL(entry.name + '/', directory), name + '/');
      continue;
    }
    assert.ok(entry.isFile() && (included.has(name) || name === 'index.html'
      || /^assets\/[^/]+-[\w-]{8}\.(js|css|woff2?)$/.test(name)), `Unexpected publishing output: ${name}`);
  }
}
await checkOutput(dist);
await access(new URL('index.html', dist));
await assert.rejects(access(new URL('data/geography/relief.webp', dist)), { code: 'ENOENT' }, 'Retired Natural Earth backdrop is not published');
for (const filename of ['data/myth-world.json', 'data/geography/natural-earth-50m-v5.1.2.geojson',
  'opening-film.html', 'fonts/shanhai-title.woff2', 'fonts/shanhai-bestiary.woff2', 'fonts/atlas-northern-tan.woff2',
  'fonts/shanhai-title-dongshan.woff2', 'fonts/atlas-eastern-rare.woff2', 'fonts/shanhai-title-zhongshan.woff2',
  'fonts/atlas-central-rare.woff2', 'fonts/atlas-central-exth.woff2', 'fonts/noto-serif-sc-LICENSE.txt']) {
  await access(new URL(filename, dist));
}
console.log(`PASS: ${files} public assets (${(retainedBytes / 1e6).toFixed(1)} MB); ${(excludedBytes / 1e6).toFixed(1)} MB duplicate originals excluded, all sources retained.`);
