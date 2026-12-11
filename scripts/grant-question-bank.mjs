// Gives a school a question set (a collection of the question bank), or lists
// what each school has. Operators run this; the API can never grant access.
//
//   node scripts/grant-question-bank.mjs list                      local database
//   node scripts/grant-question-bank.mjs grant <school-slug> <set> --remote
//   node scripts/grant-question-bank.mjs revoke <school-slug> <set> --remote
//
// <set> is the collection's name as the app shows it (for example NEET).
// Catalog sets are open to every school and need no grant.
import { execFileSync } from 'node:child_process';

const [command, slug, setName] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const remote = process.argv.includes('--remote');
const quote = (value) => `'${String(value).replaceAll("'", "''")}'`;

function run(sql) {
  const out = execFileSync(
    'pnpm',
    [
      '--filter',
      '@kiwiteach/api',
      'exec',
      'wrangler',
      'd1',
      'execute',
      'DB',
      remote ? '--remote' : '--local',
      '--json',
      '--command',
      sql,
    ],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] },
  );
  return JSON.parse(out.slice(out.indexOf('['))).flatMap((r) => r.results ?? []);
}

if (command === 'list') {
  console.table(
    run(`select s.slug as school, k.name as question_set, k.is_catalog as catalog
         from school_question_banks a join schools s on s.id = a.school_id
         join knowledge_bases k on k.id = a.kb_id order by s.slug, k.name`),
  );
} else if ((command === 'grant' || command === 'revoke') && slug && setName) {
  if (!/^[a-z0-9-]{3,48}$/.test(slug)) throw new Error(`Not a school web address: ${slug}`);
  const school = `(select id from schools where slug = ${quote(slug)})`;
  const set = `(select id from knowledge_bases where name = ${quote(setName)})`;
  const found = run(`select ${school} as school, ${set} as kb`)[0];
  if (!found?.school) throw new Error(`No school with the web address ${slug}`);
  if (!found?.kb) throw new Error(`No question set named ${setName}`);
  run(
    command === 'grant'
      ? `insert or ignore into question_bank_grants (school_id, kb_id) values (${school}, ${set})`
      : `delete from question_bank_grants where school_id = ${school} and kb_id = ${set}`,
  );
  console.log(`${command === 'grant' ? 'Granted' : 'Revoked'} ${setName} for ${slug}.`);
} else {
  console.log(
    'Usage: node scripts/grant-question-bank.mjs list | grant|revoke <school-slug> <set> [--remote]',
  );
  process.exitCode = 1;
}
