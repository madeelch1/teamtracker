// What Vercel Web Analytics may count. A share link's address is its secret,
// so it is counted as /share/link, and nothing after ? or # is sent.
export function hidePrivateParts(address: string): string {
  const url = new URL(address)
  const path = url.pathname.startsWith('/share/') ? '/share/link' : url.pathname
  return url.origin + path
}
