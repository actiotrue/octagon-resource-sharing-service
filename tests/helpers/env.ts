import { existsSync, readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'dotenv'

export const projectRoot = fileURLToPath(new URL('../..', import.meta.url))

function readEnvFile(name: string): Record<string, string> {
  const path = resolve(projectRoot, name)
  if (!existsSync(path)) {
    return {}
  }

  return parse(readFileSync(path, 'utf8'))
}

const envFiles = {
  ...readEnvFile('.env'),
  ...readEnvFile('.env.test'),
}

function parseUrl(value: string, label: string): URL {
  try {
    return new URL(value)
  } catch {
    throw new Error(`${label} должен быть корректным URL PostgreSQL`)
  }
}

function deriveTestUrl(devUrl: string): string {
  const url = parseUrl(devUrl, 'DATABASE_URL')
  const baseName = decodeURIComponent(url.pathname.slice(1)) || 'sbr'
  const name = baseName.endsWith('_test') ? baseName : `${baseName}_test`

  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(
      `Имя тестовой БД должно состоять из латинских букв, цифр и подчёркиваний и заканчиваться на _test: ${name}`,
    )
  }

  url.pathname = `/${name}`
  return url.toString()
}

function resolveTestDatabaseUrl(): string {
  const explicit =
    process.env.TEST_DATABASE_URL?.trim() || envFiles.TEST_DATABASE_URL?.trim()

  if (explicit) {
    const url = parseUrl(explicit, 'TEST_DATABASE_URL')
    const name = decodeURIComponent(url.pathname.slice(1))

    if (!/^[a-zA-Z0-9_]+$/.test(name) || !name.endsWith('_test')) {
      throw new Error(
        `Тестовая БД должна иметь безопасное имя с суффиксом _test (латинские буквы, цифры, подчёркивания), получено: ${name}`,
      )
    }

    return url.toString()
  }

  const devUrl = process.env.DATABASE_URL?.trim() || envFiles.DATABASE_URL?.trim()
  if (!devUrl) {
    throw new Error(
      'Не задан TEST_DATABASE_URL (и нет DATABASE_URL, из которого его можно вывести). Проверьте .env.test',
    )
  }

  return deriveTestUrl(devUrl)
}

function resolveSessionPassword(): string {
  const password =
    envFiles.NUXT_SESSION_PASSWORD?.trim() || process.env.NUXT_SESSION_PASSWORD?.trim()

  if (!password) {
    return randomBytes(48).toString('base64url')
  }

  if (password.length < 32) {
    throw new Error('NUXT_SESSION_PASSWORD в .env.test должен содержать минимум 32 символа')
  }

  return password
}

export const testDatabaseUrl = resolveTestDatabaseUrl()
export const testDatabaseName = decodeURIComponent(new URL(testDatabaseUrl).pathname.slice(1))
export const testPort = Number(process.env.TEST_PORT || envFiles.TEST_PORT || 3100)
export const testHost = '127.0.0.1'
export const testBaseUrl = `http://${testHost}:${testPort}`
export const testSessionPassword = resolveSessionPassword()
