import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import pg from 'pg'
import {
  projectRoot,
  testBaseUrl,
  testDatabaseName,
  testDatabaseUrl,
  testHost,
  testPort,
  testSessionPassword,
} from './helpers/env'

async function ensureTestDatabase(): Promise<void> {
  const probe = new pg.Client({ connectionString: testDatabaseUrl })

  try {
    await probe.connect()
    await probe.end()
    return
  } catch (error) {
    await probe.end().catch(() => {})
    if ((error as { code?: string }).code !== '3D000') {
      throw error
    }
  }

  const adminUrl = new URL(testDatabaseUrl)
  adminUrl.pathname = '/postgres'
  const owner = decodeURIComponent(new URL(testDatabaseUrl).username)
  const admin = new pg.Client({ connectionString: adminUrl.toString() })

  await admin.connect()

  try {
    await admin.query(`create database "${testDatabaseName}" owner "${owner}"`)
  } catch (error) {
    const code = (error as { code?: string }).code
    const command = `psql -U postgres -c 'CREATE DATABASE "${testDatabaseName}" OWNER "${owner}"'`

    if (code === '42501' || code === '55006') {
      throw new Error(
        `Не удалось создать тестовую БД автоматически (нет прав CREATEDB).\n` +
          `Создайте её вручную:\n  ${command}\n` +
          `или укажите готовую TEST_DATABASE_URL в .env.test.`,
      )
    }

    throw error
  } finally {
    await admin.end()
  }
}

function migrateTestDatabase(): void {
  const drizzleKit = resolve(projectRoot, 'node_modules/.bin/drizzle-kit')

  try {
    execFileSync(drizzleKit, ['migrate'], {
      cwd: projectRoot,
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      encoding: 'utf8',
      stdio: 'pipe',
    })
  } catch (error) {
    const detail = error as { stdout?: string; stderr?: string; message?: string }
    throw new Error(
      `Не удалось применить миграции к тестовой БД ${testDatabaseName}.\n` +
        `${detail.stdout ?? ''}${detail.stderr ?? ''}${detail.message ?? ''}`,
    )
  }
}

async function assertPortFree(port: number, host: string): Promise<void> {
  await new Promise<void>((resolvePort, rejectPort) => {
    const server = net.createServer()

    server.once('error', () => {
      rejectPort(
        new Error(
          `Порт ${host}:${port} занят. Остановите сервис на этом порту или задайте TEST_PORT в окружении.`,
        ),
      )
    })
    server.once('listening', () => {
      server.close(() => resolvePort())
    })
    server.listen(port, host)
  })
}

async function waitForServer(server: ChildProcess, logs: () => string): Promise<void> {
  const deadline = Date.now() + 30_000

  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(
        `Тестовый сервер завершился до готовности (код ${server.exitCode}).\n${logs()}`,
      )
    }

    try {
      const response = await fetch(`${testBaseUrl}/api/health`)

      if (response.ok) {
        const health = (await response.json()) as { status?: string; database?: string }

        if (health.status === 'ok' && health.database === 'up') {
          return
        }
      }
    } catch {
      // сервер ещё запускается
    }

    await sleep(200)
  }

  throw new Error(`Тестовый сервер не ответил на ${testBaseUrl}/api/health за 30 секунд.\n${logs()}`)
}

async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null) {
    return
  }

  server.kill('SIGTERM')
  await Promise.race([once(server, 'exit'), sleep(5000)])

  if (server.exitCode === null) {
    server.kill('SIGKILL')
    await Promise.race([once(server, 'exit'), sleep(1000)])
  }
}

export default async function setup(): Promise<() => Promise<void>> {
  await ensureTestDatabase()
  migrateTestDatabase()
  await assertPortFree(testPort, testHost)

  const serverEntry = resolve(projectRoot, '.output/server/index.mjs')
  if (!existsSync(serverEntry)) {
    throw new Error(
      'Не найден собранный сервер (.output/server/index.mjs). Запустите тесты через `pnpm test` или сначала `pnpm build`.',
    )
  }

  let logs = ''
  const server = spawn(process.execPath, [serverEntry], {
    cwd: projectRoot,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOST: testHost,
      PORT: String(testPort),
      NITRO_HOST: testHost,
      NITRO_PORT: String(testPort),
      DATABASE_URL: testDatabaseUrl,
      NUXT_SESSION_PASSWORD: testSessionPassword,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  server.stdout?.on('data', (chunk: Buffer) => {
    logs += chunk.toString()
  })
  server.stderr?.on('data', (chunk: Buffer) => {
    logs += chunk.toString()
  })

  try {
    await waitForServer(server, () => logs)
  } catch (error) {
    await stopServer(server)
    throw error
  }

  return async () => {
    await stopServer(server)
  }
}
