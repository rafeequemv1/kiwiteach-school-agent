// Fails when a source file grows past MAX_LINES. Big files are where bugs hide
// and where AI agents lose track; split by responsibility instead.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const MAX_LINES = 400;
const SOURCE = /\.(ts|tsx|mjs|js|css)$/;
// Generated files; migrations, which are append-only history; and the public
// site, imported as-is from the old app (docs/decisions/0004-public-site.md).
const EXEMPT = [
  /\.gen\.ts$/,
  /worker-configuration\.d\.ts$/,
  /^packages\/db\/migrations\//,
  /^apps\/site\//,
];

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((f) => SOURCE.test(f) && !EXEMPT.some((re) => re.test(f)) && existsSync(f));

const tooLong = files
  .map((file) => ({ file, lines: readFileSync(file, 'utf8').split('\n').length }))
  .filter(({ lines }) => lines > MAX_LINES);

if (tooLong.length > 0) {
  for (const { file, lines } of tooLong)
    console.error(`${file}: ${lines} lines (max ${MAX_LINES})`);
  process.exit(1);
}
console.log(`File size: ${files.length} files, all within ${MAX_LINES} lines.`);
