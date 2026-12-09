import { drainImportReply } from '@/lib/whatsapp-import/reply-worker'
export const config = { api: { bodyParser: false } }
export default drainImportReply
