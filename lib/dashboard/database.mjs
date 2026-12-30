import { createPool } from 'mysql2/promise'
import { createHmac } from 'node:crypto'
import { activity, empty, lessons, merge, schema } from './model.mjs'
export function mysqlAccounts(db, secret) {
  return {
    allow: (ip, creating) => allow(db, secret, ip, creating),
    create: (id, hash) =>
      db.execute('INSERT INTO ds_users(id,access_hash) VALUES (?,?)', [
        id,
        hash,
      ]),
    login: async (hash) => {
      const [[user]] = await db.execute(
        'SELECT id FROM ds_users WHERE access_hash=?',
        [hash],
      )
      return user
    },
    rotate: async (id, hash, next) => {
      const [result] = await db.execute(
        'UPDATE ds_users SET access_hash=? WHERE id=? AND access_hash=?',
        [next, id, hash],
      )
      return result.affectedRows === 1
    },
    sync: (hash, data) => sync(db, hash, data),
  }
}
export function database(env) {
  const u = new URL(env.ACCOUNT_MYSQL_URL)
  if (
    u.protocol !== 'mysql:' ||
    !u.hostname ||
    !u.username ||
    !u.password ||
    u.pathname.length < 2
  )
    throw Error('Incomplete MySQL connection')
  return createPool({
    host: u.hostname,
    port: Number(u.port || 3306),
    database: decodeURIComponent(u.pathname.slice(1)),
    user: decodeURIComponent(u.username),
    password: decodeURIComponent(u.password),
    ssl: {
      rejectUnauthorized: true,
      verifyIdentity: true,
      ...(env.ACCOUNT_MYSQL_CA
        ? { ca: env.ACCOUNT_MYSQL_CA.replaceAll('\\n', '\n') }
        : {}),
    },
    connectionLimit: 3,
    queueLimit: 10,
    connectTimeout: 5000,
    idleTimeout: 20000,
  })
}
export async function allow(pool, secret, ip, creating) {
  const now = Date.now(),
    window = creating ? 3600000 : 60000
  const tag = window + ':' + Math.floor(now / window) + ':' + ip
  const key = createHmac('sha256', secret).update(tag).digest('hex')
  await pool.execute(
    'INSERT INTO ds_quota(bucket,hits,expires) VALUES (?,1,?) ON DUPLICATE KEY UPDATE hits=hits+1',
    [key, now + window],
  )
  const [[row]] = await pool.execute(
    'SELECT hits FROM ds_quota WHERE bucket=?',
    [key],
  )
  if (row.hits === 1)
    await pool.execute('DELETE FROM ds_quota WHERE expires < ? LIMIT 100', [
      now,
    ])
  return row.hits <= (creating ? 6 : 30)
}
async function load(db, u) {
  const data = empty()
  data.goal = { target: u.goal, at: u.goal_at }
  if (u.daily) data.daily = u.daily
  const [rows] = await db.execute('SELECT * FROM ds_progress WHERE user_id=?', [
    u.id,
  ])
  for (const row of rows)
    data.items[row.lesson_id] = {
      at: row.touched,
      step: row.step,
      visited: row.visited,
      complete: !!row.complete,
      ...(row.review ? { review: row.review } : {}),
    }
  const [log] = await db.execute(
    'SELECT * FROM ds_attempts WHERE user_id=? ORDER BY attempted_at,id',
    [u.id],
  )
  data.attempts = log.map((r) => ({
    key: r.lesson_id,
    id: r.id,
    task: r.task,
    at: r.attempted_at,
    day: r.local_day,
    ok: !!r.passed,
  }))
  return schema.parse(data)
}
async function save(db, user, before, data) {
  const entries = Object.entries(data.items)
  await db.execute('UPDATE ds_users SET goal=?,goal_at=?,daily=? WHERE id=?', [
    data.goal.target,
    data.goal.at,
    JSON.stringify(data.daily) ?? null,
    user,
  ])
  if (entries.length) {
    const used = entries
      .map(([key]) => lessons.get(key))
      .sort((a, b) => a.key.localeCompare(b.key))
    await db.query(
      'INSERT INTO ds_lessons(id,module,title) VALUES ? AS incoming ON DUPLICATE KEY UPDATE title=incoming.title,module=incoming.module',
      [used.map((l) => [l.key, l.group, l.title])],
    )
    const rows = entries.map(([k, p]) => [
      user,
      k,
      p.step,
      JSON.stringify(p.visited),
      p.complete,
      p.at,
      JSON.stringify(p.review) ?? null,
    ])
    await db.query(
      'INSERT INTO ds_progress(user_id,lesson_id,step,visited,complete,touched,review) VALUES ? AS incoming ON DUPLICATE KEY UPDATE step=incoming.step,visited=incoming.visited,complete=incoming.complete,touched=incoming.touched,review=incoming.review',
      [rows],
    )
  }
  const known = new Set(before.attempts.map((a) => a.id))
  const added = data.attempts.filter((a) => !known.has(a.id))
  if (added.length)
    await db.query(
      'INSERT INTO ds_attempts(user_id,id,lesson_id,task,passed,attempted_at,local_day) VALUES ?',
      [added.map((a) => [user, a.id, a.key, a.task, a.ok, a.at, a.day])],
    )
  const awards = activity(data).badges.filter((b) => b.won)
  if (awards.length)
    await db.query(
      'INSERT INTO ds_achievements(user_id,badge) VALUES ? ON DUPLICATE KEY UPDATE badge=ds_achievements.badge',
      [awards.map((b) => [user, b.id])],
    )
}
export async function sync(pool, hash, incoming) {
  const db = await pool.getConnection()
  try {
    await db.beginTransaction()
    const [[u]] = await db.execute(
      'SELECT * FROM ds_users WHERE access_hash=? FOR UPDATE',
      [hash],
    )
    if (!u) {
      await db.rollback()
      return null
    }
    const before = await load(db, u)
    const data = merge(before, incoming)
    // A failed first attempt can exist before a learner has saved any lesson steps.
    for (const e of data.attempts)
      data.items[e.key] ??= { at: 0, step: 0, visited: [0], complete: false }
    await save(db, u.id, before, data)
    await db.commit()
    return data
  } catch (err) {
    await db.rollback()
    throw err
  } finally {
    db.release()
  }
}
