import { getBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { InvitationMedia } from '@/domain/invitation-media'
import { MediaError } from '@/domain/invitation-media'

const BUCKET = 'invitation-media'
export const mediaRepository = {
  previewUrl(path: string): string {
    if (/^https?:\/\//i.test(path)) return path
    if (/^[a-z][a-z\d+.-]*:/i.test(path) || path.startsWith('//')) throw new MediaError('storage')
    return getBrowserSupabaseClient().storage.from('invites').getPublicUrl(path).data.publicUrl
  },
  async uploadPreview(userId: string, id: string, blob: Blob): Promise<string> {
    const path = `${userId}/${id}.jpeg`
    const { error } = await getBrowserSupabaseClient()
      .storage.from('invites')
      .upload(path, blob, { contentType: 'image/jpeg', upsert: false })
    if (error && error.statusCode !== '409') throw new MediaError('storage')
    return path
  },
  async upload(userId: string, asset: InvitationMedia, blob: Blob): Promise<string> {
    const client = getBrowserSupabaseClient()
    const extension = asset.mime.split('/')[1]
    const path = `${userId}/${asset.id}.${extension}`
    // Immutable names prevent replacing files used by another saved invitation.
    const { error } = await client.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: asset.mime, upsert: false })
    if (error && error.statusCode !== '409') throw new MediaError('storage')
    return path
  },
  async resolve(path: string): Promise<string> {
    const { data, error } = await getBrowserSupabaseClient()
      .storage.from(BUCKET)
      .createSignedUrl(path, 3600)
    if (error || !data?.signedUrl) throw new MediaError('storage')
    return data.signedUrl
  },
}
