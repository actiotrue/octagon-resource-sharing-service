import { setResponseStatus } from 'h3'
import type { ResourceDto } from '../../../shared/types'
import { requireAdmin } from '../../utils/auth'
import { createResource } from '../../utils/resources'
import { createResourceSchema, parseBody } from '../../utils/validation'

export default defineEventHandler(async (event): Promise<ResourceDto> => {
  await requireAdmin(event)
  const body = await parseBody(event, createResourceSchema)
  const created = await createResource(body)

  setResponseStatus(event, 201)

  return created
})
