import { getRouterParam } from 'h3'
import type { ResourceDto } from '../../../../shared/types'
import { requireAdmin } from '../../../utils/auth'
import { parseResourceId, setResourceResponsibles } from '../../../utils/resources'
import { assignResourceResponsiblesSchema, parseBody } from '../../../utils/validation'

export default defineEventHandler(async (event): Promise<ResourceDto> => {
  await requireAdmin(event)
  const id = parseResourceId(getRouterParam(event, 'id'))
  const body = await parseBody(event, assignResourceResponsiblesSchema)

  return setResourceResponsibles(id, body.userIds)
})
