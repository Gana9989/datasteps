import { readFileSync } from 'node:fs'
import { neon } from '@neondatabase/serverless'
import catalog from '../content/dashboard.json' with { type: 'json' }

const sql = neon(process.env.DATABASE_URL)
const ddl = readFileSync(new URL('../db/postgres.sql', import.meta.url), 'utf8')
const statements = ddl
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean)
const create = process.argv.includes('--create')
const seed = catalog.map(({ key, group, title }) => ({
  id: key,
  module: group,
  title,
}))
// No drops or resets. On an existing database, update the lesson catalog only.
await sql.transaction([
  ...(create ? statements.map((statement) => sql.query(statement)) : []),
  sql`INSERT INTO ds_lessons(id, module, title)
      SELECT id, module, title FROM jsonb_to_recordset(${JSON.stringify(seed)}::jsonb)
        AS c(id text, module text, title text)
      ON CONFLICT (id) DO UPDATE SET module=excluded.module, title=excluded.title`,
])
const [result] = await sql`SELECT count(*)::int AS lessons FROM ds_lessons`
console.log('Neon catalog ready:', result.lessons, 'lessons and projects')
