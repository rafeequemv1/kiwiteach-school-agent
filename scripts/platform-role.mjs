// Gives or takes a KiwiTeach staff role, outside any school. Operators run this;
// the API can never grant roles.
//
//   node scripts/platform-role.mjs list [--remote]
//   node scripts/platform-role.mjs grant <email> reviewer|operator [--remote]
//   node scripts/platform-role.mjs revoke <email> reviewer|operator [--remote]
//
// The person must have signed in once (or been loaded from the old app).
import { execFileSync } from 'node:child_process';

const [command, email, role] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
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
    run(`select u.email, coalesce(u.display_name, '') as name, r.role,
           (select count(*) from question_review_marks m where m.reviewer_id = u.id) as reviews
         from platform_roles r join users u on u.id = r.user_id order by r.role, u.email`),
  );
} else if (
  (command === 'grant' || command === 'revoke') &&
  email &&
  ['reviewer', 'operator'].includes(role)
) {
  const user = `(select id from users where email = ${quote(email.trim().toLowerCase())})`;
  if (!run(`select ${user} as id`)[0]?.id) {
    throw new Error(`No account for ${email}. They need to sign in once first.`);
  }
  run(
    command === 'grant'
      ? `insert or ignore into platform_roles (user_id, role) values (${user}, ${quote(role)})`
      : `delete from platform_roles where user_id = ${user} and role = ${quote(role)}`,
  );
  console.log(`${command === 'grant' ? 'Granted' : 'Revoked'} ${role} for ${email}.`);
} else {
  console.log(
    'Usage: node scripts/platform-role.mjs list | grant|revoke <email> reviewer|operator [--remote]',
  );
  process.exitCode = 1;
}
