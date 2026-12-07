import { getOptionalUser } from '../../utils/auth'
import type { AuthUserDto } from '../../../shared/types'

export default defineEventHandler(async (event): Promise<{ user: AuthUserDto | null }> => {
  const user = await getOptionalUser(event)
  return { user }
})
