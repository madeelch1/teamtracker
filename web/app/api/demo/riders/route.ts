import { BRIEF_CACHE, query, respond } from '../../../../lib/server.ts'

export const GET = (req: Request) => respond((api) => api.demoRiders(query(req, 'zone')), BRIEF_CACHE)
