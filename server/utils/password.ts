import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
const KEY_LENGTH = 64

/**
 * Формат хранения: scrypt$<salt-hex>$<hash-hex>.
 * Соль уникальна для каждого пароля.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const hash = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer
  return `scrypt$${salt}$${hash.toString('hex')}`
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [scheme, salt, expectedHex] = storedHash.split('$')

  if (scheme !== 'scrypt' || !salt || !expectedHex) {
    return false
  }

  const expected = Buffer.from(expectedHex, 'hex')
  if (expected.length === 0) {
    return false
  }

  const actual = (await scryptAsync(password, salt, expected.length)) as Buffer
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

export function createCalendarToken(): string {
  return randomBytes(24).toString('base64url')
}
