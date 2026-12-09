'use client'

import { useEffect, useRef, useState } from 'react'
import { Checkbox } from '@/components/base/checkbox'
import { he } from '@/i18n/he'

export interface TableSummary {
  table_number: string
  adults: number
  children: number
  total: number
}

export function DashboardTables({
  tables,
  tableCount,
}: {
  tables: TableSummary[]
  tableCount: number
}): React.JSX.Element {
  const [isFreeOnly, setIsFreeOnly] = useState(false)
  const [columns, setColumns] = useState(30)
  const gridRef = useRef<HTMLUListElement>(null)
  const t = he.dashboard
  const allTables = tables
  const visible = isFreeOnly ? allTables.filter((table) => table.total === 0) : allTables
  const hasVisibleTables = visible.length > 0
  useEffect(() => {
    const grid = gridRef.current
    if (!hasVisibleTables || !grid || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        const availableColumns = Math.floor((entry.contentRect.width - 89) / 54)
        setColumns(Math.max(1, Math.min(30, availableColumns)))
      }
    })
    observer.observe(grid)
    return () => observer.disconnect()
  }, [hasVisibleTables])
  return (
    <section className="dashboard-card dashboard-tables" aria-label={t.tables}>
      <div className="dashboard-table-heading">
        <h2 className="dashboard-heading">{t.tables}</h2>
        {tableCount > 0 && (
          <Checkbox
            checked={isFreeOnly}
            onCheckedChange={setIsFreeOnly}
            label={t.freeTables}
            className="hidden md:inline-flex [&>span]:text-sm"
          />
        )}
      </div>
      {visible.length === 0 ? (
        <p role="status" className="py-5 text-sm">
          {isFreeOnly ? t.noFreeTables : t.noTables}
        </p>
      ) : (
        <>
          <div className="dashboard-mobile-table-head" aria-hidden="true">
            <span>{t.tableNumber}</span>
            <span>{t.adults}</span>
            <span>{t.children}</span>
            <span>{t.total}</span>
          </div>
          <ul
            ref={gridRef}
            className="dashboard-table-grid"
            style={{ '--table-columns': columns } as React.CSSProperties}
            aria-label={t.tables}
          >
            {visible.map((table, index) => (
              <li
                key={table.table_number}
                className="dashboard-table-cell"
                data-row-start={index % columns === 0}
                style={{ '--table-column': (index % columns) + 2 } as React.CSSProperties}
              >
                {index % columns === 0 && (
                  <div className="dashboard-table-labels" aria-hidden="true">
                    <span>{t.tableNumber}</span>
                    <span>{t.adults}</span>
                    <span>{t.children}</span>
                    <span>{t.total}</span>
                  </div>
                )}
                <div className="dashboard-table-pill">
                  <span
                    className="dashboard-table-number"
                    data-empty={table.total === 0}
                    data-partial={table.total > 0 && table.total < 10}
                    aria-label={t.tableNumber}
                  >
                    {table.table_number === 'ללא שולחן' ? t.noTable : table.table_number}
                  </span>
                  <span aria-label={t.adults}>{table.adults}</span>
                  <span aria-label={t.children}>{table.children}</span>
                  <span aria-label={t.total}>{table.total}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
