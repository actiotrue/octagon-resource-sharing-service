import { sql } from 'drizzle-orm'
import { db } from '../db'

export default defineEventHandler(async () => {
  const startedAt = Date.now()
  await db.execute(sql`select 1`)

  return {
    status: 'ok',
    database: 'up',
    latencyMs: Date.now() - startedAt,
    timestamp: new Date().toISOString(),
  }
})
