import { GOOGLE_CLIENT_ID } from '../lib/server.ts'
import { Home } from './Home.tsx'

export default function Page() {
  return <Home clientId={GOOGLE_CLIENT_ID} page="map" />
}
