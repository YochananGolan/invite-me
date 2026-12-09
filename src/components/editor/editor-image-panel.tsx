'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import {
  IMAGE_ACCEPT,
  MAX_INVITATION_IMAGES,
  MediaError,
  type InvitationMedia,
} from '@/domain/invitation-media'
import {
  importInvitationImage,
  readMediaLibrary,
  removeLibraryImage,
  resolveMediaSource,
} from '@/services/invitation-document/invitation-media-service'
import { he } from '@/i18n/he'

interface EditorImagePanelProps {
  onAddImage: (asset: InvitationMedia) => Promise<void>
  onRemoveImage: (assetId: string) => void
  onBusyChange: (isBusy: boolean) => void
}
interface ImageItem {
  asset: InvitationMedia
  preview: string
}

export function EditorImagePanel({
  onAddImage,
  onRemoveImage,
  onBusyChange,
}: EditorImagePanelProps): React.JSX.Element {
  const input = useRef<HTMLInputElement>(null)
  const isBusyRef = useRef(false)
  const [items, setItems] = useState<ImageItem[]>([])
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')
  const copy = he.invitationMedia
  const isAtLimit = items.length >= MAX_INVITATION_IMAGES
  const isEmpty = items.length === 0

  useEffect(() => {
    let active = true
    void Promise.all(
      readMediaLibrary()
        .filter((asset) => asset.kind === 'image')
        .map(async (asset) => ({ asset, preview: await resolveMediaSource(`asset:${asset.id}`) })),
    )
      .then((images) => {
        if (active) setItems(images)
      })
      .catch(() => {
        if (active) setError(copy.errors.storage)
      })
    return () => {
      active = false
    }
  }, [copy.errors.storage])

  const upload = async (files: FileList): Promise<void> => {
    if (isBusyRef.current) return
    isBusyRef.current = true
    setIsBusy(true)
    onBusyChange(true)
    setError('')
    try {
      if (
        files.length + readMediaLibrary().filter((asset) => asset.kind === 'image').length >
        MAX_INVITATION_IMAGES
      )
        throw new MediaError('limit')
      for (const file of Array.from(files)) {
        const asset = await importInvitationImage(file, 'image')
        const preview = await resolveMediaSource(`asset:${asset.id}`)
        setItems((current) => [...current, { asset, preview }])
      }
    } catch (error) {
      setError(copy.errors[error instanceof MediaError ? error.code : 'storage'])
    } finally {
      isBusyRef.current = false
      setIsBusy(false)
      onBusyChange(false)
      if (input.current) input.current.value = ''
    }
  }
  const add = async (asset: InvitationMedia): Promise<void> => {
    if (isBusyRef.current) return
    isBusyRef.current = true
    setIsBusy(true)
    onBusyChange(true)
    setError('')
    try {
      await onAddImage(asset)
    } catch (error) {
      setError(copy.errors[error instanceof MediaError ? error.code : 'decode'])
    } finally {
      isBusyRef.current = false
      setIsBusy(false)
      onBusyChange(false)
    }
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col px-5 pt-5">
      <input
        ref={input}
        type="file"
        accept={IMAGE_ACCEPT}
        multiple
        className="sr-only"
        aria-label={copy.upload}
        disabled={isBusy || isAtLimit}
        onChange={(event) => {
          if (event.target.files) void upload(event.target.files)
        }}
      />
      {error && (
        <p role="alert" className="mb-3 text-sm text-danger">
          {error}
        </p>
      )}
      {isBusy && (
        <p role="status" className="mb-3 text-sm text-primary">
          {copy.loading}
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
        <div className="grid grid-cols-2 gap-5">
          {items.map(({ asset, preview }, index) => (
            <div key={asset.id} className="group relative aspect-square min-w-0">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void add(asset)}
                aria-label={`${copy.add} ${index + 1}`}
                className="absolute inset-0 block size-full cursor-pointer overflow-hidden border border-neutral-200 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Image
                  src={preview}
                  alt=""
                  fill
                  unoptimized
                  sizes="133px"
                  className="object-cover"
                />
              </button>
              <button
                type="button"
                disabled={isBusy}
                aria-label={`${copy.remove} ${index + 1}`}
                onClick={() => {
                  try {
                    removeLibraryImage(asset.id)
                    onRemoveImage(asset.id)
                    setItems((current) => current.filter((item) => item.asset.id !== asset.id))
                  } catch {
                    setError(copy.errors.storage)
                  }
                }}
                className="absolute left-1 top-1 flex size-6 cursor-pointer items-center justify-center rounded-full bg-white text-primary shadow md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
      <button
        type="button"
        dir="ltr"
        // Figma 907:471426 positions the mobile empty action 17px left of center.
        className={`absolute z-10 flex w-[170px] shrink-0 -translate-x-1/2 cursor-pointer items-center justify-end gap-[10px] overflow-hidden rounded-[45px] bg-white py-[5px] pr-[5px] pl-[15px] text-[20px] font-normal leading-normal text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:text-primary/40 ${isEmpty ? 'top-1/2 left-[calc(50%-17px)] -translate-y-1/2 md:left-[calc(50%+0.5px)]' : 'bottom-[28px] left-1/2 md:bottom-[22px] md:left-[calc(50%+0.5px)]'}`}
        disabled={isBusy || items.length >= MAX_INVITATION_IMAGES}
        onClick={() => input.current?.click()}
      >
        <span dir="rtl" className="whitespace-nowrap leading-[29px]">
          {copy.upload}
        </span>
        <span
          className={`relative size-[29px] shrink-0 ${isBusy || isAtLimit ? 'opacity-40' : ''}`}
        >
          <img
            src="/editor/image-add.svg"
            alt=""
            className="absolute -left-[0.5px] top-0 max-w-none"
          />
        </span>
      </button>
    </div>
  )
}
