import { Textbox, util } from 'fabric'
import { EditorTextbox } from './editor-textbox'
import type { EventDraft } from '@/domain/event-draft'
import type { InvitationTemplate, TemplateText } from '@/domain/invitation-templates'
import { resolveTemplateText } from '@/domain/template-text-bindings'
import type { InvitationDocument } from '@/services/invitation-document/invitation-document-session'

function weight(style: string): number {
  if (/black|heavy/i.test(style)) return 900
  if (/extra\s?bold/i.test(style)) return 800
  if (/semi\s?bold/i.test(style)) return 600
  if (/bold/i.test(style)) return 700
  if (/medium/i.test(style)) return 500
  if (/extra\s?light/i.test(style)) return 200
  if (/light/i.test(style)) return 300
  if (/thin/i.test(style)) return 100
  return 400
}

function segmentStyle(segment: TemplateText['segments'][number]) {
  const fill = segment.fills.find((paint) => paint.type === 'SOLID' && paint.color)
  const color = fill?.color
  return {
    fontFamily: `${segment.font.family}, Heebo`,
    fontSize: segment.size,
    fontWeight: weight(segment.font.style),
    fill: color
      ? `rgba(${Math.round(color.r * 255)},${Math.round(color.g * 255)},${Math.round(color.b * 255)},${fill?.opacity ?? 1})`
      : '#000000',
    underline: segment.decoration === 'UNDERLINE',
    linethrough: segment.decoration === 'STRIKETHROUGH',
  }
}

export async function loadTemplateFonts(template: InvitationTemplate): Promise<void> {
  const declarations = new Set(
    template.texts?.flatMap((text) =>
      text.segments.map((segment) => `${weight(segment.font.style)} 32px "${segment.font.family}"`),
    ) ?? [],
  )
  for (const font of [
    '400 32px Heebo',
    '700 32px Heebo',
    '400 32px "Gveret Levin"',
    '400 32px "Frank Ruhl Libre"',
    '700 32px "Frank Ruhl Libre"',
  ])
    declarations.add(font)
  // Fabric caches glyph measurements: load fonts before creating or restoring text.
  await Promise.all([...declarations].map((font) => document.fonts.load(font)))
}

/** Match Figma's trimmed text frames without shrinking fonts to Fabric's line box. */
function fitTemplateInk(object: EditorTextbox, text: TemplateText): void {
  const context = document.createElement('canvas').getContext('2d')
  const segment = text.segments[0]
  if (!context || !segment) return
  const lines = object.text.split(/\r?\n/u)
  const measure = (): TextMetrics[] => {
    context.font = `${object.fontWeight} ${object.fontSize}px "${segment.font.family}"`
    return lines.map((line) => context.measureText(line))
  }
  let metrics = measure()
  const width = Math.max(
    ...metrics.map(
      (metric, index) =>
        metric.width +
        (Math.max(0, Array.from(lines[index] ?? '').length - 1) *
          object.fontSize *
          object.charSpacing) /
          1000,
    ),
  )
  // Longer real dates still fit their column; vertical line-box padding is irrelevant.
  if (width > text.width) {
    object.set({
      fontSize: Math.max(8, (object.fontSize * (text.width - 2)) / width),
      width: text.width,
    })
    object.initDimensions()
    metrics = measure()
  }
  let top = Infinity
  let bottom = -Infinity
  let offset = 0
  for (let index = 0; index < lines.length; index++) {
    const metric = metrics[index]
    if (!metric) continue
    const lineHeight = object.getHeightOfLine(index)
    const baseline =
      object._getTopOffset() +
      offset +
      (lineHeight / object.lineHeight) * (1 - object._fontSizeFraction)
    top = Math.min(top, baseline - metric.actualBoundingBoxAscent)
    bottom = Math.max(bottom, baseline + metric.actualBoundingBoxDescent)
    offset += lineHeight
  }
  if (!Number.isFinite(top) || !Number.isFinite(bottom)) return
  const center = (top + bottom) / 2
  const c = text.matrix[0]?.[1] ?? 0
  const d = text.matrix[1]?.[1] ?? 1
  object.set({ left: object.left - c * center, top: object.top - d * center })
  object.setCoords()
}

export function createTemplateTexts(
  template: InvitationTemplate,
  draft: EventDraft | null,
  overrides: Record<string, string> = {},
): Textbox[] {
  return (template.texts ?? []).flatMap((text) => {
    const first = text.segments[0]
    if (!first) return []
    const binding = text.content.match(/^\{([a-zA-Z]+)\}$/)?.[1]
    const content =
      binding && overrides[binding] !== undefined
        ? overrides[binding]
        : resolveTemplateText(text.content, draft)
    // Empty optional layers remain in the document and can be filled in the editor.
    const [row0 = [1, 0], row1 = [0, 1]] = text.matrix
    const [a = 1, c = 0] = row0
    const [b = 0, d = 1] = row1
    const transform = util.qrDecompose([a, b, c, d, 0, 0])
    const direction = /[\u0590-\u05ff]/u.test(content) ? 'rtl' : 'ltr'
    const align = text.align.toLowerCase()
    const object = new EditorTextbox(content, {
      ...segmentStyle(first),
      width: text.width,
      originX: 'center',
      originY: 'center',
      left: text.x + (a * text.width) / 2 + (c * text.height) / 2,
      top: text.y + (b * text.width) / 2 + (d * text.height) / 2,
      angle: transform.angle,
      scaleX: transform.scaleX,
      scaleY: transform.scaleY,
      skewX: transform.skewX,
      opacity: text.opacity,
      stroke: text.stroke,
      strokeWidth: text.strokeWidth ?? 0,
      paintFirst: 'stroke',
      textAlign: align,
      direction,
      lineHeight:
        text.lineHeight.unit === 'PIXELS'
          ? (text.lineHeight.value ?? first.size * 1.2) / first.size / 1.13
          : text.lineHeight.unit === 'PERCENT'
            ? (text.lineHeight.value ?? 120) / 113
            : 1.16,
      charSpacing:
        text.letterSpacing.unit === 'PIXELS'
          ? ((text.letterSpacing.value ?? 0) / first.size) * 1000
          : (text.letterSpacing.value ?? 0) * 10,
    })
    if (text.noWrap && !text.content.includes('{')) {
      // Figma/browser font metrics can differ by a fraction of a pixel at a word boundary.
      const context = document.createElement('canvas').getContext('2d')
      if (context) {
        context.font = `${weight(first.font.style)} ${first.size}px "${first.font.family}"`
        object.set('width', Math.max(text.width, context.measureText(content).width + 2))
      }
    }
    object.set('id', `template-text-${text.id}`)
    if (binding) object.set('sourceField', `template:${binding}`)
    // A real name/address may be longer than the short example in Figma.
    // Fit it inside the original text area instead of overlapping adjacent layers.
    if (text.useInkBounds && content) {
      fitTemplateInk(object, text)
    } else if (text.content.includes('{') && content) {
      const minimum = Math.max(8, first.size * 0.25)
      while (object.height > text.height * 1.05 && object.fontSize > minimum) {
        object.set('fontSize', Math.max(minimum, object.fontSize * 0.94))
      }
    }
    if (!text.content.includes('{')) {
      for (const segment of text.segments.slice(1)) {
        object.setSelectionStyles(segmentStyle(segment), segment.start, segment.end)
      }
    }
    return [object]
  })
}

/** Refresh untouched generated text while preserving deliberate canvas edits. */
export function migrateTemplateInkTexts(
  objects: InvitationDocument['objects'],
  template: InvitationTemplate,
  draft: EventDraft | null,
): InvitationDocument['objects'] {
  const layers = template.texts?.filter((text) => text.useInkBounds) ?? []
  if (!layers.length || !draft) return objects
  const replacements = new Map<
    string,
    { previous: EditorTextbox | undefined; next: EditorTextbox | undefined }
  >(
    layers.map((layer) => {
      const legacy = {
        ...layer,
        useInkBounds: false,
        content: layer.content === '{weekdayStacked}' ? '{weekday}' : layer.content,
      }
      const [previous] = createTemplateTexts({ ...template, texts: [legacy] }, draft)
      const [next] = createTemplateTexts({ ...template, texts: [layer] }, draft)
      return [`template-text-${layer.id}`, { previous, next }] as const
    }),
  )
  return objects.map((object) => {
    const replacement = replacements.get(object.id)
    const previous = replacement?.previous
    const next = replacement?.next
    if (!previous || !next || object.text !== previous.text) return object
    if (object.styles && typeof object.styles === 'object' && Object.keys(object.styles).length)
      return object
    const unchanged = [
      'left',
      'top',
      'width',
      'height',
      'fontSize',
      'angle',
      'scaleX',
      'scaleY',
      'charSpacing',
    ].every(
      (key) => Math.abs(Number(object[key] ?? previous.get(key)) - Number(previous.get(key))) < 0.1,
    )
    if (
      !unchanged ||
      object.fontFamily !== previous.fontFamily ||
      object.fontWeight !== previous.fontWeight
    )
      return object
    return {
      ...object,
      text: next.text,
      sourceField: next.get('sourceField'),
      left: next.left,
      top: next.top,
      width: next.width,
      height: next.height,
      fontSize: next.fontSize,
    }
  })
}
