import { cloud, count } from '../cloud.mjs'
import { activity, merge, schema } from './model.mjs'

export function postgres(env) {
  const sql = cloud(env)
  return {
    allow: (ip, create) =>
      count(
        sql,
        env.ACCOUNT_RATE_SECRET,
        (create ? 'create/' : 'access/') + ip,
        create ? 3600000 : 60000,
        Date.now(),
        create ? 6 : 30,
      ),
    create: (id, hash) =>
      sql`INSERT INTO ds_users(id,access_hash) VALUES (${id},${hash})`,
    login: async (hash) =>
      (await sql`SELECT id FROM ds_users WHERE access_hash=${hash}`)[0],
    rotate: async (id, hash, next) =>
      (
        await sql`UPDATE ds_users SET access_hash=${next}
        WHERE id=${id} AND access_hash=${hash} RETURNING id`
      ).length === 1,
    sync: (hash, data) => sync(sql, hash, data),
  }
}

// Read one consistent snapshot, then atomically apply only to that revision.
// Concurrent writers re-read and merge. Key rotation also invalidates an old write.
async function sync(sql, hash, incoming) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const [user] = await sql`
      SELECT u.id, u.revision, u.goal, u.daily,
        (SELECT jsonb_object_agg(lesson_id, checkpoint) FROM ds_progress
          WHERE user_id=u.id) AS items,
        (SELECT jsonb_agg(jsonb_build_object('id',id,'key',lesson_id,'task',task,
          'ok',passed,'day',local_day,'at',attempted_at) ORDER BY attempted_at,id)
          FROM ds_attempts WHERE user_id=u.id) AS attempts
      FROM ds_users u WHERE access_hash=${hash}`
    if (!user) return null
    const current = schema.parse({
      version: 1,
      goal: user.goal,
      daily: user.daily ?? undefined,
      items: user.items ?? {},
      attempts: user.attempts ?? [],
    })
    const data = merge(current, incoming)
    const seen = new Set(current.attempts.map((a) => a.id))
    const added = data.attempts.filter((a) => !seen.has(a.id))
    for (const a of added)
      data.items[a.key] ??= { at: 0, step: 0, visited: [0], complete: false }
    const awards = activity(data)
      .badges.filter((b) => b.won)
      .map((b) => b.id)
    const [saved] = await sql`
      WITH owner AS (
        UPDATE ds_users SET goal=${JSON.stringify(data.goal)}::jsonb,
          daily=${JSON.stringify(data.daily) ?? null}::jsonb, revision=revision+1
        WHERE id=${user.id} AND access_hash=${hash} AND revision=${user.revision}
        RETURNING id
      ), progress AS (
        INSERT INTO ds_progress(user_id,lesson_id,checkpoint)
        SELECT owner.id, item.key, item.value FROM owner,
          jsonb_each(${JSON.stringify(data.items)}::jsonb) item
        ON CONFLICT (user_id,lesson_id) DO UPDATE SET checkpoint=excluded.checkpoint
        RETURNING user_id,lesson_id
      ), attempts AS (
        INSERT INTO ds_attempts(user_id,id,lesson_id,task,passed,attempted_at,local_day)
        SELECT p.user_id,a.id,a.key,a.task,a.ok,a.at,a.day FROM progress p
        JOIN jsonb_to_recordset(${JSON.stringify(added)}::jsonb)
          AS a(id uuid,key text,task smallint,ok boolean,at bigint,day integer)
          ON a.key=p.lesson_id
        ON CONFLICT (user_id,id) DO NOTHING
      ), awards AS (
        INSERT INTO ds_achievements(user_id,badge)
        SELECT id, jsonb_array_elements_text(${JSON.stringify(awards)}::jsonb) FROM owner
        ON CONFLICT DO NOTHING
      )
      SELECT id FROM owner`
    if (saved) return data
  }
  throw Error('Concurrent sync. Retry.')
}
