/** Local and home-network addresses: development and iPad testing, never a real player. */
export function isLocalHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '[::1]' || hostname.endsWith('.local')
    || /^(127|10)\.\d+\.\d+\.\d+$/.test(hostname)
    || /^192\.168\.\d+\.\d+$/.test(hostname)
    || /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(hostname)
}
