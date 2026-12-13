import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { FlightSession } from '../src/engine/archive.ts'
import { LibraryOp, Publication, project } from '../src/engine/share.ts'
import { type SQL, Problem } from './storage.ts'
const unknown = () => new Problem(404, 'Object unavailable')
const conflict = () =>
  new Problem(
    409,
    'Another device saved a newer revision. Your flight is intact. Save it as a separate copy or reload the newer cloud flight.',
  )
const numeric = (x: Record<string, unknown>) => ({ ...x, revision: Number(x.revision) })

export async function readShare(db: SQL, key: string) {
  const id = z.uuid().parse(key)
  const [row] = (await db.query('SELECT payload FROM astra_shares WHERE id=$1', [id])).rows
  if (!row) throw unknown()
  return Publication.parse(JSON.parse(String(row.payload)))
}
export async function library(db: SQL, owner: string, body: unknown) {
  const op = LibraryOp.parse(body)
  if (op.action === 'list') {
    const files = await db.query(
      'SELECT id,title,updated,revision FROM astra_objects WHERE owner=$1 ORDER BY updated DESC',
      [owner],
    )
    const links = await db.query(
      'SELECT id,object_id,kind,revision FROM astra_shares WHERE owner=$1 ORDER BY created DESC',
      [owner],
    )
    return {
      objects: files.rows.map((x) => ({ ...numeric(x), updated: Number(x.updated) })),
      shares: links.rows.map(numeric),
    }
  }
  if (op.action === 'create') {
    const id = randomUUID()
    await db.query(
      'INSERT INTO astra_objects(id,owner,revision,title,payload,updated) VALUES ($1,$2,1,$3,$4,$5)',
      [id, owner, op.data.name, JSON.stringify(op.data), Date.now()],
    )
    return { id, revision: 1 }
  }
  const id = op.id
  if (op.action === 'revoke') {
    const row = await db.query('DELETE FROM astra_shares WHERE id=$1 AND owner=$2 RETURNING id', [id, owner])
    if (!row.rows.length) throw unknown()
    return { revoked: true }
  }
  const [row] = (
    await db.query('SELECT payload,revision FROM astra_objects WHERE id=$1 AND owner=$2', [id, owner])
  ).rows
  if (!row) throw unknown()
  const revision = Number(row.revision)
  if (op.action === 'read') return { data: JSON.parse(String(row.payload)), revision, id }
  if (revision !== op.revision) throw conflict()
  if (op.action === 'publish') {
    const key = randomUUID()
    const data = FlightSession.parse(JSON.parse(String(row.payload)))
    if (['route', 'ghost'].includes(op.kind) && data.replay.path.length < 2)
      throw new Problem(422, 'Record a longer route before publishing.')
    const item = project(data, op.kind, key, revision)
    // Guard both version and ownership within the write, including concurrent deletion.
    const result = await db.query(
      'INSERT INTO astra_shares(id,object_id,owner,kind,revision,payload,created) SELECT $1,id,owner,$2,revision,$3,$4 FROM astra_objects WHERE id=$5 AND owner=$6 AND revision=$7 RETURNING id',
      [key, op.kind, JSON.stringify(item), Date.now(), id, owner, revision],
    )
    if (!result.rows.length) throw conflict()
    return item.manifest
  }
  const result =
    op.action === 'update'
      ? await db.query(
          'UPDATE astra_objects SET title=$1,payload=$2,updated=$3,revision=revision+1 WHERE id=$4 AND owner=$5 AND revision=$6 RETURNING revision',
          [op.data.name, JSON.stringify(op.data), Date.now(), id, owner, revision],
        )
      : await db.query(
          'DELETE FROM astra_objects WHERE id=$1 AND owner=$2 AND revision=$3 RETURNING revision',
          [id, owner, revision],
        )
  if (!result.rows.length) throw conflict()
  return op.action === 'delete' ? { deleted: true } : { id, revision: revision + 1 }
}
