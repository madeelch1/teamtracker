import { respond } from '../../../../lib/server.ts'

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return respond((api) => api.shared(token), 'private, no-store')
}
