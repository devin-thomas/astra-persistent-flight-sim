import { connect, postgres, rollbackEmpty } from '../server/storage.ts'
const { ASTRA_STORAGE, ASTRA_DATABASE_URL, ASTRA_AUTH_SECRET, ASTRA_ORIGIN } = process.env
if (
  ASTRA_STORAGE !== 'isolated' ||
  !ASTRA_ORIGIN?.startsWith('https://') ||
  !ASTRA_DATABASE_URL ||
  !ASTRA_AUTH_SECRET ||
  ASTRA_AUTH_SECRET.length < 32
)
  throw new Error('Set an isolated database, server-only secret, exact HTTPS origin and storage scope.')
const db = postgres(ASTRA_DATABASE_URL)
try {
  if (process.argv.includes('--rollback-empty')) {
    const client = await db.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        'LOCK TABLE astra_events,astra_rooms,astra_shares,astra_objects IN ACCESS EXCLUSIVE MODE',
      )
      await rollbackEmpty(client)
      await client.query('COMMIT')
    } catch (e) {
      await client.query('ROLLBACK')
      throw e
    } finally {
      client.release()
    }
  } else await connect(db, ASTRA_ORIGIN, ASTRA_AUTH_SECRET, true)
  console.log('Isolated storage migration complete.')
} finally {
  await db.end()
}
