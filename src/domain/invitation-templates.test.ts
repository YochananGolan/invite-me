import { afterEach, describe, expect, it, vi } from 'vitest'
import catalog from './invitation-template-catalog.json'
import finalCatalog from './final-invitation-template-catalog.json'
import { EVENT_TYPES } from './event-types'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { getInvitationTemplate, listInvitationTemplates } from './invitation-templates'
import { createEventDraft } from './event-draft'
import { resolveTemplateText } from './template-text-bindings'

afterEach(() => vi.unstubAllEnvs())

describe('designer invitation catalog', () => {
  it('provides every supplied design once, filtered by its event type', () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co')
    expect(catalog).toHaveLength(41)
    expect(new Set(catalog.map((template) => template.id)).size).toBe(41)
    for (const template of catalog) {
      // Figma can mirror the root frame: exported artwork uses its visual bounds.
      for (const text of template.texts) {
        const [a = 1, c = 0] = text.matrix[0] ?? []
        const centerX = text.x + (a * text.width + c * text.height) / 2
        expect(centerX, `${template.sourceNode}/${text.id}`).toBeGreaterThanOrEqual(0)
        expect(centerX, `${template.sourceNode}/${text.id}`).toBeLessThanOrEqual(template.width)
      }
    }
    const templates = catalog.map((template) => getInvitationTemplate(template.id))
    expect(templates).toHaveLength(41)
    for (const template of templates) {
      expect(template.width / template.height).toBe(1080 / 1920)
      expect(template.background).toMatch(
        /^https:\/\/example\.supabase\.co\/storage\/v1\/object\/public\/invitation-templates\/catalog\/.+\/v1\/background.webp$/,
      )
      expect(template.texts?.length).toBeGreaterThan(0)
    }
    const wedding = getInvitationTemplate('figma-1510-30-v1')
    expect(wedding.photos?.[0]?.id).toBe('wedding-couple')
    expect(wedding.foreground).toBe('/templates/wedding-photo/foreground.png')
  })

  it('retains persisted numbered templates and private custom backgrounds', () => {
    expect(getInvitationTemplate('template-9').background).toBe('/editor/invitation-background.png')
    expect(getInvitationTemplate('template-2').width).toBe(1064)
    const id = '00000000-0000-4000-8000-000000000001'
    expect(getInvitationTemplate(`custom:${id}`).background).toBe(`asset:${id}`)
  })

  it('uses draft fields and a consistent date, without example family or venue data', () => {
    const draft = createEventDraft('בר מצווה', 'figma-1203-5490-v1')
    Object.assign(draft.details, {
      boyName: 'Test Name',
      boyParents: 'Test Parents',
      date: '2027-01-03',
      time: '18:00',
      hallName: 'Test Hall',
      hallAddress: 'Test Address',
    })
    expect(
      resolveTemplateText('{name}|{parents}|{date}|{time}|{hallName}|{hallAddress}', draft),
    ).toBe('Test Name|Test Parents|03.01.2027|18:00|Test Hall|Test Address')
    expect(resolveTemplateText('{weekday}', draft)).toBe('יום ראשון')
    expect(resolveTemplateText('{hebrewDate}', draft)).not.toContain('כסלו')
    for (const template of catalog) {
      const rendered = template.texts
        .map((text) => resolveTemplateText(text.content, draft))
        .join('\n')
      expect(rendered).not.toMatch(/מיכל|דני כהן|יואב|תמר|12\.11\.2026|\[שם האולם\]/)
      expect(rendered).not.toMatch(/\{[a-zA-Z]+\}/)
    }
    expect(resolveTemplateText('{name}{parents}{date}{hallName}', null)).toBe('')
  })
})

describe('final invitation catalog', () => {
  it('offers exactly the ten approved frames, one per event type, using local original artwork', () => {
    expect(finalCatalog).toHaveLength(10)
    expect(new Set(finalCatalog.map((template) => template.id)).size).toBe(10)
    for (const eventType of EVENT_TYPES) {
      const templates = listInvitationTemplates(eventType)
      expect(templates).toHaveLength(1)
      const template = templates[0]
      if (!template) throw new Error('Missing approved template')
      expect(template.width).toBe(600)
      expect(template.height).toBe(1060)
      expect(template.texts?.length).toBeGreaterThan(0)
      const assets = [
        template.background,
        template.preview,
        template.foreground,
        ...(template.photos ?? []).map((photo) => photo.source),
        ...(template.decorations ?? []).map((decoration) => decoration.source),
      ].filter((asset): asset is string => Boolean(asset))
      for (const asset of assets) {
        expect(asset).toMatch(/^\/templates\/(?:final|editable)-2026-11\//)
        expect(existsSync(join(process.cwd(), 'public', asset))).toBe(true)
      }
      expect(getInvitationTemplate(template.id)).toEqual(template)
    }
  })

  it('binds all event categories without retaining designer example identities or contacts', () => {
    for (const template of finalCatalog) {
      const content = template.texts
        .map((text) => resolveTemplateText(text.content, null))
        .join('\n')
      expect(content).not.toMatch(
        /מיכל|דני|נועה|מלכה|יובל גבע|נוע ודוד|פוראבר|Holyday|holiday@|09-1234567|12\.11\.|2022|ירושליים 231|רימונים 34|\[שם האולם\]/,
      )
    }
    const draft = createEventDraft('יום הולדת', 'unused')
    Object.assign(draft.details, {
      birthdayName: 'Test Birthday',
      businessName: 'Test Company',
      businessContact: 'Test Contact',
      hostName: 'Test Host',
      date: '2027-01-03',
    })
    expect(
      resolveTemplateText(
        '{birthdayName}|{businessName}|{businessContact}|{hostName}|{dateSpaced}',
        draft,
      ),
    ).toBe('Test Birthday|Test Company|Test Contact|Test Host|03 | 01 | 2027')
  })
})
