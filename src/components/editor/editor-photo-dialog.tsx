'use client'

import { useEffect, useRef, useState } from 'react'
import { Dialog } from '@/components/base/dialog'
import { Button } from '@/components/base/button'
import { IMAGE_ACCEPT, MediaError, type InvitationMedia } from '@/domain/invitation-media'
import {
  DEFAULT_PHOTO_CROP,
  MIN_PHOTO_ZOOM,
  MAX_PHOTO_ZOOM,
  type PhotoCrop,
} from '@/domain/invitation-photo'
import { he } from '@/i18n/he'
import {
  importInvitationImage,
  resolveMediaSource,
} from '@/services/invitation-document/invitation-media-service'
import { renderTemplatePhoto } from '@/services/invitation-document/photo-renderer'
import type { TemplatePhotoSelection } from './template-photo-objects'

interface EditorPhotoDialogProps {
  selection: TemplatePhotoSelection
  onClose: () => void
  onApply: (asset: InvitationMedia, crop: PhotoCrop) => Promise<boolean>
}

export function EditorPhotoDialog({
  selection,
  onClose,
  onApply,
}: EditorPhotoDialogProps): React.JSX.Element {
  const copy = he.invitationPhoto
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<HTMLCanvasElement | null>(null)
  const [asset, setAsset] = useState(selection.asset)
  const [crop, setCrop] = useState({ ...selection.crop })
  const [isBusy, setIsBusy] = useState(false)
  const [isPreviewReady, setIsPreviewReady] = useState(false)
  const [error, setError] = useState('')
  const isBusyRef = useRef(false)
  const isMounted = useRef(true)
  // Decorations extend beyond the clipped photo, so keep their surrounding area visible.
  const padding = selection.artwork
    ? Math.min(selection.frame.width, selection.frame.height) * 0.2
    : 0
  const previewWidth = selection.frame.width + padding * 2
  const previewHeight = selection.frame.height + padding * 2
  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])
  useEffect(() => {
    let active = true
    setIsPreviewReady(false)
    const render = async (): Promise<void> => {
      const canvas = preview
      if (!canvas) return
      const context = canvas.getContext('2d')
      if (!context) throw new MediaError('decode')
      const loadImage = async (source: string): Promise<HTMLImageElement> => {
        const image = new Image()
        image.crossOrigin = 'anonymous'
        image.src = source
        await image.decode()
        return image
      }
      const artwork = selection.artwork
      const [background, foreground] = await Promise.all([
        artwork ? loadImage(artwork.background) : Promise.resolve(null),
        artwork?.foreground ? loadImage(artwork.foreground) : Promise.resolve(null),
      ])
      let photo: CanvasImageSource
      if (asset) {
        const source = await resolveMediaSource(`asset:${asset.id}`, [asset])
        photo = await renderTemplatePhoto(source, selection.frame, crop)
      } else {
        photo = await loadImage(selection.frame.source)
      }
      if (!active) return
      context.clearRect(0, 0, canvas.width, canvas.height)
      const scaleX = canvas.width / previewWidth
      const scaleY = canvas.height / previewHeight
      const drawArtwork = (image: HTMLImageElement): void => {
        if (!artwork) return
        context.drawImage(
          image,
          (padding - selection.frame.x) * scaleX,
          (padding - selection.frame.y) * scaleY,
          artwork.width * scaleX,
          artwork.height * scaleY,
        )
      }
      if (background) drawArtwork(background)
      context.drawImage(
        photo,
        padding * scaleX,
        padding * scaleY,
        selection.frame.width * scaleX,
        selection.frame.height * scaleY,
      )
      if (foreground) drawArtwork(foreground)
      if (active) setIsPreviewReady(true)
    }
    void render().catch((cause: unknown) => {
      if (active)
        setError(he.invitationMedia.errors[cause instanceof MediaError ? cause.code : 'decode'])
    })
    return () => {
      active = false
    }
  }, [preview, asset, crop, selection, padding, previewWidth, previewHeight])

  const upload = async (file: File): Promise<void> => {
    if (isBusyRef.current) return
    isBusyRef.current = true
    setIsBusy(true)
    setError('')
    try {
      const next = await importInvitationImage(file, 'image', false)
      if (!isMounted.current) return
      setAsset(next)
      setCrop({ ...DEFAULT_PHOTO_CROP })
    } catch (cause) {
      if (isMounted.current)
        setError(he.invitationMedia.errors[cause instanceof MediaError ? cause.code : 'decode'])
    } finally {
      isBusyRef.current = false
      if (isMounted.current) setIsBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  const apply = async (): Promise<void> => {
    if (!asset || isBusyRef.current || !isPreviewReady) return
    isBusyRef.current = true
    setIsBusy(true)
    setError('')
    try {
      if (!(await onApply(asset, crop))) throw new MediaError('decode')
      if (isMounted.current) onClose()
    } catch (cause) {
      if (isMounted.current)
        setError(he.invitationMedia.errors[cause instanceof MediaError ? cause.code : 'decode'])
    } finally {
      isBusyRef.current = false
      if (isMounted.current) setIsBusy(false)
    }
  }
  return (
    <Dialog
      open
      title={copy.title}
      description={copy.description}
      closeLabel={copy.close}
      onOpenChange={(open) => {
        if (!open && !isBusyRef.current) onClose()
      }}
      footer={
        <>
          <Button disabled={isBusy || !asset || !isPreviewReady} onClick={() => void apply()}>
            {copy.save}
          </Button>
          <Button variant="outline" disabled={isBusy} onClick={onClose}>
            {copy.cancel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4" dir="rtl">
        <canvas
          ref={setPreview}
          width={640}
          height={Math.round((640 * previewHeight) / previewWidth)}
          aria-label={copy.preview}
          role="img"
          className="mx-auto max-h-[min(50dvh,calc(90dvh-320px))] w-auto max-w-full bg-neutral-100"
        />
        <input
          ref={input}
          type="file"
          accept={IMAGE_ACCEPT}
          aria-label={asset ? copy.replace : copy.upload}
          className="sr-only"
          disabled={isBusy}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void upload(file)
          }}
        />
        <Button variant="outline" disabled={isBusy} onClick={() => input.current?.click()}>
          {asset ? copy.replace : copy.upload}
        </Button>
        {(['zoom', 'x', 'y'] as const).map((key) => (
          <label key={key} className="flex items-center gap-3 text-sm text-primary">
            <span className="w-24 shrink-0">
              {key === 'zoom' ? copy.zoom : key === 'x' ? copy.horizontal : copy.vertical}
            </span>
            <input
              type="range"
              className="min-w-0 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed"
              dir="ltr"
              min={key === 'zoom' ? MIN_PHOTO_ZOOM : -1}
              max={key === 'zoom' ? MAX_PHOTO_ZOOM : 1}
              step={0.01}
              value={crop[key]}
              disabled={!asset || isBusy}
              onChange={(event) => {
                setError('')
                setCrop((current) => ({ ...current, [key]: Number(event.target.value) }))
              }}
            />
          </label>
        ))}
        {isBusy ? <p role="status">{he.invitationMedia.loading}</p> : null}
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
