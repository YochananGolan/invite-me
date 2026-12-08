import { manageImport } from '@/lib/whatsapp-import/handlers'
export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '2kb' } } }
export default manageImport
