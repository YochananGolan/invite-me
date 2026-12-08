import { receiveImport } from '@/lib/whatsapp-import/handlers'
export const config = { api: { bodyParser: { sizeLimit: '256kb' } } }
export default receiveImport
