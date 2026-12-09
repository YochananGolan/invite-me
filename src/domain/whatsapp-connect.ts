const MAX_CONNECT_MESSAGE_LENGTH = 1_000

/** Keep the machine-readable code on its own line inside the friendly message. */
export function readWhatsAppConnectCode(text: string): string | null {
  if (text.length > MAX_CONNECT_MESSAGE_LENGTH) return null
  const matches = [
    ...text
      .replace(/\r\n/g, '\n')
      .trim()
      .matchAll(/^CONNECT ([a-f0-9]{48})$/gim),
  ]
  return matches.length === 1 ? (matches[0]?.[1]?.toLowerCase() ?? null) : null
}
