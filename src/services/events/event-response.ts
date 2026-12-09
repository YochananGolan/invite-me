import type { EventRow } from './event-row'

export type { EventRow } from './event-row'
export { EVENT_ROW_COLUMNS, EVENT_ROW_SELECT } from './event-row'
export type { EventUpdate } from './event-row'

/**
 * Read shape of an `events` row the frontend consumes. The raw DB columns are
 * the single source of truth in `EventRow` (1:1 with docs/data-model.md §12 and
 * the baseline migration); `EventRecord` extends that row with the DOCUMENTED
 * FUTURE/compat editor fields so there is no conflicting duplicate schema.
 */
export interface EventRecord extends EventRow {
  /**
   * Compatibility fields for invitation persistence. Nullable, additive, never
   * removing or renaming existing fields. NOT implemented or persisted here —
   * typed so later milestones have the agreed shape. They are NOT part of the
   * raw `EventRow` and are not selected by the M1-05 events repository.
   */
  readonly invitation_document?: InvitationDocumentV1 | null
  readonly invitation_preview_path?: string | null
}

/**
 * Minimal v1 invitation document (future contract). The exact editor types are
 * produced with the Fabric spike (M2); this is the agreed logical shape, kept
 * permissive so it does not pre-commit the editor model.
 */
export interface InvitationDocumentV1 {
  readonly schemaVersion: number
  readonly page: {
    readonly width: number
    readonly height: number
    readonly background?: Record<string, unknown>
  }
  readonly templateId?: string | null
  readonly objects: ReadonlyArray<Record<string, unknown>>
  readonly layerOrder: ReadonlyArray<string>
  readonly assets: ReadonlyArray<Record<string, unknown>>
  readonly editor?: Record<string, unknown>
}
