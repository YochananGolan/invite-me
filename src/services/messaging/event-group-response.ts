/**
 * Responses for the GreenAPI group endpoints. The create route returns a rich
 * per-recipient envelope; only the stable summary fields are typed and the
 * per-recipient lists are left loose. The status route returns a `hasGroup`
 * discriminator with the stored group metadata.
 */
export interface CreateEventGroupResponse {
  readonly created: boolean
  readonly reused: boolean
  readonly groupId: string | null
  readonly groupName: string | null
  readonly groupInviteLink: string | null
  readonly added: number
  readonly failed: ReadonlyArray<unknown>
  readonly skipped: number
  readonly results?: ReadonlyArray<unknown>
  readonly total?: number
  readonly message?: string
}

export interface EventGroupStatusResponse {
  readonly hasGroup: boolean
  readonly recovered: boolean
  readonly groupId?: string | null
  readonly groupName?: string | null
  readonly groupInviteLink?: string | null
  /** present when `hasGroup` is false — the name the lookup expected. */
  readonly expectedName?: string
  readonly reason?: string
}
