import Image from 'next/image'
import Link from 'next/link'

import { he } from '@/i18n/he'

interface BrandLogoProps {
  size?: number
  ariaLabel?: string
}

/** Reuse the footer's exact ring, mark and wordmark at smaller header sizes. */
export function BrandLogo({
  size = 155,
  ariaLabel = he.footer.logoAlt,
}: BrandLogoProps): React.JSX.Element {
  return (
    <Link
      href="/"
      aria-label={ariaLabel}
      className="block shrink-0 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span
        className="relative block shrink-0 rounded-full bg-white"
        style={{ width: size, height: size }}
        aria-label={ariaLabel}
        role="img"
      >
        <span
          className="absolute left-0 top-0 block size-[155px] origin-top-left"
          style={{ transform: `scale(${size / 155})` }}
        >
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full"
            viewBox="0 0 155 155"
            fill="none"
          >
            <circle
              cx="77.5"
              cy="77.5"
              r="73.5"
              stroke="#e0e0e0"
              strokeWidth="8"
              strokeDasharray="3 3"
            />
          </svg>
          <Image
            src="/landing/footer-logo-m.svg"
            alt=""
            aria-hidden="true"
            width={106}
            height={99}
            className="absolute left-[19.63px] top-[30.77px] h-[98.45px] w-[105.66px]"
          />
          <span className="font-kaushan absolute left-[81.46px] top-[22.39px] text-[22.35px] leading-normal text-primary">
            {he.footer.logoText}
          </span>
        </span>
      </span>
    </Link>
  )
}
