import { readdir, readFile, writeFile } from 'node:fs/promises';
const migrations=new URL('../supabase/migrations/',import.meta.url);
const files=(await readdir(migrations)).filter(name=>name.endsWith('.sql')).sort();
const parts=await Promise.all(files.map(async name=>`-- Source: ${name}\n${await readFile(new URL(name,migrations),'utf8')}`));
const output=new URL('../setup-new-project.sql',import.meta.url);
await writeFile(output,'-- GENERATED: run only on a new StudyPilot Supabase project.\n-- For existing projects, apply only unapplied migrations in order.\n-- Rebuild with: node backend/scripts/prepare-setup.mjs\n\n'+parts.join('\n\n'));
console.log(`Prepared backend/setup-new-project.sql from ${files.length} migrations.`);
