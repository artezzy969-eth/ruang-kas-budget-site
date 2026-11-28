// Ruang Kas — main.ts
//
// The entry point the grader runs (Node 22+, standard library only).
// It assembles the hand-in in the output directory:
//
//   <output>/app/          the site, copied as-is from app/ beside this file
//   <output>/screenshots/  the site's screenshots, copied from screenshots/
//   <output>/dossier.json  the judge's summary, written by the vendored
//                          make.fun library from exactly those files
//
// Outside the grader the output directory is MAKEFUN_OUTPUT_DIR; inside it
// the grader mounts /output. Either way the directory itself is never
// removed — only what is already inside it is cleared first, so a second
// run over a stale output writes exactly the same bytes as the first.
// Run it with:  MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-frontend.ts';

// The folder this file lives in; app/ and screenshots/ sit beside it.
const here = fileURLToPath(new URL('.', import.meta.url));

// Where the hand-in goes: the grader's mount, or the local stand-in.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Make sure the output directory exists, then empty it — contents only,
// never the directory itself, so a mounted /output stays mounted.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}

// The site itself, and its screenshots when they have been taken.
cpSync(join(here, 'app'), join(outDir, 'app'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The dossier, byte for byte as the make.fun library writes it, under the
// competition's own caps: source text at most 163840 bytes, at most 4
// screenshots of at most 256 KiB each, app/ at most 993 entries and 16 MiB.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    app_max_files: 993,
    app_max_bytes: 16777216,
  }),
);

console.log(`Ruang Kas hand-in written to ${outDir}`);
