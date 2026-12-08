'use client'

import { useCallback, useState } from 'react'

import { createEventDraft, type EventDraft } from '@/domain/event-draft'
import type { EventType } from '@/domain/event-types'
import { saveEventDraft } from '@/services/event-draft/event-draft-session'

interface EventDraftActions {
  draft: EventDraft | null
  startDraft: (eventType: EventType, templateId: string) => EventDraft
  updateDraft: (draft: EventDraft) => void
  saveDraft: (draft: EventDraft) => void
}

/** Local modal state with explicit session persistence, never autosave. */
export function useEventDraft(): EventDraftActions {
  const [draft, setDraft] = useState<EventDraft | null>(null)
  const startDraft = useCallback((eventType: EventType, templateId: string): EventDraft => {
    const next = createEventDraft(eventType, templateId)
    setDraft(next)
    return next
  }, [])
  const updateDraft = useCallback((next: EventDraft): void => setDraft(next), [])
  const saveDraft = useCallback((next: EventDraft): void => {
    setDraft(next)
    saveEventDraft(next)
  }, [])
  return { draft, startDraft, updateDraft, saveDraft }
}
