'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Dialog } from '@/components/base/dialog'
import { he } from '@/i18n/he'

export function TutorialCard({
  title,
  index,
  isMobileHidden,
  variant = 'public',
  videoId,
}: {
  title: string
  index: number
  isMobileHidden?: boolean
  variant?: 'public' | 'cabinet'
  videoId: string
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <article
        className={`${variant === 'cabinet' ? 'cabinet-tutorial-card relative' : 'flex min-w-0 w-full flex-col gap-[21px]'} ${isMobileHidden ? 'hidden md:flex' : ''}`}
      >
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={`${he.guides.videoAlt}: ${title}`}
          className="group relative block aspect-[409/229.72] w-full cursor-pointer overflow-hidden bg-[#e0e0e0] text-left"
        >
          <img
            src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
            alt=""
            className={
              variant === 'cabinet'
                ? 'cabinet-tutorial-image'
                : 'absolute inset-0 size-full object-cover transition-transform group-hover:scale-[1.02]'
            }
          />
          {variant === 'cabinet' ? (
            <span aria-hidden="true" className="cabinet-tutorial-gradient" />
          ) : null}
          <span
            className={
              variant === 'cabinet'
                ? 'cabinet-tutorial-play'
                : 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'
            }
          >
            <Image src="/guides/play.svg" alt="" aria-hidden="true" width={51} height={50} />
          </span>
        </button>
        <div
          className={
            variant === 'cabinet'
              ? 'cabinet-tutorial-caption pointer-events-none absolute'
              : 'flex flex-col items-end gap-3 md:relative md:h-[29px] md:gap-0'
          }
        >
          <h2
            className={`w-full text-right font-assistant text-[14px] font-medium leading-normal text-black ${variant === 'cabinet' ? 'md:text-[18px]' : 'md:text-[16px] md:leading-none'}`}
          >
            {title}
          </h2>
        </div>
        <span className="sr-only">{index + 1}</span>
      </article>
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
        title={title}
        description={he.guides.videoAlt}
        closeLabel={he.guestCreation.close}
        className="max-w-4xl"
      >
        {isOpen && (
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`}
            title={title}
            className="aspect-video min-h-[200px] w-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
      </Dialog>
    </>
  )
}
