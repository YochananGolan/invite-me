'use client'

import Image from 'next/image'
import { GuestSelectionCheckbox } from './guest-selection-checkbox'
import { Spinner } from '@/components/base/spinner'
import { guestMeals, guestName } from '@/domain/guest-list'
import { getGuestStatusBucket, getRsvpStatusLabel } from '@/domain/rsvpLabels'
import type { GuestRow } from '@/services/guests/guest-row'
import { RsvpStatus } from '@/services/shared/contract-constants'
import { he } from '@/i18n/he'

const t = he.guestList
interface GuestRowsProps {
  guests: GuestRow[]
  deletingIds: Set<string>
  selectedIds: Set<string>
  onSelect: (id: string, isSelected: boolean) => void
  onSelectAll: (isSelected: boolean) => void
  onRemove: (guest: GuestRow) => void
  onNotes: (guest: GuestRow) => void
  onEdit: (guest: GuestRow) => void
  canSelect?: boolean
  isSending?: boolean
  isSelectable?: (guest: GuestRow) => boolean
  isReadOnly?: boolean
}

function Status({
  guest,
  isMobile = false,
}: {
  guest: GuestRow
  isMobile?: boolean
}): React.JSX.Element {
  return (
    <span
      className={`inline-flex w-[22px] items-center justify-center align-middle ${isMobile ? 'h-[22px]' : 'h-7'}`}
    >
      <Image
        src={`/guests/list/${getGuestStatusBucket(guest.status)}${isMobile && getGuestStatusBucket(guest.status) === RsvpStatus.Pending ? '-mobile' : ''}.svg`}
        alt={getRsvpStatusLabel(guest.status)}
        width={22}
        height={22}
      />
    </span>
  )
}

function Notes({
  guest,
  onNotes,
  isMobile = false,
}: {
  guest: GuestRow
  onNotes: (guest: GuestRow) => void
  isMobile?: boolean
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={() => onNotes(guest)}
      disabled={!guest.allergy_note?.trim() && !guest.notes?.trim()}
      aria-label={`${t.notes}: ${guestName(guest)}`}
      className="inline-flex min-h-7 cursor-pointer items-center gap-[5px] align-middle text-primary disabled:cursor-default disabled:opacity-50 focus-visible:outline-2"
    >
      <span
        aria-hidden="true"
        className="relative inline-flex size-[22px] items-center justify-center"
      >
        <span className="flex size-5 items-center justify-center rounded-full border border-primary">
          <Image src="/guests/list/info.svg" alt="" width={1.9989} height={9.99086} />
        </span>
      </span>
      {isMobile && <span>{t.notes}</span>}
    </button>
  )
}

function Remove({
  guest,
  isDeleting,
  onRemove,
  isMobile = false,
}: {
  guest: GuestRow
  isDeleting: boolean
  onRemove: (guest: GuestRow) => void
  isMobile?: boolean
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={`${he.guestCreation.remove}: ${guestName(guest)}`}
      disabled={isDeleting}
      aria-busy={isDeleting}
      onClick={() => onRemove(guest)}
      className="inline-flex min-h-7 cursor-pointer items-center gap-[5px] align-middle text-primary disabled:cursor-wait disabled:opacity-50 focus-visible:outline-2"
    >
      {isDeleting ? (
        <Spinner label={he.guestCreation.removing} className="size-[19px]" />
      ) : (
        <Image src="/guests/delete.svg" alt="" width={18} height={19} />
      )}
      {isMobile && <span>{he.guestCreation.deleteColumn}</span>}
    </button>
  )
}

export function GuestListRows(props: GuestRowsProps): React.JSX.Element {
  const {
    guests,
    deletingIds,
    selectedIds,
    onSelect,
    onSelectAll,
    onRemove,
    onNotes,
    onEdit,
    canSelect = false,
    isSending = false,
    isReadOnly = false,
    isSelectable = () => true,
  } = props
  const mealLabels = [t.vegetarian, t.glatt, t.celiac, t.allergy]
  if (isReadOnly)
    return (
      <div className="overflow-x-auto">
        <table className="guest-list-table w-full min-w-[950px] border-collapse text-right text-[16px]">
          <caption className="sr-only">{he.pages.guests}</caption>
          <thead>
            <tr>
              {[
                t.name,
                t.table,
                t.phone,
                t.adults,
                t.children,
                t.total,
                ...mealLabels,
                t.notes,
                t.arrival,
              ].map((label) => (
                <th scope="col" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {guests.map((guest) => (
              <tr key={guest.id}>
                <td>
                  <bdi>{guestName(guest)}</bdi>
                </td>
                <td>{guest.table_number || t.missing}</td>
                <td>
                  <bdi dir="ltr">{guest.phone}</bdi>
                </td>
                <td>{guest.adults ?? 0}</td>
                <td>{guest.children ?? 0}</td>
                <td>{(guest.adults ?? 0) + (guest.children ?? 0)}</td>
                {guestMeals(guest).map((count, index) => (
                  <td key={index}>{count}</td>
                ))}
                <td>
                  <span className="whitespace-pre-wrap text-sm" dir="auto">
                    {[guest.notes, guest.allergy_note].filter(Boolean).join('\n')}
                  </span>
                </td>
                <td>
                  <Status guest={guest} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  const labels = [
    t.table,
    t.phone,
    t.adults,
    t.children,
    t.total,
    ...mealLabels,
    t.notes,
    t.arrival,
    he.guestCreation.deleteColumn,
  ]
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="guest-list-table w-full border-collapse text-right text-[16px]">
          <caption className="sr-only">{he.pages.guests}</caption>
          <colgroup>
            <col />
            <col style={{ width: 85 }} />
            <col style={{ width: 150 }} />
            {[59, 53, 51, 61, 51, 75, 69, 58, 51, 45].map((width, index) => (
              <col key={index} style={{ width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">
                <div className="flex items-center gap-[10px]">
                  {canSelect && (
                    <GuestSelectionCheckbox
                      checked={
                        guests.some(isSelectable) &&
                        guests.filter(isSelectable).every((g) => selectedIds.has(g.id))
                      }
                      onCheckedChange={onSelectAll}
                      isDisabled={isSending || !guests.some(isSelectable)}
                      label={t.selectAll}
                    />
                  )}
                  {t.name}
                </div>
              </th>
              {labels.map((label) => (
                <th scope="col" key={label}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {guests.map((guest) => (
              <tr key={guest.id}>
                <td>
                  <div className="flex items-center gap-[10px]">
                    {canSelect && (
                      <GuestSelectionCheckbox
                        checked={selectedIds.has(guest.id)}
                        onCheckedChange={(checked) => onSelect(guest.id, checked)}
                        isDisabled={isSending || !isSelectable(guest)}
                        label={`${t.selectGuest}: ${guestName(guest)}`}
                      />
                    )}
                    <button
                      type="button"
                      disabled={deletingIds.has(guest.id)}
                      onClick={() => onEdit(guest)}
                      aria-label={`${he.guestCreation.edit}: ${guestName(guest)}`}
                      className="cursor-pointer text-start text-primary hover:underline focus-visible:outline-2 disabled:cursor-wait"
                    >
                      <bdi>{guestName(guest)}</bdi>
                    </button>
                  </div>
                </td>
                <td>
                  <bdi>{guest.table_number || t.missing}</bdi>
                </td>
                <td>
                  <bdi dir="ltr">{guest.phone || t.missing}</bdi>
                </td>
                <td>{guest.adults ?? 0}</td>
                <td>{guest.children ?? 0}</td>
                <td>{(guest.adults ?? 0) + (guest.children ?? 0)}</td>
                {guestMeals(guest).map((count, index) => (
                  <td key={index}>{count}</td>
                ))}
                <td>
                  <Notes guest={guest} onNotes={onNotes} />
                </td>
                <td>
                  <Status guest={guest} />
                </td>
                <td>
                  <Remove
                    guest={guest}
                    isDeleting={deletingIds.has(guest.id)}
                    onRemove={onRemove}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul
        className="guest-list-cards flex flex-col gap-[15px] md:hidden"
        aria-label={he.pages.guests}
      >
        {guests.map((guest) => (
          <li key={guest.id} className="pt-[10px]">
            <dl className="grid grid-cols-[minmax(0,114px)_minmax(0,92px)_minmax(0,61px)] justify-between gap-2 pb-[13px]">
              {[
                [
                  t.name,
                  <div key="name" className="flex items-start gap-2">
                    {canSelect && (
                      <GuestSelectionCheckbox
                        checked={selectedIds.has(guest.id)}
                        onCheckedChange={(checked) => onSelect(guest.id, checked)}
                        isDisabled={isSending || !isSelectable(guest)}
                        label={`${t.selectGuest}: ${guestName(guest)}`}
                      />
                    )}
                    <button
                      key="edit"
                      type="button"
                      disabled={deletingIds.has(guest.id)}
                      onClick={() => onEdit(guest)}
                      aria-label={`${he.guestCreation.edit}: ${guestName(guest)}`}
                      className="cursor-pointer text-start text-primary hover:underline focus-visible:outline-2 disabled:cursor-wait"
                    >
                      <bdi>{guestName(guest)}</bdi>
                    </button>
                  </div>,
                ],
                [
                  t.phone,
                  <bdi key="phone" dir="ltr">
                    {guest.phone || t.missing}
                  </bdi>,
                ],
                [t.table, guest.table_number || t.missing],
              ].map(([label, value]) => (
                <div key={String(label)}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <dl className="flex items-start justify-between border-b border-[#e0e0e0] pb-[10px]">
              <div>
                <dt>{t.arrival}</dt>
                <dd>
                  <Status guest={guest} isMobile />
                </dd>
              </div>
              {[
                [t.adults, guest.adults ?? 0],
                [t.children, guest.children ?? 0],
                [t.total, (guest.adults ?? 0) + (guest.children ?? 0)],
              ].map(([label, count]) => (
                <div key={label} className={label === t.total ? 'w-[63px]' : undefined}>
                  <dt>{label}</dt>
                  <dd>{count}</dd>
                </div>
              ))}
            </dl>
            <dl className="flex items-start justify-between border-b-2 border-danger pt-[13px] pb-[10px]">
              {[...guestMeals(guest), (guest.vegan_adults ?? 0) + (guest.vegan_children ?? 0)].map(
                (count, index) => (
                  <div key={index}>
                    <dt>{[...mealLabels, t.vegan][index]}</dt>
                    <dd>{count}</dd>
                  </div>
                ),
              )}
            </dl>
            <div className="flex items-center justify-between border-b border-[#e0e0e0] py-[4px] text-[14px]">
              <Notes guest={guest} onNotes={onNotes} isMobile />
              <Remove
                guest={guest}
                isDeleting={deletingIds.has(guest.id)}
                onRemove={onRemove}
                isMobile
              />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
