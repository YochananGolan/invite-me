/** Public origin for guest-facing WhatsApp/SMS invitations and reminders. */
export function getInviteBaseUrl() {
  const configured =
    process.env.NEXT_PUBLIC_INVITATION_BASE_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (!configured) throw new Error('INVITATION_BASE_URL_NOT_CONFIGURED')
  const url = new URL(configured)
  const isLoopback =
    url.hostname === 'localhost' ||
    url.hostname.endsWith('.localhost') ||
    url.hostname.startsWith('127.') ||
    url.hostname === '[::1]'
  if (!['https:', 'http:'].includes(url.protocol) || isLoopback || url.username || url.password)
    throw new Error('INVITATION_BASE_URL_MUST_BE_PUBLIC')
  // Never silently send guests to an unrelated hardcoded deployment.
  return url.origin
}
