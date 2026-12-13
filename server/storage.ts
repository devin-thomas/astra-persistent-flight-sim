import { DatabaseSync } from 'node:sqlite'
import { Pool } from 'pg'
import { betterAuth, type BetterAuthOptions } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'

/** One storage contract, tested on local SQLite and an isolated PostgreSQL VM.
 * All read-modify-write operations compare the prior revision on the server. */
export type Value = string | number | null
export interface SQL {
  query(text: string, params?: Value[]): Promise<{ rows: Record<string, unknown>[] }>
}
export function sqlite(db: DatabaseSync): SQL {
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;')
  return {
    async query(text, params = []) {
      const args: Value[] = []
      const q = text.replace(/\$(\d+)/g, (_, i) => {
        args.push(params[Number(i) - 1])
        return '?'
      })
      const stmt = db.prepare(q)
      if (/^\s*SELECT/i.test(q) || /\bRETURNING\b/i.test(q)) return { rows: stmt.all(...args) }
      stmt.run(...args)
      return { rows: [] }
    },
  }
}
export const migration = [
  'CREATE TABLE IF NOT EXISTS astra_objects (id TEXT PRIMARY KEY, owner TEXT NOT NULL, revision BIGINT NOT NULL, title TEXT NOT NULL, payload TEXT NOT NULL, updated BIGINT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS astra_private_index ON astra_objects(owner, updated)',
  'CREATE TABLE IF NOT EXISTS astra_shares (id TEXT PRIMARY KEY, object_id TEXT NOT NULL REFERENCES astra_objects(id) ON DELETE CASCADE, owner TEXT NOT NULL, kind TEXT NOT NULL, revision BIGINT NOT NULL, payload TEXT NOT NULL, created BIGINT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS astra_rooms (id TEXT PRIMARY KEY, owner TEXT NOT NULL, revision BIGINT NOT NULL, payload TEXT NOT NULL, updated BIGINT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS astra_events (day TEXT NOT NULL, category TEXT NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL, total BIGINT NOT NULL, PRIMARY KEY(day, category, kind, value))',
]
export const serviceTables = ['astra_events', 'astra_rooms', 'astra_shares', 'astra_objects']
export async function migrate(sql: SQL) {
  for (const ddl of migration) await sql.query(ddl)
}
export async function rollbackEmpty(sql: SQL) {
  for (const name of serviceTables) {
    const result = await sql.query('SELECT 1 FROM ' + name + ' LIMIT 1')
    if (result.rows.length) throw new Error('Refusing rollback on non-empty tables')
  }
  for (const name of serviceTables) await sql.query('DROP TABLE ' + name)
}
export function authOptions(
  database: DatabaseSync | Pool,
  secret: string,
  origin: string,
): BetterAuthOptions {
  return {
    appName: 'Astra flight lab',
    database,
    secret,
    baseURL: origin,
    trustedOrigins: [origin],
    emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128, autoSignIn: true },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    telemetry: { enabled: false },
    logger: { disabled: true },
    advanced: {
      cookiePrefix: 'astra',
      useSecureCookies: origin.startsWith('https:'),
      ipAddress: { disableIpTracking: true },
    },
  }
}
export async function connect(
  database: DatabaseSync | Pool,
  origin: string,
  secret: string,
  install = false,
) {
  const db = database instanceof DatabaseSync ? sqlite(database) : (database as SQL)
  const options = authOptions(database, secret, origin)
  if (install) {
    const plan = await getMigrations(options)
    await plan.runMigrations()
    await migrate(db)
  }
  return { db, auth: betterAuth(options), origin }
}
export type Service = Awaited<ReturnType<typeof connect>>
export class Problem extends Error {
  status: number
  constructor(status: number, reason: string) {
    super(reason)
    this.status = status
  }
}
export function postgres(url: string) {
  const uri = new URL(url)
  if (
    !['postgres:', 'postgresql:'].includes(uri.protocol) ||
    !uri.hostname.endsWith('.neon.tech') ||
    !uri.password
  )
    throw new Error('An isolated Neon URL is required')
  uri.searchParams.set('sslmode', 'verify-full')
  return new Pool({
    connectionString: uri.toString(),
    max: 4,
    connectionTimeoutMillis: 7500,
    idleTimeoutMillis: 15000,
    allowExitOnIdle: true,
  })
}
const instances = new Map<string, Promise<Service>>()
export function service(host: string) {
  const env = process.env
  const local = !env.VERCEL && env.ASTRA_LOCAL === '1' && /^(127\.0\.0\.1|localhost):\d+$/.test(host)
  const origin = local
    ? 'http://' + host
    : (env.ASTRA_ORIGIN ?? (env.VERCEL_URL ? 'https://' + env.VERCEL_URL : ''))
  if (
    !local &&
    (!origin.startsWith('https://') ||
      new URL(origin).host !== host ||
      !env.ASTRA_DATABASE_URL ||
      !env.ASTRA_AUTH_SECRET ||
      env.ASTRA_AUTH_SECRET.length < 32 ||
      env.ASTRA_STORAGE !== 'isolated')
  ) {
    throw new Problem(503, 'Hosted storage is not configured. Local flight and files are available.')
  }
  let live = instances.get(origin)
  if (!live) {
    if (local) {
      mkdirSync('.cache', { recursive: true })
      const file = env.ASTRA_FIXTURES === '1' ? ':memory:' : '.cache/flight.sqlite'
      live = connect(new DatabaseSync(file), origin, randomBytes(40).toString('hex'), true)
    } else live = connect(postgres(env.ASTRA_DATABASE_URL!), origin, env.ASTRA_AUTH_SECRET!)
    instances.set(origin, live)
    live.catch(() => instances.delete(origin))
  }
  return live
}
