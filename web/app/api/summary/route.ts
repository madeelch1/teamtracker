import { query, respond, who } from '../../../lib/server.ts'

export const GET = (req: Request) =>
  respond((api) => api.summary(who(req), query(req, 'period') ?? 'week', query(req, 'zone') ?? 'UTC'))
