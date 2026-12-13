import { postgres } from '../server/storage.ts'
import { purge } from '../server/signals.ts'
const { ASTRA_STORAGE, ASTRA_DATABASE_URL } = process.env
if (ASTRA_STORAGE !== 'isolated' || !ASTRA_DATABASE_URL)
  throw new Error('An isolated Astra database is required.')
const db = postgres(ASTRA_DATABASE_URL)
try {
  if (process.argv.includes('--purge')) await purge(db)
  const rows = (
    await db.query(
      'SELECT day,category,kind,value,total FROM astra_events ORDER BY day DESC,category,kind,value',
    )
  ).rows
  console.log(
    JSON.stringify(
      {
        label: 'Event totals, not persons. Only independently classified usage can inform a separate review.',
        rows,
      },
      null,
      2,
    ),
  )
} finally {
  await db.end()
}
