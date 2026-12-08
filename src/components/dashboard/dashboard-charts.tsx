import { he } from '@/i18n/he'

export interface ChartValue {
  label: string
  mobileLabel?: string
  value: number
  color: string
  desktopLegendColor?: string
}

// Approved donut geometry: Figma 890:10438 / 890:10439.
const RING_STROKE_WIDTH = 80 * (1 - 0.719302773475647)
const RING_RADIUS = 80 - RING_STROKE_WIDTH / 2

export function DashboardChart({
  title,
  mobileTitleLines,
  total,
  values,
}: {
  title: string
  mobileTitleLines?: readonly string[]
  total: number
  values: ChartValue[]
}): React.JSX.Element {
  const sum = values.reduce((count, item) => count + item.value, 0)
  let offset = 0
  return (
    <section className="dashboard-card dashboard-chart" aria-label={title}>
      <h2 className="dashboard-heading">
        {mobileTitleLines ? (
          <>
            <span className="dashboard-chart-mobile-title block md:hidden">
              {mobileTitleLines.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>
            <span className="hidden md:inline">{title}</span>
          </>
        ) : (
          title
        )}
      </h2>
      <div className="dashboard-chart-body">
        <svg
          viewBox="0 0 160 160"
          className="dashboard-ring"
          role="img"
          aria-label={`${title}: ${total}`}
        >
          <circle
            cx="80"
            cy="80"
            r={RING_RADIUS}
            fill="none"
            stroke="#e0e0e0"
            strokeWidth={RING_STROKE_WIDTH}
          />
          {values.map((item) => {
            const length = sum ? (item.value / sum) * 100 : 0
            const start = offset
            offset += length
            return (
              <circle
                key={item.label}
                cx="80"
                cy="80"
                r={RING_RADIUS}
                pathLength="100"
                fill="none"
                stroke={item.color}
                strokeWidth={RING_STROKE_WIDTH}
                strokeDasharray={`${length} ${100 - length}`}
                strokeDashoffset={-start}
                transform="rotate(-90 80 80)"
              />
            )
          })}
          <text
            x="80"
            y="80"
            textAnchor="middle"
            dominantBaseline="central"
            className="dashboard-ring-value fill-black font-light"
          >
            {total}
          </text>
        </svg>
        <dl className="dashboard-legend">
          {values.map((item) => (
            <div
              key={item.label}
              style={
                {
                  '--legend-color': item.color,
                  '--desktop-legend-color': item.desktopLegendColor ?? item.color,
                } as React.CSSProperties
              }
            >
              <dt data-compact={Boolean(item.mobileLabel)}>
                {item.mobileLabel ? (
                  <>
                    <span className="md:hidden">{item.mobileLabel}:</span>
                    <span className="hidden md:inline">{item.label}:</span>
                  </>
                ) : (
                  `${item.label}:`
                )}
              </dt>
              <dd dir="ltr">{item.value}</dd>
            </div>
          ))}
          <div
            className="dashboard-legend-total"
            style={{ '--legend-color': '#000' } as React.CSSProperties}
          >
            <dt>{he.dashboard.total}:</dt>
            <dd dir="ltr">{total}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
