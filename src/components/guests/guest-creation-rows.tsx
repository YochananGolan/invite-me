import Image from 'next/image'
import { Spinner } from '@/components/base/spinner'
import { he } from '@/i18n/he'
import type { GuestRow } from '@/services/guests/guest-row'

interface GuestCreationRowsProps {
  guests: GuestRow[]
  deletingIds: Set<string>
  onRemove: (guestId: string) => void
}

const t = he.guestCreation

export function GuestCreationRows({
  guests,
  deletingIds,
  onRemove,
}: GuestCreationRowsProps): React.JSX.Element {
  const removeButton = (guest: GuestRow): React.JSX.Element => (
    <button
      type="button"
      aria-label={`${t.remove}: ${[guest.first_name, guest.last_name].filter(Boolean).join(' ')}`}
      aria-busy={deletingIds.has(guest.id)}
      disabled={deletingIds.has(guest.id)}
      onClick={() => onRemove(guest.id)}
      className="inline-flex h-[19px] w-[18px] cursor-pointer items-center justify-center align-middle text-primary focus-visible:outline-2 disabled:cursor-wait"
    >
      {deletingIds.has(guest.id) ? (
        <Spinner label={t.removing} className="size-[18px]" />
      ) : (
        <Image src="/guests/delete.svg" alt="" width={18} height={19} />
      )}
    </button>
  )

  return (
    <div className="min-w-0 md:pt-[12px]">
      <table className="hidden w-full table-fixed border-collapse text-right text-[20px] leading-normal text-black md:table">
        <colgroup>
          <col className="w-[32.5%]" />
          <col className="w-[32.5%]" />
          <col />
          <col className="w-[60px]" />
        </colgroup>
        <thead>
          <tr className="h-10 border-b border-neutral-600 [&>th]:font-medium">
            <th>{t.name}</th>
            <th>{t.phoneShort}</th>
            <th>{t.table}</th>
            <th className="text-center">{t.deleteColumn}</th>
          </tr>
        </thead>
        <tbody>
          {guests.map((guest) => (
            <tr key={guest.id} className="h-[50px] border-b border-neutral-300">
              <td className="break-words pe-2">
                {[guest.first_name, guest.last_name].filter(Boolean).join(' ')}
              </td>
              <td>
                <bdi dir="ltr">{guest.phone}</bdi>
              </td>
              <td>{guest.table_number || he.guestList.missing}</td>
              <td className="text-center">{removeButton(guest)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="divide-y divide-[#e0e0e0] border-b border-[#e0e0e0] md:hidden">
        {guests.map((guest) => (
          <li
            key={guest.id}
            className="grid grid-cols-[minmax(0,1fr)_92px_60px_18px] items-start gap-[15.333px] py-[10px] text-right text-base leading-none text-black"
          >
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[14px]">{t.name}</span>
              <span className="truncate">
                {[guest.first_name, guest.last_name].filter(Boolean).join(' ')}
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-[14px]">{t.phoneShort}</span>
              <span>
                <bdi dir="ltr" className="block whitespace-nowrap">
                  {guest.phone}
                </bdi>
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="whitespace-nowrap text-[14px]">{t.table}</span>
              <span>{guest.table_number || he.guestList.missing}</span>
            </div>
            {removeButton(guest)}
          </li>
        ))}
      </ul>
    </div>
  )
}
