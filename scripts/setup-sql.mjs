import {readFile} from 'node:fs/promises';

// Later migrations extend functions installed by earlier ones.
const migrations = ['schema', 'plans', 'activities', 'plan-editor', 'record-editor', 'agent-records', 'custom-exercises'];
for (const name of migrations) {
  const sql = await readFile(new URL(`../supabase/${name}.sql`, import.meta.url), 'utf8');
  process.stdout.write(`-- ${name}.sql\n${sql}\n`);
}
