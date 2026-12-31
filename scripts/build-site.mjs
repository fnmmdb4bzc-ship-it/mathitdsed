/**
 * Stages the published site into dist/.
 *
 * Deliberately a copy rather than a `publish = "."`: the repo root holds
 * backend/, keycloak/realm-mathit.json and the superseded prototypes, none of
 * which should ever be reachable over HTTP. Copying an explicit list is the
 * same guarantee web/nginx.conf gave with its location allow-list.
 */
import { mkdir, copyFile, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const FILES = [
  ['MathIT.html',          'dist/index.html'],
  ['web/admin.html',       'dist/admin.html'],
  ['web/mathit-auth.js',   'dist/mathit-auth.js'],
  // index.html frames this one in an iframe (src="fractopia.html"), so it has
  // to be served from the site root alongside it or the Fractopia tab 404s.
  // It is deliberately self-contained, with its font embedded as a data URI
  // the same way index.html does it, so adding it widens the published surface
  // by exactly one file: no stylesheet and no font file travel with it.
  ['fractopia.html',       'dist/fractopia.html'],
  // A standalone marketing preview, deliberately a separate file rather than
  // a mode inside MathIT.html, so nothing here can ever affect the real app.
  // It is NOT kept in sync automatically - see the comment near the top of
  // preview.html.
  ['preview.html',         'dist/preview.html'],
  // PWA installability, for the Android (TWA), Microsoft Store (MSIX) and
  // iOS (PWABuilder Xcode project) packages - see sw.js's own comment for
  // why the worker stays network-first rather than caching aggressively.
  ['manifest.json',        'dist/manifest.json'],
  ['sw.js',                'dist/sw.js'],
];

const DIRS = [
  ['icons', 'dist/icons'],
];

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });

for (const [from, to] of FILES) {
  await copyFile(from, to);
  console.log(`  ${from} -> ${to}`);
}

async function copyDir(from, to) {
  await mkdir(to, { recursive: true });
  const entries = await readdir(from, { withFileTypes: true });
  for (const entry of entries) {
    const src = join(from, entry.name), dest = join(to, entry.name);
    if (entry.isDirectory()) await copyDir(src, dest);
    else await copyFile(src, dest);
  }
}
let dirFileCount = 0;
for (const [from, to] of DIRS) {
  await copyDir(from, to);
  const entries = await readdir(from, { recursive: true });
  dirFileCount += entries.length;
  console.log(`  ${from}/ -> ${to}/ (${entries.length} files)`);
}

console.log(`staged ${FILES.length} files and ${DIRS.length} director${DIRS.length === 1 ? 'y' : 'ies'} (${dirFileCount} files) into dist/`);
