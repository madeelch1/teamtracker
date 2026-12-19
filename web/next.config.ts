import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  redirects: async () => [{ source: '/', destination: '/demo', permanent: false }],
}
export default config
