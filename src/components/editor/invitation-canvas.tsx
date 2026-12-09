'use client'

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { Canvas, Color, FabricImage, Rect, Shadow, Textbox } from 'fabric'
import { makeCircularTextPath } from './circular-text-path'
import type { EventDraft } from '@/domain/event-draft'
import { getInvitationTemplate } from '@/domain/invitation-templates'
import { migrateTemplateDateTexts } from '@/domain/template-text-bindings'
import { invitationStickers } from '@/domain/invitation-stickers'
import { he } from '@/i18n/he'
import { MAX_INVITATION_IMAGES, MediaError, type InvitationMedia } from '@/domain/invitation-media'
import {
  hydrateMediaObjects,
  readMediaLibrary,
  resolveMediaSource,
  restoreMediaLibrary,
  saveLocalInvitationPreview,
} from '@/services/invitation-document/invitation-media-service'
import {
  readInvitationDocument,
  saveInvitationDocument,
  type InvitationDocument,
} from '@/services/invitation-document/invitation-document-session'
import { invitationTexts } from './invitation-texts'
import { EditorTextbox } from './editor-textbox'
import {
  createTemplateTexts,
  loadTemplateFonts,
  migrateTemplateInkTexts,
} from './template-text-layout'
import './invitation-fonts.css'
import { createSelectionStyler } from './editor-selection-controls'
import { EditorLayerMenu, type LayerAction } from './editor-layer-menu'
import type { BackgroundTint } from './editor-background-panel'
import { applyTemplateBackgroundTint } from './template-background-tint'
import { BACKGROUND_TINT_ID, normalizeBackgroundOrder } from './template-background-order'
import {
  createTemplateArtwork,
  createTemplateDecorations,
  orderTemplateArtwork,
  lockTemplateArtwork,
  PHOTO_PROPERTIES,
  photoSelection,
  normalizeTemplateArtwork,
  reconcileTemplateDecoration,
  type TemplatePhotoSelection,
} from './template-photo-objects'
import { renderTemplatePhoto } from '@/services/invitation-document/photo-renderer'
import { getTemplatePhoto } from '@/domain/invitation-templates'
import type { PhotoCrop } from '@/domain/invitation-photo'
import { bindTemplatePhotoInteractions, type PhotoHoverBounds } from './template-photo-interactions'

const PAGE_WIDTH = 1064
const PAGE_HEIGHT = 1479
const MIN_ZOOM = 0.5
const MAX_ZOOM = 3
interface CanvasHistory {
  objects: InvitationDocument['objects']
  backgroundImage?: { src?: string; [key: string]: unknown }
  editorTemplateId?: string
  [key: string]: unknown
}

function fitTemplateBackground(image: FabricImage, templateId: string): void {
  image.set({
    selectable: false,
    evented: false,
    lockMovementX: true,
    lockMovementY: true,
    hasControls: false,
    hasBorders: false,
  })
  const { width: PAGE_WIDTH, height: PAGE_HEIGHT } = getInvitationTemplate(templateId)
  if (templateId.startsWith('custom:')) {
    const scale = Math.min(PAGE_WIDTH / image.width, PAGE_HEIGHT / image.height)
    image.set({
      scaleX: scale,
      scaleY: scale,
      left: (PAGE_WIDTH - image.width * scale) / 2,
      top: (PAGE_HEIGHT - image.height * scale) / 2,
    })
    return
  }
  const { cropInset: inset, backgroundCropBottom = 0 } = getInvitationTemplate(templateId)
  const width = (image.width || PAGE_WIDTH) - inset * 2
  // Some exported backgrounds include transparent rows outside the visible artwork.
  const height = (image.height || PAGE_HEIGHT) - inset * 2 - backgroundCropBottom
  image.set({
    cropX: inset,
    cropY: inset,
    width,
    height,
    scaleX: PAGE_WIDTH / width,
    scaleY: PAGE_HEIGHT / height,
  })
}

function makeBackgroundTint(tint: BackgroundTint, width = PAGE_WIDTH, height = PAGE_HEIGHT): Rect {
  const rect = new Rect({
    left: 0,
    top: 0,
    width,
    height,
    fill: tint.color,
    opacity: tint.opacity,
    selectable: false,
    evented: false,
    hasControls: false,
    hasBorders: false,
  })
  rect.set('id', BACKGROUND_TINT_ID)
  return rect
}

function getBackgroundTint(canvas: Canvas): BackgroundTint {
  const rect = canvas.getObjects().find((object) => object.get('id') === BACKGROUND_TINT_ID)
  return {
    color: typeof rect?.fill === 'string' ? rect.fill : '#FFFFFF',
    opacity: rect?.opacity ?? 0,
  }
}

export type TextAlignment = 'right' | 'center' | 'left' | 'justify'

function textDirection(text: string): 'rtl' | 'ltr' {
  const firstLetter = text.match(/[A-Za-z\u0590-\u05FF]/u)?.[0]
  return firstLetter && /[\u0590-\u05FF]/u.test(firstLetter) ? 'rtl' : 'ltr'
}

function legacyVisualAlignment(alignment: TextAlignment, direction: string): TextAlignment {
  if (direction !== 'rtl') return alignment
  if (alignment === 'left') return 'right'
  if (alignment === 'right') return 'left'
  return alignment
}

export interface TextSelection {
  id: string
  text: string
  fontSize: number
  fontFamily: string
  isBold: boolean
  isItalic: boolean
  fill: string
  fillOpacity: number
  textAlign: TextAlignment
  lineSpacing: number
  charSpacing: number
  curve: number
  stroke: string
  strokeOpacity?: number
  strokeWidth: number
  shadowBlur: number
  shadowOffsetX: number
  shadowOffsetY: number
}

export interface InvitationCanvasHandle {
  replacePhoto: (slotId: string, asset: InvitationMedia, crop: PhotoCrop) => Promise<boolean>
  addImage: (asset: InvitationMedia) => Promise<boolean>
  removeImages: (assetId: string) => void
  addText: (text: string) => void
  addSticker: (stickerId: string) => Promise<boolean>
  setBackgroundTint: (tint: BackgroundTint) => void
  updateText: (patch: Partial<TextSelection>) => void
  undo: () => void
  redo: () => void
  save: () => Promise<boolean>
  setViewZoom: (zoom: number) => void
  applyTemplate: (templateId: string) => Promise<boolean>
}

interface InvitationCanvasProps {
  draft: EventDraft | null
  templateId: string
  onSelectionChange: (selection: TextSelection | null) => void
  onReady: () => void
  onError: () => void
  onDirty: () => void
  onEditText: () => void
  onViewZoomChange: (zoom: number) => void
  onBackgroundTintChange: (tint: BackgroundTint) => void
  onTemplateRestore?: (templateId: string) => void
  onObjectSelected?: () => void
  onEditPhoto?: (selection: TemplatePhotoSelection) => void
}

function makeText(
  text: string,
  top: number,
  fontSize: number,
  fill = '#6b625b',
  sourceField?: string,
): Textbox {
  const object = new EditorTextbox(text, {
    left: 160,
    top,
    width: PAGE_WIDTH - 320,
    fontFamily: 'Heebo',
    fontSize,
    fill,
    textAlign: 'right',
    direction: textDirection(text),
    lineHeight: 1.2,
    originX: 'left',
    originY: 'top',
  })
  object.set('id', crypto.randomUUID())
  if (sourceField) object.set('sourceField', sourceField)
  return object
}

function initialTexts(draft: EventDraft | null): Textbox[] {
  return invitationTexts(draft).map(({ key, text, top, fontSize, fill }) =>
    makeText(text, top, fontSize, fill, key),
  )
}

function getSelection(canvas: Canvas): TextSelection | null {
  const object = canvas.getActiveObject()
  if (!(object instanceof Textbox)) return null
  const fill = new Color(typeof object.fill === 'string' ? object.fill : '#000000')
  const stroke = new Color(typeof object.stroke === 'string' ? object.stroke : '#000000')
  const shadow = object.shadow instanceof Shadow ? object.shadow : null
  return {
    id: String(object.get('id')),
    text: object.text,
    fontSize: object.fontSize,
    fontFamily: object.fontFamily.split(',')[0]?.replace(/["']/g, '').trim() || 'Heebo',
    isBold: object.fontWeight === 'bold' || Number(object.fontWeight) >= 600,
    isItalic: object.fontStyle === 'italic',
    fill: `#${fill.toHex()}`,
    fillOpacity: fill.getAlpha(),
    textAlign: (object.textAlign as TextAlignment) || 'right',
    lineSpacing: Math.round((object.lineHeight - 1) * 100),
    charSpacing: Math.round(object.charSpacing / 10),
    curve: Number(object.get('curve') ?? 50),
    stroke: `#${stroke.toHex()}`,
    strokeOpacity: stroke.getAlpha(),
    strokeWidth: object.stroke ? Math.round(object.strokeWidth) : 0,
    shadowBlur: shadow?.blur ?? 0,
    shadowOffsetX: shadow?.offsetX ?? 0,
    shadowOffsetY: shadow?.offsetY ?? 0,
  }
}

export const InvitationCanvas = forwardRef<InvitationCanvasHandle, InvitationCanvasProps>(
  function InvitationCanvas(
    {
      draft,
      templateId,
      onSelectionChange,
      onReady,
      onError,
      onDirty,
      onEditText,
      onViewZoomChange,
      onBackgroundTintChange,
      onTemplateRestore,
      onObjectSelected,
      onEditPhoto,
    },
    ref,
  ) {
    const initialTemplate = getInvitationTemplate(templateId)
    const [photoHover, setPhotoHover] = useState<PhotoHoverBounds | null>(null)
    const [pageSize, setPageSize] = useState({
      width: initialTemplate.width,
      height: initialTemplate.height,
    })
    const pageSizeRef = useRef(pageSize)
    const resizeRef = useRef<() => void>(() => undefined)
    const changePageSize = (id: string): void => {
      const { width, height } = getInvitationTemplate(id)
      pageSizeRef.current = { width, height }
      setPageSize({ width, height })
      if (frameRef.current) {
        frameRef.current.style.setProperty('--page-ratio', String(width / height))
      }
      resizeRef.current()
    }
    const [layerMenu, setLayerMenu] = useState<{ x: number; y: number } | null>(null)
    const closeLayerMenu = useCallback(() => setLayerMenu(null), [])
    const elementRef = useRef<HTMLCanvasElement>(null)
    const frameRef = useRef<HTMLDivElement>(null)
    const canvasRef = useRef<Canvas | null>(null)
    const historyRef = useRef<string[]>([])
    const historyIndexRef = useRef(-1)
    const isRestoringRef = useRef(false)
    const viewZoomRef = useRef(1)
    const templateIdRef = useRef(templateId)
    const templateRequestRef = useRef(0)
    const assetsRef = useRef<InvitationMedia[]>([])
    const callbackRef = useRef({
      onSelectionChange,
      onReady,
      onError,
      onDirty,
      onEditText,
      onViewZoomChange,
      onBackgroundTintChange,
      onTemplateRestore,
      onObjectSelected,
      onEditPhoto,
    })
    callbackRef.current = {
      onSelectionChange,
      onReady,
      onError,
      onDirty,
      onEditText,
      onViewZoomChange,
      onBackgroundTintChange,
      onTemplateRestore,
      onObjectSelected,
      onEditPhoto,
    }

    const applyViewZoom = (canvas: Canvas, anchor?: { x: number; y: number }): void => {
      const frame = frameRef.current
      if (!frame) return
      const previous = canvas.upperCanvasEl.getBoundingClientRect()
      const relativeX = previous.width && anchor ? (anchor.x - previous.left) / previous.width : 0
      const relativeY = previous.height && anchor ? (anchor.y - previous.top) / previous.height : 0
      frame.style.setProperty('--view-zoom', String(viewZoomRef.current))
      const width = frame.clientWidth
      if (!width) return
      const scale = width / pageSizeRef.current.width
      // Never leave a fractional white row below the scaled page artwork.
      const height = Math.max(1, Math.floor(pageSizeRef.current.height * scale))
      if (canvas.getWidth() !== width || canvas.getHeight() !== height)
        canvas.setDimensions({ width, height })
      // The page and its canvas grow together; no crop or pan lives inside the page.
      canvas.setViewportTransform([scale, 0, 0, scale, 0, 0])
      const workspace = frame.parentElement
      if (anchor && workspace) {
        const next = canvas.upperCanvasEl.getBoundingClientRect()
        workspace.scrollLeft += next.left + relativeX * next.width - anchor.x
        workspace.scrollTop += next.top + relativeY * next.height - anchor.y
      }
      canvas.requestRenderAll()
    }

    const snapshot = (): void => {
      const canvas = canvasRef.current
      if (!canvas || isRestoringRef.current) return
      normalizeBackgroundOrder(canvas)
      applyTemplateBackgroundTint(canvas, getBackgroundTint(canvas))
      const snapshot = canvas.toObject([
        'id',
        'curve',
        'sourceField',
        'stickerId',
        'assetId',
        ...PHOTO_PROPERTIES,
      ])
      snapshot.objects = normalizeTemplateArtwork(snapshot.objects, templateIdRef.current).map(
        (object) => (object.assetId ? { ...object, src: `asset:${object.assetId}` } : object),
      )
      if (snapshot.backgroundImage && templateIdRef.current.startsWith('custom:'))
        snapshot.backgroundImage.src = getInvitationTemplate(templateIdRef.current).background
      const json = JSON.stringify({ ...snapshot, editorTemplateId: templateIdRef.current })
      if (historyRef.current[historyIndexRef.current] === json) return
      historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1)
      historyRef.current.push(json)
      historyIndexRef.current = historyRef.current.length - 1
      callbackRef.current.onDirty()
    }

    const restoreHistory = async (index: number): Promise<void> => {
      const canvas = canvasRef.current
      const json = historyRef.current[index]
      if (!canvas || !json || isRestoringRef.current) return
      isRestoringRef.current = true
      frameRef.current?.setAttribute('aria-busy', 'true')
      try {
        canvas.discardActiveObject()
        const state = JSON.parse(json) as CanvasHistory
        state.objects = await hydrateMediaObjects({
          objects: state.objects,
          assets: assetsRef.current,
        })
        if (state.backgroundImage?.src)
          state.backgroundImage.src = await resolveMediaSource(
            state.backgroundImage.src,
            assetsRef.current,
          )
        await loadTemplateFonts(
          getInvitationTemplate(state.editorTemplateId ?? templateIdRef.current),
        )
        await canvas.loadFromJSON(state)
        canvas.getObjects().forEach(lockTemplateArtwork)
        if (typeof state.editorTemplateId === 'string') {
          templateIdRef.current = state.editorTemplateId
          changePageSize(state.editorTemplateId)
          callbackRef.current.onTemplateRestore?.(state.editorTemplateId)
        }
        canvas
          .getObjects()
          .find((object) => object.get('id') === BACKGROUND_TINT_ID)
          ?.set({
            selectable: false,
            evented: false,
            hasControls: false,
            hasBorders: false,
          })
        callbackRef.current.onBackgroundTintChange(getBackgroundTint(canvas))
        normalizeBackgroundOrder(canvas)
        applyTemplateBackgroundTint(canvas, getBackgroundTint(canvas))
        applyViewZoom(canvas)
        canvas.requestRenderAll()
        historyIndexRef.current = index
        callbackRef.current.onSelectionChange(null)
        callbackRef.current.onDirty()
      } finally {
        isRestoringRef.current = false
        frameRef.current?.setAttribute('aria-busy', 'false')
      }
    }

    const addText = (text: string): void => {
      const canvas = canvasRef.current
      if (!canvas || !text.trim()) return
      const object = makeText(text.trim(), pageSizeRef.current.height * 0.43, 44, '#383838')
      object.set({
        left: pageSizeRef.current.width * 0.15,
        width: pageSizeRef.current.width * 0.7,
      })
      canvas.add(object)
      canvas.setActiveObject(object)
      canvas.requestRenderAll()
      snapshot()
      callbackRef.current.onSelectionChange(getSelection(canvas))
    }

    const changeLayer = (action: LayerAction): void => {
      const canvas = canvasRef.current
      const object = canvas?.getActiveObject()
      if (!canvas || !object || !object.selectable || isRestoringRef.current) return
      const minimum = normalizeBackgroundOrder(canvas)
      const objects = canvas.getObjects()
      const index = objects.indexOf(object)
      const maximum = objects.length - 1
      const next =
        action === 'front'
          ? maximum
          : action === 'back'
            ? minimum
            : action === 'forward'
              ? Math.min(maximum, index + 1)
              : Math.max(minimum, index - 1)
      canvas.moveObjectTo(object, next)
      canvas.requestRenderAll()
      setLayerMenu(null)
      canvas.upperCanvasEl.focus({ preventScroll: true })
      snapshot()
    }

    useImperativeHandle(ref, () => ({
      async replacePhoto(slotId, asset, crop) {
        const canvas = canvasRef.current
        const frame = getTemplatePhoto(slotId)
        const object = canvas?.getObjects().find((item) => item.get('photoSlotId') === slotId)
        if (!canvas || !frame || !(object instanceof FabricImage)) return false
        if (
          canvas.getObjects().filter((item) => item !== object && item.get('assetId')).length >=
          MAX_INVITATION_IMAGES
        )
          throw new MediaError('limit')
        const source = await resolveMediaSource(`asset:${asset.id}`, [asset])
        const rendered = await renderTemplatePhoto(source, frame, crop)
        if (canvasRef.current !== canvas || !canvas.getObjects().includes(object)) return false
        object.setElement(rendered)
        object.set({ width: frame.width, height: frame.height, scaleX: 1, scaleY: 1, dirty: true })
        object.set('assetId', asset.id)
        object.set('photoCrop', { ...crop })
        if (!assetsRef.current.some((item) => item.id === asset.id)) assetsRef.current.push(asset)
        canvas.discardActiveObject()
        canvas.requestRenderAll()
        snapshot()
        return true
      },
      removeImages(assetId) {
        const canvas = canvasRef.current
        if (!canvas) return
        canvas.remove(...canvas.getObjects().filter((object) => object.get('assetId') === assetId))
        canvas.discardActiveObject()
        canvas.requestRenderAll()
        snapshot()
      },
      async addImage(asset) {
        const canvas = canvasRef.current
        if (!canvas) return false
        if (
          canvas.getObjects().filter((object) => object.get('assetId')).length >=
          MAX_INVITATION_IMAGES
        )
          throw new MediaError('limit')
        const source = await resolveMediaSource(`asset:${asset.id}`, [asset])
        const image = await FabricImage.fromURL(source, { crossOrigin: 'anonymous' })
        if (canvasRef.current !== canvas) return false
        const scale = Math.min(
          1,
          (pageSizeRef.current.width * 0.55) / image.width,
          (pageSizeRef.current.height * 0.55) / image.height,
        )
        image.set({
          left: (pageSizeRef.current.width - image.width * scale) / 2,
          top: (pageSizeRef.current.height - image.height * scale) / 2,
          scaleX: scale,
          scaleY: scale,
        })
        image.set('id', crypto.randomUUID())
        image.set('assetId', asset.id)
        if (!assetsRef.current.some((item) => item.id === asset.id)) assetsRef.current.push(asset)
        canvas.add(image)
        canvas.setActiveObject(image)
        canvas.requestRenderAll()
        snapshot()
        callbackRef.current.onSelectionChange(null)
        return true
      },
      addText,
      async addSticker(stickerId) {
        const sticker = invitationStickers.find((item) => item.id === stickerId)
        const canvas = canvasRef.current
        if (!canvas || !sticker) return false
        try {
          const image = await FabricImage.fromURL(sticker.src)
          if (canvasRef.current !== canvas) return false
          const width = image.width || 180
          const height = image.height || 180
          const scale = 180 / Math.max(width, height)
          image.set({
            left: (pageSizeRef.current.width - width * scale) / 2,
            top: (pageSizeRef.current.height - height * scale) / 2,
            scaleX: scale,
            scaleY: scale,
            originX: 'left',
            originY: 'top',
          })
          image.set('id', crypto.randomUUID())
          image.set('stickerId', stickerId)
          canvas.add(image)
          canvas.setActiveObject(image)
          canvas.requestRenderAll()
          snapshot()
          callbackRef.current.onSelectionChange(null)
          return true
        } catch {
          return false
        }
      },
      setBackgroundTint(tint) {
        const canvas = canvasRef.current
        if (!canvas) return
        const rect = canvas.getObjects().find((object) => object.get('id') === BACKGROUND_TINT_ID)
        if (!rect) return
        rect.set({ fill: tint.color, opacity: tint.opacity })
        canvas.requestRenderAll()
        snapshot()
        callbackRef.current.onBackgroundTintChange(tint)
      },
      updateText(patch) {
        const canvas = canvasRef.current
        const object = canvas?.getActiveObject()
        if (!canvas || !(object instanceof Textbox)) return
        if (patch.text !== undefined) {
          const direction = textDirection(patch.text)
          object.set('direction', direction)
          object.set('text', patch.text)
        }
        if (patch.fontFamily !== undefined) {
          object.set('fontFamily', `${patch.fontFamily}, Heebo`)
          for (const line of Object.values(object.styles))
            for (const style of Object.values(line)) style.fontFamily = `${patch.fontFamily}, Heebo`
        }
        if (patch.fontSize !== undefined) object.set('fontSize', patch.fontSize)
        if (patch.isBold !== undefined) object.set('fontWeight', patch.isBold ? 'bold' : 'normal')
        if (patch.isItalic !== undefined)
          object.set('fontStyle', patch.isItalic ? 'italic' : 'normal')
        if (patch.fill !== undefined || patch.fillOpacity !== undefined) {
          const color = new Color(patch.fill ?? getSelection(canvas)?.fill ?? '#000000')
          color.setAlpha(patch.fillOpacity ?? getSelection(canvas)?.fillOpacity ?? 1)
          object.set('fill', color.toRgba())
        }
        if (patch.textAlign !== undefined) object.set('textAlign', patch.textAlign)
        if (patch.lineSpacing !== undefined) object.set('lineHeight', 1 + patch.lineSpacing / 100)
        if (patch.charSpacing !== undefined) object.set('charSpacing', patch.charSpacing * 10)
        if (patch.curve !== undefined) {
          object.set('curve', patch.curve)
          object.set('path', makeCircularTextPath(object.width, patch.curve))
        }
        if (patch.stroke !== undefined || patch.strokeOpacity !== undefined) {
          object.set('paintFirst', 'stroke')
          const current = getSelection(canvas)
          const color = new Color(patch.stroke ?? current?.stroke ?? '#000000')
          color.setAlpha(patch.strokeOpacity ?? current?.strokeOpacity ?? 1)
          object.set('stroke', color.toRgba())
        }
        if (patch.strokeWidth !== undefined) {
          object.set('paintFirst', 'stroke')
          object.set('strokeWidth', Math.max(0, Math.round(patch.strokeWidth)))
          if (!object.stroke) object.set('stroke', '#000000')
        }
        if (
          patch.shadowBlur !== undefined ||
          patch.shadowOffsetX !== undefined ||
          patch.shadowOffsetY !== undefined
        ) {
          const selection = getSelection(canvas)
          const blur = patch.shadowBlur ?? selection?.shadowBlur ?? 0
          const offsetX = patch.shadowOffsetX ?? selection?.shadowOffsetX ?? 0
          const offsetY = patch.shadowOffsetY ?? selection?.shadowOffsetY ?? 0
          object.set(
            'shadow',
            blur || offsetX || offsetY
              ? new Shadow({ color: 'rgba(0,0,0,0.4)', blur, offsetX, offsetY })
              : null,
          )
        }
        object.setCoords()
        canvas.requestRenderAll()
        snapshot()
        callbackRef.current.onSelectionChange(getSelection(canvas))
      },
      undo() {
        if (historyIndexRef.current > 0) void restoreHistory(historyIndexRef.current - 1)
      },
      redo() {
        if (historyIndexRef.current < historyRef.current.length - 1)
          void restoreHistory(historyIndexRef.current + 1)
      },
      async save() {
        const canvas = canvasRef.current
        if (!canvas) return false
        const viewport = [...canvas.viewportTransform] as typeof canvas.viewportTransform
        let rendered: HTMLCanvasElement
        try {
          const scale = canvas.getWidth() / pageSizeRef.current.width
          canvas.setViewportTransform([scale, 0, 0, scale, 0, 0])
          rendered = canvas.toCanvasElement(1 / scale)
        } catch {
          return false
        } finally {
          canvas.setViewportTransform(viewport)
          canvas.requestRenderAll()
        }
        const objects = normalizeTemplateArtwork(
          (
            canvas.toObject([
              'id',
              'curve',
              'sourceField',
              'stickerId',
              'assetId',
              ...PHOTO_PROPERTIES,
            ]).objects as InvitationDocument['objects']
          ).map((object) => {
            const sticker = invitationStickers.find((item) => item.id === object.stickerId)
            return object.assetId
              ? { ...object, src: `asset:${object.assetId}` }
              : sticker
                ? { ...object, src: sticker.src }
                : object
          }),
          templateIdRef.current,
        )
        const document: InvitationDocument = {
          schemaVersion: 1,
          templateId: templateIdRef.current,
          page: {
            width: pageSizeRef.current.width,
            height: pageSizeRef.current.height,
            background: {
              type: 'image',
              value: getInvitationTemplate(templateIdRef.current).background,
              overlay: getBackgroundTint(canvas),
            },
          },
          objects,
          layerOrder: objects.map((object) => object.id),
          assets: [
            ...new Map(
              [...assetsRef.current, ...readMediaLibrary()].map((asset) => [asset.id, asset]),
            ).values(),
          ]
            .filter(
              (asset) =>
                readMediaLibrary().some((item) => item.id === asset.id) ||
                objects.some((object) => object.assetId === asset.id) ||
                getInvitationTemplate(templateIdRef.current).background === `asset:${asset.id}`,
            )
            .map((asset) => ({
              ...asset,
              isInLibrary: readMediaLibrary().some((item) => item.id === asset.id),
            })),
          editor: {
            locale: 'he-IL',
            textAlignmentRevision: 1,
            artworkRevision: getInvitationTemplate(templateIdRef.current).artworkRevision ?? 0,
          },
        }
        try {
          document.previewId = await saveLocalInvitationPreview(rendered)
          return saveInvitationDocument(document)
        } catch {
          return false
        }
      },
      setViewZoom(zoom) {
        const canvas = canvasRef.current
        if (!canvas) return
        viewZoomRef.current = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
        applyViewZoom(canvas)
        canvas.defaultCursor = viewZoomRef.current > 1 ? 'grab' : 'default'
      },
      async applyTemplate(templateId) {
        const canvas = canvasRef.current
        if (!canvas) return false
        const request = ++templateRequestRef.current
        try {
          const background = getInvitationTemplate(templateId).background
          const image = await FabricImage.fromURL(await resolveMediaSource(background), {
            crossOrigin: 'anonymous',
          })
          if (request !== templateRequestRef.current || canvasRef.current !== canvas) return false
          const nextTemplate = getInvitationTemplate(templateId)
          await loadTemplateFonts(nextTemplate)
          const artwork = await createTemplateArtwork(nextTemplate)
          if (request !== templateRequestRef.current || canvasRef.current !== canvas) return false
          const previousSize = pageSizeRef.current
          const overrides: Record<string, string> = {}
          for (const object of canvas.getObjects()) {
            const field = object.get('sourceField')
            if (
              object instanceof Textbox &&
              typeof field === 'string' &&
              field.startsWith('template:')
            )
              overrides[field.slice(9)] = object.text
          }
          // Only template-owned text is replaced; user-added objects survive a change.
          canvas.remove(
            ...canvas
              .getObjects()
              .filter(
                (object) =>
                  String(object.get('id')).startsWith('template-text-') ||
                  String(object.get('id')).startsWith('template-photo-') ||
                  String(object.get('id')).startsWith('template-decoration-') ||
                  String(object.get('id')).startsWith('template-foreground-') ||
                  object.get('sourceField'),
              ),
          )
          for (const object of canvas.getObjects()) {
            object.set({
              left: (object.left * nextTemplate.width) / previousSize.width,
              top: (object.top * nextTemplate.height) / previousSize.height,
              scaleX: (object.scaleX * nextTemplate.width) / previousSize.width,
              scaleY: (object.scaleY * nextTemplate.height) / previousSize.height,
            })
            object.setCoords()
          }
          fitTemplateBackground(image, templateId)
          canvas.backgroundImage = image
          templateIdRef.current = templateId
          changePageSize(templateId)
          if (!templateId.startsWith('custom:')) {
            canvas.insertAt(1, ...artwork)
            const texts = nextTemplate.texts
              ? createTemplateTexts(nextTemplate, draft, overrides)
              : initialTexts(draft)
            canvas.add(...texts)
          }
          canvas.discardActiveObject()
          callbackRef.current.onSelectionChange(null)
          canvas.requestRenderAll()
          snapshot()
          callbackRef.current.onDirty()
          return true
        } catch {
          callbackRef.current.onError()
          return false
        }
      },
    }))

    useEffect(() => {
      const element = elementRef.current
      const frame = frameRef.current
      if (!element || !frame || canvasRef.current) return

      const canvas = new Canvas(element, {
        width: pageSizeRef.current.width,
        height: pageSizeRef.current.height,
        selection: false,
        selectionKey: null,
        preserveObjectStacking: true,
        backgroundColor: '#fff',
      })
      canvasRef.current = canvas
      canvas.upperCanvasEl.tabIndex = 0
      canvas.on('mouse:down', () => canvas.upperCanvasEl.focus({ preventScroll: true }))
      let cancelled = false

      const resize = (): void => {
        applyViewZoom(canvas)
      }
      resizeRef.current = resize
      const observer = new ResizeObserver(resize)
      observer.observe(frame)
      resize()

      const selectionChanged = (): void => {
        if (canvas.getActiveObject()) callbackRef.current.onObjectSelected?.()
        callbackRef.current.onSelectionChange(getSelection(canvas))
      }
      canvas.on('selection:created', selectionChanged)
      canvas.on('selection:updated', selectionChanged)
      canvas.on('selection:cleared', selectionChanged)
      canvas.on('object:modified', snapshot)
      canvas.on('text:changed', snapshot)
      canvas.on('mouse:wheel', ({ e }) => {
        e.preventDefault()
        e.stopPropagation()
        const zoom = Math.min(
          MAX_ZOOM,
          Math.max(
            MIN_ZOOM,
            Math.round((viewZoomRef.current + (e.deltaY < 0 ? 0.1 : -0.1)) * 10) / 10,
          ),
        )
        if (zoom === viewZoomRef.current) return
        viewZoomRef.current = zoom
        applyViewZoom(canvas, { x: e.clientX, y: e.clientY })
        canvas.defaultCursor = zoom > 1 ? 'grab' : 'default'
        callbackRef.current.onViewZoomChange(zoom)
      })
      let pinch: { distance: number; zoom: number; x: number; y: number } | null = null
      const touchMetrics = (
        event: TouchEvent,
      ): { distance: number; x: number; y: number } | null => {
        const first = event.touches[0]
        const second = event.touches[1]
        if (!first || !second) return null
        return {
          distance: Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY),
          x: (first.clientX + second.clientX) / 2,
          y: (first.clientY + second.clientY) / 2,
        }
      }
      const onTouchStart = (event: TouchEvent): void => {
        const metrics = touchMetrics(event)
        if (!metrics || metrics.distance === 0) return
        event.preventDefault()
        canvas.discardActiveObject()
        callbackRef.current.onSelectionChange(null)
        canvas.skipTargetFind = true
        pinch = { ...metrics, zoom: viewZoomRef.current }
      }
      const onTouchMove = (event: TouchEvent): void => {
        const metrics = touchMetrics(event)
        if (!metrics || !pinch) return
        event.preventDefault()
        const nextZoom = Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, (pinch.zoom * metrics.distance) / pinch.distance),
        )
        viewZoomRef.current = nextZoom
        applyViewZoom(canvas, { x: pinch.x, y: pinch.y })
        const workspace = frame.parentElement
        if (workspace) {
          workspace.scrollLeft -= metrics.x - pinch.x
          workspace.scrollTop -= metrics.y - pinch.y
        }
        callbackRef.current.onViewZoomChange(nextZoom)
        pinch.x = metrics.x
        pinch.y = metrics.y
      }
      const onTouchEnd = (event: TouchEvent): void => {
        if (event.touches.length >= 2) return
        pinch = null
        canvas.skipTargetFind = false
      }
      canvas.upperCanvasEl.addEventListener('touchstart', onTouchStart, { passive: false })
      canvas.upperCanvasEl.addEventListener('touchmove', onTouchMove, { passive: false })
      canvas.upperCanvasEl.addEventListener('touchend', onTouchEnd)
      canvas.upperCanvasEl.addEventListener('touchcancel', onTouchEnd)
      canvas.on('mouse:dblclick', ({ target }) => {
        if (target instanceof Textbox) {
          canvas.setActiveObject(target)
          selectionChanged()
          callbackRef.current.onEditText()
        } else if (!target || !target.selectable) {
          addText(he.invitationEditor.panels.text.placeholder)
          callbackRef.current.onEditText()
        }
      })
      const touchPoint = (event: Event): { x: number; y: number } | null => {
        if ('changedTouches' in event) {
          const touch = (event as TouchEvent).changedTouches[0]
          return touch ? { x: touch.clientX, y: touch.clientY } : null
        }
        const pointer = event as PointerEvent
        return pointer.pointerType === 'touch' ? { x: pointer.clientX, y: pointer.clientY } : null
      }
      const pointerPoint = (event: Event): { x: number; y: number } | null => {
        if ('changedTouches' in event) return touchPoint(event)
        const pointer = event as PointerEvent
        return { x: pointer.clientX, y: pointer.clientY }
      }
      let isSpacePressed = false
      const onKeyDown = (event: KeyboardEvent): void => {
        if (isRestoringRef.current) return
        const active = canvas.getActiveObject()
        if (
          (event.key === 'Delete' || event.key === 'Backspace') &&
          (event.target === canvas.upperCanvasEl || event.target === document.body) &&
          active &&
          !active.get('photoSlotId') &&
          !(active instanceof Textbox && active.isEditing) &&
          !(
            event.target instanceof HTMLElement &&
            event.target.closest('input, textarea, select, [contenteditable="true"]')
          )
        ) {
          event.preventDefault()
          canvas.remove(active)
          canvas.discardActiveObject()
          canvas.requestRenderAll()
          snapshot()
          return
        }
        if (event.code !== 'Space' || event.repeat) return
        const target = event.target
        if (
          target instanceof HTMLElement &&
          target.closest('input, textarea, select, [contenteditable="true"]')
        )
          return
        event.preventDefault()
        isSpacePressed = true
        canvas.skipTargetFind = true
        canvas.defaultCursor = 'grab'
      }
      const onKeyUp = (event: KeyboardEvent): void => {
        if (event.code !== 'Space') return
        isSpacePressed = false
        canvas.skipTargetFind = false
        canvas.defaultCursor = viewZoomRef.current > 1 ? 'grab' : 'default'
      }
      window.addEventListener('keydown', onKeyDown)
      window.addEventListener('keyup', onKeyUp)
      let panStart: { x: number; y: number; wasSelectionEnabled: boolean } | null = null
      canvas.on('mouse:down', ({ e, target }) => {
        if (viewZoomRef.current <= 1 || (target && !isSpacePressed)) return
        const point = pointerPoint(e)
        if (!point) return
        panStart = { ...point, wasSelectionEnabled: canvas.selection }
        canvas.selection = false
        canvas.defaultCursor = 'grabbing'
      })
      canvas.on('mouse:move', ({ e }) => {
        if (!panStart) return
        const point = pointerPoint(e)
        if (!point) return
        const deltaX = point.x - panStart.x
        const deltaY = point.y - panStart.y
        if (deltaX || deltaY) {
          e.preventDefault()
          const workspace = frame.parentElement
          if (workspace) {
            workspace.scrollLeft -= deltaX
            workspace.scrollTop -= deltaY
          }
          panStart.x = point.x
          panStart.y = point.y
        }
      })
      canvas.on('mouse:up', () => {
        if (!panStart) return
        canvas.selection = panStart.wasSelectionEnabled
        canvas.defaultCursor = isSpacePressed || viewZoomRef.current > 1 ? 'grab' : 'default'
        panStart = null
      })
      const disposePhotoInteractions = bindTemplatePhotoInteractions(
        canvas,
        setPhotoHover,
        (target) => {
          const selection = photoSelection(
            target,
            getInvitationTemplate(templateIdRef.current),
            assetsRef.current,
          )
          if (selection) callbackRef.current.onEditPhoto?.(selection)
        },
        () => !isSpacePressed && !pinch,
      )
      // Open after a click/tap finishes, so the sidebar cannot shift the canvas during a drag.
      const textClickPoint = (event: Event): { x: number; y: number } | null =>
        touchPoint(event) ??
        (window.matchMedia('(min-width: 768px)').matches ? pointerPoint(event) : null)
      let textPress: { x: number; y: number; target: Textbox; hasMoved: boolean } | null = null
      canvas.on('mouse:down', ({ e, target }) => {
        const point = textClickPoint(e)
        textPress =
          point &&
          target instanceof Textbox &&
          !isSpacePressed &&
          !pinch &&
          !('button' in e && e.button !== 0)
            ? { ...point, target, hasMoved: false }
            : null
      })
      canvas.on('mouse:move', ({ e }) => {
        const point = textClickPoint(e)
        if (textPress && point && Math.hypot(point.x - textPress.x, point.y - textPress.y) >= 8)
          textPress.hasMoved = true
      })
      canvas.on('mouse:up', ({ e, target }) => {
        const point = textClickPoint(e)
        if (
          textPress &&
          point &&
          !textPress.hasMoved &&
          !isSpacePressed &&
          !pinch &&
          target === textPress.target &&
          Math.hypot(point.x - textPress.x, point.y - textPress.y) < 8
        ) {
          canvas.setActiveObject(textPress.target)
          selectionChanged()
          callbackRef.current.onEditText()
        }
        textPress = null
      })

      const initialize = async (): Promise<void> => {
        try {
          const styleSelection = await createSelectionStyler((object) => {
            const point = object.oCoords.layers
            if (!point) return
            const rect = canvas.upperCanvasEl.getBoundingClientRect()
            setLayerMenu({ x: rect.left + point.x, y: rect.top + point.y + 18 })
          })
          if (cancelled) return
          canvas.on('object:added', ({ target }) => styleSelection(target))
          try {
            await document.fonts.load('16px Heebo')
            await document.fonts.ready
          } catch {
            // The document remains editable with the browser fallback font.
          }
          const saved = readInvitationDocument(templateIdRef.current)
          assetsRef.current = saved?.assets ?? readMediaLibrary()
          if (saved?.assets.length) restoreMediaLibrary(saved.assets)
          const template = getInvitationTemplate(templateIdRef.current)
          await loadTemplateFonts(template)
          const image = await FabricImage.fromURL(
            await resolveMediaSource(template.background, assetsRef.current),
            { crossOrigin: 'anonymous' },
          )
          if (cancelled) return
          fitTemplateBackground(image, templateIdRef.current)
          canvas.backgroundImage = image
          if (saved) {
            await canvas.loadFromJSON({
              version: '6.9.1',
              objects: await hydrateMediaObjects({
                ...saved,
                objects: normalizeTemplateArtwork(
                  migrateTemplateInkTexts(
                    migrateTemplateDateTexts(saved.objects, template, draft),
                    template,
                    draft,
                  ),
                  templateIdRef.current,
                ),
              }),
            })
            canvas.getObjects().forEach(lockTemplateArtwork)
            const tint = canvas
              .getObjects()
              .find((object) => object.get('id') === BACKGROUND_TINT_ID)
            if (tint) {
              tint.set({
                selectable: false,
                evented: false,
                hasControls: false,
                hasBorders: false,
                ...(saved.page.background.overlay
                  ? {
                      fill: saved.page.background.overlay.color,
                      opacity: saved.page.background.overlay.opacity,
                    }
                  : {}),
              })
            } else {
              canvas.insertAt(
                0,
                makeBackgroundTint(
                  saved.page.background.overlay ?? { color: '#FFFFFF', opacity: 0 },
                  pageSizeRef.current.width,
                  pageSizeRef.current.height,
                ),
              )
            }
            if (
              template.decorations &&
              (saved.page.background.value !== template.background ||
                (saved.editor?.artworkRevision ?? 0) < (template.artworkRevision ?? 0))
            ) {
              // Old checkpoints contain the decorations in their flattened background.
              // Preserve edited text/photos while introducing independently movable artwork.
              const decorations = await createTemplateDecorations(template)
              if (cancelled) return
              const oldArtwork = canvas
                .getObjects()
                .filter(
                  (object) =>
                    String(object.get('id')).startsWith('template-foreground-') ||
                    String(object.get('id')).startsWith('template-decoration-'),
                )
              const existingDecorations = new Map(
                oldArtwork
                  .filter((object): object is FabricImage => object instanceof FabricImage)
                  .map((object) => [String(object.get('id')), object]),
              )
              const nextDecorations = decorations.map((decoration) => {
                const existing = existingDecorations.get(String(decoration.get('id')))
                if (!existing) return decoration
                return reconcileTemplateDecoration(
                  decoration,
                  existing,
                  saved.editor?.artworkRevision ?? 0,
                )
              })
              const photos = canvas
                .getObjects()
                .filter(
                  (object): object is FabricImage =>
                    object instanceof FabricImage && Boolean(object.get('photoSlotId')),
                )
              canvas.remove(...oldArtwork, ...photos)
              canvas.insertAt(1, ...orderTemplateArtwork([...nextDecorations, ...photos], template))
            }
            canvas.getObjects().forEach((object) => {
              if (!(object instanceof Textbox)) return
              const direction = textDirection(object.text)
              const alignment =
                saved.editor?.textAlignmentRevision === 1
                  ? object.textAlign
                  : legacyVisualAlignment(object.textAlign as TextAlignment, object.direction)
              object.set({ direction, textAlign: alignment })
            })
          } else {
            canvas.add(
              makeBackgroundTint(
                { color: '#FFFFFF', opacity: 0 },
                pageSizeRef.current.width,
                pageSizeRef.current.height,
              ),
            )
            canvas.add(...(await createTemplateArtwork(template)))
            if (!templateIdRef.current.startsWith('custom:'))
              canvas.add(
                ...(template.texts ? createTemplateTexts(template, draft) : initialTexts(draft)),
              )
          }
          if (cancelled) return
          canvas.backgroundImage = image
          callbackRef.current.onBackgroundTintChange(getBackgroundTint(canvas))
          canvas.requestRenderAll()
          snapshot()
          callbackRef.current.onReady()
        } catch {
          if (!cancelled) callbackRef.current.onError()
        }
      }
      void initialize()

      return () => {
        cancelled = true
        observer.disconnect()
        disposePhotoInteractions()
        canvas.upperCanvasEl.removeEventListener('touchstart', onTouchStart)
        canvas.upperCanvasEl.removeEventListener('touchmove', onTouchMove)
        canvas.upperCanvasEl.removeEventListener('touchend', onTouchEnd)
        canvas.upperCanvasEl.removeEventListener('touchcancel', onTouchEnd)
        window.removeEventListener('keydown', onKeyDown)
        window.removeEventListener('keyup', onKeyUp)
        canvas.off()
        canvasRef.current = null
        void canvas.dispose()
      }
    }, [])

    return (
      <>
        <div
          ref={frameRef}
          title={he.invitationEditor.actions.panHint}
          style={
            {
              '--page-ratio': pageSize.width / pageSize.height,
              '--view-zoom': 1,
            } as CSSProperties
          }
          className="relative mx-auto w-[calc(var(--fit-width)*var(--view-zoom))] shrink-0 touch-none [--fit-width:calc(100%-30px)] [&>[data-fabric=wrapper]]:outline [&>[data-fabric=wrapper]]:outline-1 [&>[data-fabric=wrapper]]:outline-white md:[--fit-width:min(62vw,calc((100dvh-105px)*var(--page-ratio)),calc(100%-40px))]"
        >
          <canvas
            ref={elementRef}
            aria-label={he.invitationEditor.actions.canvas}
            aria-description={he.invitationEditor.actions.panHint}
          />
          {photoHover && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div
                style={photoHover}
                className="absolute border-2 border-dashed border-primary bg-primary/10"
              >
                <span className="absolute start-2 top-2 rounded bg-white/95 px-2 py-1 text-sm leading-normal text-primary shadow-sm">
                  {he.invitationEditor.actions.replacePhotoHint}
                </span>
              </div>
            </div>
          )}
        </div>
        {layerMenu && (
          <EditorLayerMenu position={layerMenu} onAction={changeLayer} onClose={closeLayerMenu} />
        )}
      </>
    )
  },
)
