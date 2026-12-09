import { sendTranzilaFrameResult } from '../../../lib/payment/tranzila-frame-result'

export default function handler(req, res) {
  return sendTranzilaFrameResult(req, res, true)
}
