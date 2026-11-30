// Emberwild — hand-in program for make.fun best-survival-game-20261130-2200.
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts. Standard library only; runs on Node 22.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

function fail(message: string): never {
  console.error('main.ts: ' + message);
  process.exit(1);
}

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
if (!existsSync(gameDir)) fail('game/ is missing from the repository');
if (!existsSync(shotsDir)) fail('screenshots/ is missing from the repository');

mkdirSync(outDir, { recursive: true });
// The grader mounts /output as a root-owned directory: it starts empty,
// so there is nothing to clear, and clearing it means removing only the
// entries inside it — never the directory itself, which we cannot remove.
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
mkdirSync(join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });

cpSync(gameDir, join(outDir, 'game'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// Sanity check the copy before building the dossier: the game must have
// its entry page and at least one screenshot, or the hand-in is empty.
const copiedShots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.'));
if (!existsSync(join(outDir, 'game', 'index.html'))) fail('game/index.html did not copy to the output');
if (copiedShots.length < 3) fail('expected 3-4 screenshots, found ' + copiedShots.length);

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log('main.ts: wrote ' + outDir + ' (dossier.json ' + dossier.length + ' bytes)');
