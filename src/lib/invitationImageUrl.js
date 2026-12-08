/** Resolve the saved, rendered invitation shared by RSVP and WhatsApp. */
export function getSavedInvitationImageUrl(supabase, invitationPath) {
  if (!invitationPath) return ''
  if (/^https?:\/\//i.test(invitationPath)) return invitationPath
  const { data } = supabase.storage.from('invites').getPublicUrl(invitationPath)
  return data?.publicUrl || ''
}
