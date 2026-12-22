import { getRouterParam } from 'h3'
import type { ResourceDto } from '../../../shared/types'
import { requireAdmin } from '../../utils/auth'
import { archiveResource, parseResourceId } from '../../utils/resources'

export default defineEventHandler(async (event): Promise<ResourceDto> => {
  await requireAdmin(event)
  const id = parseResourceId(getRouterParam(event, 'id'))

  return archiveResource(id)
})
