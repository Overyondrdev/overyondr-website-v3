// Fails the build if a licensed 205TF font file (Exposure, Milling, or any other 205TF face) is in the repository or
// in public/. The repository is public: the brand fonts live only in the private R2 bucket `yondr-v1-licensed-fonts`
// and the Worker serves them to signed-in people (worker/yondr-fonts.js; overyondr-website-v1 handbook 13 "Brand
// type", decisions of 5 and 11 Dec 2026). Never commit them.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LICENSED = /(milling|205tf|exposure)[^/]*\.(otf|ttf|woff2?|eot)$/i;
const files = [];
try {
  files.push(...execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean));
} catch {
  // Not a git checkout (e.g. a source archive): public/ is still checked below.
}
const walk = (dir) =>
  readdirSync(dir).flatMap((f) =>
    statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)],
  );
if (existsSync('public')) files.push(...walk('public'));
const bad = [...new Set(files.filter((f) => LICENSED.test(f)))];
if (bad.length) {
  console.error(
    'Licensed 205TF font files must not be in this repository or in public/ (they are served from R2):',
  );
  for (const f of bad) console.error('  ' + f);
  process.exit(1);
}
console.log('OK: no licensed 205TF font files in the repository or public/');
