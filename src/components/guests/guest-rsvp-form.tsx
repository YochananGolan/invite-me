'use client'
import { useRef, useState } from 'react'
import Image from 'next/image'
import { Button } from '@/components/base/button'
import { TextField } from '@/components/base/text-field'
import { he } from '@/i18n/he'
import { RsvpCounter } from './rsvp-counter'
import {
  initialRsvpCounts,
  rsvpSubmission,
  MAX_RSVP_NOTES_LENGTH,
  MAX_RSVP_ALLERGIES,
  MAX_RSVP_ALLERGY_TEXT_LENGTH,
  initialRsvpAllergies,
  rsvpAllergyCounts,
  rsvpValidationIssue,
  type RsvpValidationIssue,
  type RsvpCounts,
  type RsvpCountField,
  type RsvpAllergy,
} from '@/domain/guest-rsvp'
import type { GetGuestRsvpResponse } from '@/services/guests/guest-rsvp-response'
import type { SubmitGuestRsvpRequest } from '@/services/guests/guest-rsvp-request'

const t = he.rsvp
export function RsvpChoice({
  label,
  isDecline = false,
  disabled = false,
  onClick,
}: {
  label: string
  isDecline?: boolean
  disabled?: boolean
  onClick?: () => void
}): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-[30px] min-w-0 flex-1 cursor-pointer items-center justify-between rounded-full border border-primary bg-white px-[13px] text-[14px] text-primary disabled:cursor-wait disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <Image
        src={isDecline ? '/rsvp/decline.svg' : '/rsvp/approve.svg'}
        alt=""
        width={15}
        height={isDecline ? 15 : 9.828}
      />
      <span className="flex-1">{label}</span>
    </button>
  )
}

export function GuestRsvpForm({
  data,
  isSubmitting,
  onSubmit,
}: {
  data: GetGuestRsvpResponse
  isSubmitting: boolean
  onSubmit: (request: SubmitGuestRsvpRequest) => Promise<void>
}): React.JSX.Element {
  const [counts, setCounts] = useState(() => initialRsvpCounts(data.guest))
  const [allergies, setAllergies] = useState<RsvpAllergy[]>(() =>
    initialRsvpAllergies(data.guest, counts),
  )
  const [validationIssue, setValidationIssue] = useState<RsvpValidationIssue | null>(null)
  const [notes, setNotes] = useState(() =>
    typeof data.guest.notes === 'string' ? data.guest.notes : '',
  )
  const nextId = useRef(0)
  const updateCount = (field: RsvpCountField, value: number): void =>
    setCounts((current) => ({ ...current, [field]: value }))
  const effectiveCounts: RsvpCounts = {
    ...counts,
    ...rsvpAllergyCounts(allergies),
  }
  const submit = (): void => {
    if (isSubmitting) return
    const issue = rsvpValidationIssue(effectiveCounts, allergies, notes)
    setValidationIssue(issue)
    if (issue) return
    void onSubmit(
      rsvpSubmission(data.guest.event_id, data.guest.id, effectiveCounts, allergies, true, notes),
    )
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      className="space-y-[30px] pb-6"
    >
      <div className="flex flex-col items-center gap-[5px]">
        <h1 className="font-assistant text-center text-[16px] font-semibold leading-[18px] text-danger">
          {t.detailsTitle}
          <br />
          {t.detailsHint}
        </h1>
        <Image src="/rsvp/notes-heading-underline.svg" alt="" width={30} height={1} />
      </div>
      <fieldset disabled={isSubmitting} className="space-y-[30px]">
        <legend className="sr-only">{t.detailsHint}</legend>
        <div className="flex justify-between px-3">
          <RsvpCounter
            label={t.adults}
            value={counts.adults}
            onChange={(v) => updateCount('adults', v)}
          />
          <RsvpCounter
            label={t.children}
            value={counts.children}
            onChange={(v) => updateCount('children', v)}
          />
        </div>
        <div className="flex flex-col items-center gap-[5px]">
          <h2 className="font-assistant text-center text-[16px] font-semibold">{t.meals}</h2>
          <Image src="/rsvp/notes-heading-underline.svg" alt="" width={30} height={1} />
        </div>
        {(
          [
            { key: 'veg', label: t.vegetarian },
            { key: 'vegan', label: t.vegan },
            { key: 'glatt', label: t.glatt },
            { key: 'celiac', label: t.celiac },
          ] as const
        ).map((category) => (
          <div key={category.key} className="flex justify-between px-3">
            {(['adults', 'children'] as const).map((group) => (
              <RsvpCounter
                key={group}
                label={`${category.label} ${group === 'adults' ? t.adultGroup : t.childGroup}`}
                value={counts[`${category.key}_${group}`]}
                onChange={(v) => updateCount(`${category.key}_${group}`, v)}
              />
            ))}
          </div>
        ))}
        <h2 className="font-assistant mx-auto w-fit border-b border-primary pb-1 text-center text-[16px] font-semibold">
          {t.allergies}
        </h2>
        <p className="text-center text-sm text-neutral-600">{t.allergyGroupingHint}</p>
        {allergies.map((allergy, index) => (
          <div key={allergy.id} className="space-y-2">
            <div className="flex items-end justify-between gap-3">
              <label className="min-w-0 flex-1 text-[14px] text-neutral-600">
                {t.allergyDescription} {index + 1}
                <input
                  maxLength={MAX_RSVP_ALLERGY_TEXT_LENGTH}
                  value={allergy.note}
                  placeholder={t.allergyPlaceholder}
                  onChange={(e) =>
                    setAllergies((current) =>
                      current.map((a) =>
                        a.id === allergy.id ? { ...a, note: e.target.value } : a,
                      ),
                    )
                  }
                  className="w-full border-b border-neutral-300 bg-transparent py-2 text-black outline-primary placeholder:text-black placeholder:opacity-100"
                />
              </label>
              {(['adults', 'children'] as const).map((group) => (
                <div key={group} className="w-[70px] [&>div]:w-full">
                  <RsvpCounter
                    label={group === 'adults' ? t.adultGroup : t.childGroup}
                    value={allergy[group]}
                    onChange={(v) =>
                      setAllergies((current) =>
                        current.map((a) => (a.id === allergy.id ? { ...a, [group]: v } : a)),
                      )
                    }
                  />
                </div>
              ))}
            </div>
            {index > 0 && (
              <button
                type="button"
                onClick={() =>
                  setAllergies((current) => current.filter((a) => a.id !== allergy.id))
                }
                className="cursor-pointer text-sm text-primary underline"
              >
                {t.removeAllergy} {index + 1}
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          disabled={allergies.length >= MAX_RSVP_ALLERGIES}
          onClick={() => {
            nextId.current += 1
            setAllergies((current) => [
              ...current,
              { id: `allergy-${nextId.current}`, note: '', adults: 0, children: 0 },
            ])
          }}
          className="block w-full cursor-pointer text-center text-[14px] text-primary disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t.addAllergy}
        </button>
        <div className="flex flex-col items-center gap-6">
          <div className="flex flex-col items-center gap-[5px]">
            <h2 className="font-assistant text-center text-[16px] font-semibold">{t.notes}</h2>
            <Image src="/rsvp/notes-heading-underline.svg" alt="" width={30} height={1} />
          </div>
          <div className="w-[280px] max-w-full focus-within:ring-2 focus-within:ring-primary/30 focus-within:ring-offset-4">
            <TextField
              ariaLabel={t.notes}
              placeholder={t.notesPlaceholder}
              value={notes}
              onValueChange={setNotes}
              maxLength={MAX_RSVP_NOTES_LENGTH}
              className="[&>div]:border-0 [&>div]:pb-3 [&_input]:leading-4 [&_input]:placeholder:text-black"
            />
            <Image src="/rsvp/notes-underline.svg" alt="" width={280} height={1} />
          </div>
        </div>
      </fieldset>
      {validationIssue && (
        <p role="alert" className="text-sm text-danger">
          {t.validationErrors[validationIssue]}
        </p>
      )}
      <Button
        type="submit"
        variant="outline"
        isBlock
        isDisabled={isSubmitting}
        className="h-[30px] py-0 text-[14px]"
      >
        {isSubmitting ? t.saving : t.submit}
      </Button>
    </form>
  )
}
