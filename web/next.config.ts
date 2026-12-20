import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  redirects: async () => [{ source: '/admin', destination: '/riders', permanent: false }],
  // Shared links hold a secret, so other sites must not be told the address.
  headers: async () => [{ source: '/share/:token', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'X-Robots-Tag', value: 'noindex' }] }],
}
export default config
