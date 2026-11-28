#!/usr/bin/env node
// UPFALL — hand-in for make.fun's "Make Minecraft (with a twist!)" bounty.
//
// The playable game lives in ./game: static files (index.html, CSS, ES modules and a vendored
// three.js build) that a desktop browser opens offline, with no network request and no build step.
// This program assembles the entry the grader reads:
//
//   <output>/game/            a byte-for-byte copy of ./game
//   <output>/screenshots/     the four 1280x800 captures in ./screenshots
//   <output>/dossier.json     make.fun's makefun/dossier/v1 summary of both, from vendor/makefun-game.ts
//
// The output directory is $MAKEFUN_OUTPUT_DIR when set (handy locally: MAKEFUN_OUTPUT_DIR=out), and
// /output otherwise, which is where the grader runs it. Node 22+ runs this file as-is:
//
//   node main.ts
//
// Nothing is fetched, nothing outside this repository is read, and the only cap that changes the
// dossier's bytes is text_max_bytes; the rest are the scorer's, passed so this program refuses an
// entry the scorer would refuse.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SOURCE_GAME = join(ROOT, 'game');
const SOURCE_SHOTS = join(ROOT, 'screenshots');
const OUTPUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The scorer's gate.json caps, verbatim. text_max_bytes shapes the dossier's text; the others only
// guard: 4 screenshots of at most 256 KiB, a game/ of at most 993 entries and 48 MiB, paths of at
// most 1000 bytes (game/ shares the output's 1000-entry cap with screenshots/ and dossier.json).
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const fail = (message) => {
  console.error(`main.ts: ${message}`);
  process.exit(1);
};

// Copy a directory tree file by file (the standard library's recursive copy would also lug along
// whatever the platform adds, and this keeps the copy inspectable: same names, same bytes, same
// directory shape, nothing else). Symbolic links are refused rather than followed.
function copyTree(from, to, label) {
  if (!existsSync(from) || !statSync(from).isDirectory()) fail(`no ${label}/ directory beside main.ts`);
  mkdirSync(to, { recursive: true });
  let files = 0;
  let bytes = 0;
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) {
      const inner = copyTree(src, dst, `${label}/${entry.name}`);
      files += inner.files;
      bytes += inner.bytes;
    } else if (entry.isFile()) {
      copyFileSync(src, dst);
      files += 1;
      bytes += statSync(dst).size;
    } else {
      fail(`${label}/${entry.name} is not a plain file or directory`);
    }
  }
  return { files, bytes };
}

// ---------------------------------------------------------------- inputs

if (!existsSync(join(SOURCE_GAME, 'index.html'))) fail('game/index.html is missing: the browser needs a page to load');
if (!existsSync(join(SOURCE_GAME, 'vendor', 'three.min.js'))) fail('game/vendor/three.min.js is missing: UPFALL renders through the vendored three.js');

const shots = existsSync(SOURCE_SHOTS)
  ? readdirSync(SOURCE_SHOTS).filter((name) => /\.(png|jpe?g)$/i.test(name)).sort()
  : [];
if (shots.length < 3) fail(`screenshots/ holds ${shots.length} images: the entry needs 3 or 4`);
if (shots.length > CAPS.screenshots.max) fail(`screenshots/ holds ${shots.length} images: at most ${CAPS.screenshots.max}`);
for (const name of shots) {
  const { size } = statSync(join(SOURCE_SHOTS, name));
  if (size > CAPS.screenshots.max_bytes) fail(`screenshots/${name} is ${size} bytes, over the ${CAPS.screenshots.max_bytes} allowed`);
}
if (!shots[0].startsWith('1-')) fail(`screenshots/${shots[0]} is the cover: the first name must start with "1-"`);

// ---------------------------------------------------------------- assemble

if (OUTPUT === ROOT) fail('the output directory cannot be the repository itself');
rmSync(join(OUTPUT, 'game'), { recursive: true, force: true });
rmSync(join(OUTPUT, 'screenshots'), { recursive: true, force: true });
rmSync(join(OUTPUT, 'dossier.json'), { force: true });
mkdirSync(OUTPUT, { recursive: true });

const game = copyTree(SOURCE_GAME, join(OUTPUT, 'game'), 'game');
const copiedShots = copyTree(SOURCE_SHOTS, join(OUTPUT, 'screenshots'), 'screenshots');

let dossier;
try {
  dossier = buildDossier(OUTPUT, CAPS);
} catch (error) {
  fail(`${error.name ?? 'Error'}: ${error.message}${error.limit ? ` (cap ${error.limit})` : ''}`);
}
writeFileSync(join(OUTPUT, 'dossier.json'), dossier);

console.log(`UPFALL handed in to ${OUTPUT}`);
console.log(`  game/        ${game.files} files, ${(game.bytes / 1024).toFixed(1)} KiB`);
console.log(`  screenshots/ ${copiedShots.files} images, cover ${shots[0]}, ${(copiedShots.bytes / 1024).toFixed(1)} KiB`);
console.log(`  dossier.json ${(dossier.length / 1024).toFixed(1)} KiB`);
