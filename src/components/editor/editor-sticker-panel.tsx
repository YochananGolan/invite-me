'use client'

import Image from 'next/image'
import { useState } from 'react'

import { invitationStickers } from '@/domain/invitation-stickers'
import { he } from '@/i18n/he'

interface EditorStickerPanelProps {
  onAddSticker: (stickerId: string) => Promise<void>
  isAddingSticker: boolean
}

export function EditorStickerPanel({
  onAddSticker,
  isAddingSticker,
}: EditorStickerPanelProps): React.JSX.Element {
  const copy = he.invitationEditor.panels.stickers
  const [query, setQuery] = useState('')
  const visibleStickers = invitationStickers.filter((sticker) =>
    sticker.label.includes(query.trim()),
  )

  return (
    <>
      <label className="flex h-[47px] shrink-0 items-center gap-2 border-y border-neutral-200 px-5 text-primary">
        <svg viewBox="0 0 20 20" fill="none" className="size-[19px] shrink-0" aria-hidden="true">
          <circle cx="8.5" cy="8.5" r="5.5" stroke="currentColor" />
          <path d="m13 13 4.5 4.5" stroke="currentColor" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          aria-label={copy.searchLabel}
          placeholder={copy.searchPlaceholder}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-right text-sm text-neutral-900 outline-none placeholder:text-neutral-900"
        />
      </label>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {visibleStickers.length ? (
          <div className="grid grid-cols-5 justify-items-center gap-y-2.5">
            {visibleStickers.map((sticker) => (
              <button
                key={sticker.id}
                type="button"
                aria-label={`${copy.add} ${sticker.label}`}
                disabled={isAddingSticker}
                onClick={() => void onAddSticker(sticker.id)}
                className="relative size-[50px] cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-50"
              >
                <Image src={sticker.src} alt="" fill sizes="50px" className="object-contain" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-neutral-600">{copy.noResults}</p>
        )}
      </div>
    </>
  )
}
