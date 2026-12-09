import { he } from '@/i18n/he'

interface HeroArtworkProps {
  className: string
  idPrefix: string
}

// The original hand outline is the only subtraction from the circular badge.
const HAND_CUTOUT =
  'M0 184.388H1.84668L3.5 183C4.00002 182.5 6.20002 181.9 9 181.5C12.5 181 14 180 16 179C17.6 178.2 20.3333 175.5 21 174.5V173C21.8333 172.5 23.8 171.3 25 170.5C26.5 169.5 28 167.5 27.5 166C27.1 164.8 24.6667 164.5 23.5 164.5C24.3333 164 26 162.7 26 161.5C26 160 23.5 159 21.5 158C19.9 157.2 13.8333 156.667 11 156.5C10.6667 156.333 10.5 155.9 12.5 155.5C14.5 155.1 15 153.333 15 152.5C15.1667 152 14.9 150.6 12.5 149C10.1 147.4 6.83333 147.333 5.5 147.5H0.561523H0Z'

/** All artwork scales in one coordinate system; only the photograph is clipped. */
export function HeroArtwork({ className, idPrefix }: HeroArtworkProps): React.JSX.Element {
  const backgroundId = `${idPrefix}-background`
  const silhouetteId = `${idPrefix}-silhouette`
  const photoId = `${idPrefix}-photo`
  const handId = `${idPrefix}-hand`
  const originalBadgeId = `${idPrefix}-original-badge`
  const handPhotoId = `${idPrefix}-hand-photo`
  const photo = {
    href: '/landing/hero-couple-original.png',
    x: -207.0082,
    y: -108.0412,
    width: 1067.9856,
    height: 596.087,
    preserveAspectRatio: 'none',
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={636}
      height={474}
      viewBox="0 0 636 474"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      role="img"
      aria-label={he.hero.imageAlt}
      focusable="false"
      overflow="visible"
    >
      <defs>
        <linearGradient
          id={backgroundId}
          x1={0}
          y1={0}
          x2={0}
          y2={474}
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#ffdeea" />
          <stop offset={1} stopColor="#dd2c26" />
        </linearGradient>
        <clipPath id={silhouetteId}>
          <path d="M0 0H636V156A318 318 0 0 1 0 156Z" />
        </clipPath>
        <clipPath id={photoId}>
          <rect x={50} y={30} width={537} height={458} />
        </clipPath>
        {/* The PNG already contains an old white badge; hide it before drawing ours. */}
        <mask
          id={originalBadgeId}
          maskUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={636}
          height={488}
          style={{ maskType: 'luminance' }}
        >
          <rect width={636} height={488} fill="white" />
          <circle cx={430} cy={190} r={164} fill="black" />
        </mask>
        <clipPath id={handPhotoId}>
          <path d={HAND_CUTOUT} transform="translate(267 34)" />
        </clipPath>
        <mask
          id={handId}
          maskUnits="userSpaceOnUse"
          x={-16}
          y={-16}
          width={352}
          height={352}
          style={{ maskType: 'luminance' }}
        >
          <rect x={-16} y={-16} width={352} height={352} fill="white" />
          <path d={HAND_CUTOUT} fill="black" />
        </mask>
      </defs>

      <g clipPath={`url(#${silhouetteId})`}>
        <rect width={636} height={474} fill={`url(#${backgroundId})`} />
        <g clipPath={`url(#${photoId})`}>
          <image {...photo} mask={`url(#${originalBadgeId})`} />
        </g>
        {/* Restore fingers removed together with the source photograph's badge. */}
        <g clipPath={`url(#${handPhotoId})`}>
          <image {...photo} />
        </g>
      </g>

      {/* The badge is outside both photo clips, with room around its full contour. */}
      <g transform="translate(267 34)">
        <circle cx={160} cy={160} r={160} fill="white" mask={`url(#${handId})`} />
      </g>
      <image href="/landing/hero-mark.svg" x={307.5} y={97.55} width={218.139} height={203.243} />
      <text
        x={435.15}
        y={126.4}
        fontSize={46.141}
        fill="#006ea4"
        className="font-kaushan"
        direction="ltr"
      >
        meet
      </text>
    </svg>
  )
}
