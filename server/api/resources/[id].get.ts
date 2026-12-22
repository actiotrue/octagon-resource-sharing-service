import { getRouterParam } from 'h3'
import type { ResourceDto } from '../../../shared/types'
import { apiError } from '../../utils/appError'
import { getOptionalUser } from '../../utils/auth'
import { getResourceWithResponsibles, parseResourceId } from '../../utils/resources'

export default defineEventHandler(async (event): Promise<ResourceDto> => {
  const id = parseResourceId(getRouterParam(event, 'id'))
  const viewer = await getOptionalUser(event)
  const resource = await getResourceWithResponsibles(id)

  if (!resource || (!resource.isActive && viewer?.role !== 'admin')) {
    apiError(404, 'RESOURCE_NOT_FOUND', 'Ресурс не найден')
  }

  return resource
})
