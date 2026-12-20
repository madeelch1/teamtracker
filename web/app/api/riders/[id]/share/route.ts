import { change, who, type WithId } from '../../../../../lib/server.ts'

/** Makes a live location link that lasts 4 hours. */
export async function POST(req: Request, { params }: WithId) {
  const { id } = await params
  return change(req, (api) => api.shareRider(who(req), id))
}

/** Ends every link for this rider. */
export async function DELETE(req: Request, { params }: WithId) {
  const { id } = await params
  return change(req, (api) => api.stopSharing(who(req), id))
}
