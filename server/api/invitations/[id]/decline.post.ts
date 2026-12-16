import { getRouterParam } from 'h3'
import { respondToInvitation } from '../../../utils/invitations'

export default defineEventHandler(async (event) => {
  return respondToInvitation(event, getRouterParam(event, 'id'), 'decline')
})
