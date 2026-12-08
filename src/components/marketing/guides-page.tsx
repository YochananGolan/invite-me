import { TutorialCard } from './tutorial-card'
import { TUTORIAL_VIDEOS } from './tutorial-videos'

import { MarketingPageLayout } from './marketing-page-layout'
import { he } from '@/i18n/he'

export function GuidesPage(): React.JSX.Element {
  return (
    <MarketingPageLayout>
      <section
        aria-labelledby="guides-heading"
        className="page-container max-w-[1300px] pb-[27px] pt-0 md:pb-10 md:pt-10"
      >
        <div className="mb-[34px] hidden flex-col items-start gap-2.5 md:flex">
          <h1 id="guides-heading" className="w-full text-right text-xl font-medium text-[#c70700]">
            {he.guides.heading}
          </h1>
          <span aria-hidden="true" className="h-px w-[30px] bg-primary" />
        </div>

        <div className="grid grid-cols-1 gap-x-[clamp(16px,2vw,34px)] gap-y-[21px] min-[600px]:grid-cols-2 md:gap-y-[34px] min-[1200px]:grid-cols-3">
          {TUTORIAL_VIDEOS.map((video, index) => (
            <TutorialCard key={video.id} title={video.title} videoId={video.id} index={index} />
          ))}
        </div>
      </section>
    </MarketingPageLayout>
  )
}
