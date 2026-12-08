import { createHmac, randomBytes } from 'node:crypto'

interface ReportsConfig {
  apiKey: string
  secret: string
  orderSlot: string
}

export interface TranzilaResult {
  responseCode: string
  approved: boolean
  confirmationCode: string | null
}

export function getTranzilaReportsConfig(): ReportsConfig | null {
  const apiKey = process.env.TRANZILA_REPORT_API_KEY?.trim()
  const secret = process.env.TRANZILA_REPORT_API_SECRET?.trim()
  const slot = process.env.TRANZILA_REPORT_ORDER_SLOT?.trim()
  if (!apiKey || !secret || !slot || !/^([1-9]|1[0-9]|2[1-5])$/.test(slot)) return null
  return { apiKey, secret, orderSlot: `user_defined_${slot}` }
}

export function parseTranzilaTransactionIndex(value: unknown): number | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  if (!/^[1-9][0-9]*$/.test(String(value))) return null
  const index = Number(value)
  return Number.isSafeInteger(index) ? index : null
}

export async function verifyTranzilaTransaction({
  terminal,
  index,
  orderId,
  amount,
}: {
  terminal: string
  index: number
  orderId: string
  amount: number
}): Promise<TranzilaResult | null> {
  const config = getTranzilaReportsConfig()
  if (!config) return null

  const timestamp = String(Math.floor(Date.now() / 1000))
  const nonce = randomBytes(40).toString('hex')
  const token = createHmac('sha256', config.secret + timestamp + nonce)
    .update(config.apiKey)
    .digest('hex')

  const response = await fetch('https://report.tranzila.com/v1/transaction', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-tranzila-api-app-key': config.apiKey,
      'X-tranzila-api-request-time': timestamp,
      'X-tranzila-api-nonce': nonce,
      'X-tranzila-api-access-token': token,
    },
    body: JSON.stringify({ terminal_name: terminal, transaction_index: index }),
    signal: AbortSignal.timeout(5_000),
    cache: 'no-store',
    redirect: 'error',
  })
  if (!response.ok) return null

  const report: { transactions?: unknown } = await response.json()
  if (!report || !Array.isArray(report.transactions) || report.transactions.length !== 1)
    return null

  const transaction: Record<string, unknown> | undefined = report.transactions[0]
  if (!transaction || typeof transaction !== 'object') return null
  const responseCode = transaction.processor_response_code
  if (
    parseTranzilaTransactionIndex(transaction.index) !== index ||
    transaction[config.orderSlot] !== orderId ||
    !['A', 'AK'].includes(String(transaction.tranmode)) ||
    String(transaction.currency) !== '1' ||
    (typeof transaction.amount !== 'number' && typeof transaction.amount !== 'string') ||
    Number(transaction.amount) !== amount ||
    typeof responseCode !== 'string' ||
    !/^[0-9]{3}$/.test(responseCode)
  ) {
    return null
  }

  const approval = transaction.authorization_number
  return {
    responseCode,
    approved: responseCode === '000',
    confirmationCode:
      typeof approval === 'number' || typeof approval === 'string' ? String(approval) : null,
  }
}
