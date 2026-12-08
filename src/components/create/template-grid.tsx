'use client'

import Image from 'next/image'

import { listInvitationTemplates } from '@/domain/invitation-templates'
import { he } from '@/i18n/he'

function UploadTemplateCard({
  onClick,
  isDisabled,
  aspectRatio,
}: {
  onClick?: () => void
  isDisabled?: boolean
  aspectRatio: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      style={{ aspectRatio }}
      className="group flex w-full cursor-pointer flex-col items-center justify-center gap-[15px] border border-neutral-300 bg-white text-primary transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      aria-label={he.templateSelection.uploadTemplate}
    >
      <span className="flex size-[50.35px] items-center justify-center rounded-full border border-primary md:size-[95px]">
        <span className="relative size-[26px] md:size-[48px]" aria-hidden="true">
          <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-primary" />
          <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-primary" />
        </span>
      </span>
      <span className="text-[12px] leading-[14px] md:text-[18px] md:leading-[26px]">
        {he.templateSelection.uploadTemplate}
      </span>
    </button>
  )
}

interface TemplateGridProps {
  eventType: string
  onTemplateSelect?: (templateId: string) => void
  onUploadTemplate?: () => void
  isUploading?: boolean
}

export function TemplateGrid({
  eventType,
  onTemplateSelect,
  onUploadTemplate,
  isUploading,
}: TemplateGridProps): React.JSX.Element {
  const templates = listInvitationTemplates(eventType)
  const firstTemplate = templates[0]
  return (
    <section aria-label={he.templateSelection.templatesAriaLabel}>
      <ul
        dir="rtl"
        className="grid w-full grid-cols-2 gap-x-[12px] gap-y-[10px] min-[600px]:grid-cols-3 min-[900px]:grid-cols-4 min-[1200px]:grid-cols-5 md:gap-x-[18px] md:gap-y-[20px]"
      >
        <li>
          <UploadTemplateCard
            onClick={onUploadTemplate}
            isDisabled={isUploading}
            aspectRatio={firstTemplate ? `${firstTemplate.width}/${firstTemplate.height}` : '5/7'}
          />
        </li>
        {templates.map((template, index) => (
          <li key={template.id}>
            <button
              type="button"
              disabled={isUploading}
              aria-label={`${he.templateSelection.chooseTemplateAriaLabel} ${index + 1}`}
              style={{ aspectRatio: `${template.width}/${template.height}` }}
              className="group relative block w-full cursor-pointer overflow-hidden bg-neutral-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              onClick={() => onTemplateSelect?.(template.id)}
            >
              <Image
                src={template.preview}
                unoptimized
                alt={he.templateSelection.templatePreviewAlt}
                fill
                sizes="(min-width: 1200px) 300px, (min-width: 900px) 25vw, (min-width: 600px) 33vw, 50vw"
                className="object-contain transition-transform duration-300 ease-out group-hover:scale-[1.06]"
                priority={index < 4}
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <span className="flex h-[42px] w-[76%] items-center justify-center rounded-[25px] bg-primary px-2 text-[14px] font-medium text-white md:w-[227px] md:text-[18px]">
                  {he.templateSelection.chooseTemplate}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
