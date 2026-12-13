import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { PGlite } from '@electric-sql/pglite'
import { randomBytes } from 'node:crypto'
import { connect, migrate, rollbackEmpty, serviceTables, type SQL } from '../server/storage.ts'
test('isolated Better Auth and SQLite, safe rollback and reapply', async () => {
  const db = new DatabaseSync(':memory:')
  const sys = await connect(db, 'http://localhost:5388', randomBytes(36).toString('hex'), true)
  const user = await sys.auth.api.signUpEmail({
    body: { name: 'Test', email: 'solo@example.invalid', password: randomBytes(20).toString('hex') },
  })
  assert.ok(user.user.id)
  await rollbackEmpty(sys.db)
  await migrate(sys.db)
  assert.equal(db.prepare('SELECT count(*) n FROM user').get()?.n, 1)
  db.close()
})
test('PostgreSQL service schema checks CAS, foreign keys and empty-only rollback', async () => {
  const pg = new PGlite()
  const sql = pg as unknown as SQL
  try {
    await migrate(sql)
    await migrate(sql)
    await sql.query('INSERT INTO astra_objects VALUES ($1,$2,1,$3,$4,0)', ['a', 'account', 'test', '{}'])
    await assert.rejects(rollbackEmpty(sql))
    const missed = await sql.query(
      'UPDATE astra_objects SET revision=2 WHERE id=$1 AND revision=3 RETURNING id',
      ['a'],
    )
    assert.equal(missed.rows.length, 0)
    await sql.query("INSERT INTO astra_shares VALUES ('b','a','account','route',1,'{}',1)")
    await sql.query("DELETE FROM astra_objects WHERE id='a'")
    assert.equal((await sql.query('SELECT * FROM astra_shares')).rows.length, 0)
    await rollbackEmpty(sql)
    for (const name of serviceTables) await assert.rejects(sql.query('SELECT * FROM ' + name))
    await migrate(sql)
  } finally {
    await pg.close()
  }
})
