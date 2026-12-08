'use client'

import { createContext, useContext, useState } from 'react'
import dayjs from 'dayjs'

import * as DialogPrimitive from '@radix-ui/react-dialog'

import { Select } from '@/components/base/select'
import { TextField } from '@/components/base/text-field'
import type { EventDetails, EventDraft } from '@/domain/event-draft'
import {
  EVENT_DETAILS_MAX_LENGTH,
  getEventDetailsErrors,
  type EventDetailsErrors,
} from '@/domain/event-details-validation'
import type { EventType } from '@/domain/event-types'
import { he } from '@/i18n/he'
import { getAvailableTimeOptions, isTimeOptionAvailable } from '@/lib/time-options'
import { EventDatePicker } from './event-date-picker'

interface EventDetailsDialogProps {
  draft: EventDraft | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDraftChange: (draft: EventDraft) => void
  onSubmit: (draft: EventDraft) => void
  isSubmitting?: boolean
  submitError?: string
}

const EVENT_DETAILS_TITLES: Partial<Record<EventType, string>> = {
  חתונה: he.eventDetails.wedding.title,
  חינה: he.eventDetails.hina.title,
  'מסיבת אירוסין': he.eventDetails.engagement.title,
  'בר מצווה': he.eventDetails.barMitzvah.title,
  'בת מצווה': he.eventDetails.batMitzvah.title,
  ברית: he.eventDetails.brit.title,
  בריתה: he.eventDetails.brita.title,
  'יום הולדת': he.eventDetails.birthday.title,
  'אירוע עסקי': he.eventDetails.business.title,
  'הפרשת חלה': he.eventDetails.challah.title,
}

const ValidationContext = createContext<EventDetailsErrors>({})
const SavedEventContext = createContext(false)

interface EventDetailsFieldProps {
  field: keyof EventDetails
  label: string
  value: string
  onValueChange: (field: keyof EventDetails, value: string) => void
}

function EventDetailsField({
  field,
  label,
  value,
  onValueChange,
}: EventDetailsFieldProps): React.JSX.Element {
  const error = useContext(ValidationContext)[field]
  const hasError = Boolean(error)
  return (
    <TextField
      ariaLabel={label}
      className="relative h-[43px] min-w-0 justify-end gap-0 [&>label]:absolute [&>label]:inset-x-0 [&>label]:top-0 [&>label]:leading-[14px] [&_input]:h-4 [&_input]:p-0 [&_input]:leading-4 max-md:[&_input::placeholder]:text-sm"
      hasError={hasError}
      message={
        error === 'required'
          ? he.eventDetails.requiredField
          : error === 'tooLong'
            ? he.eventDetails.maxLength
            : error === 'positiveInteger'
              ? he.eventDetails.positiveTableCount
              : undefined
      }
      maxLength={EVENT_DETAILS_MAX_LENGTH}
      label={value ? label : ''}
      placeholder={label}
      type="text"
      value={value}
      onValueChange={(nextValue) => onValueChange(field, nextValue)}
    />
  )
}

function EventDetailsDateField({
  field,
  label,
  value,
  onValueChange,
}: EventDetailsFieldProps): React.JSX.Element {
  const inputId = `event-details-${field}`
  const isSavedEvent = useContext(SavedEventContext)

  return (
    <div className="relative min-w-0">
      {isSavedEvent && value && (
        <span className="absolute inset-x-0 top-0 text-right text-sm leading-[14px] text-neutral-600">
          {label}
        </span>
      )}
      <EventDatePicker
        id={inputId}
        label={label}
        value={value}
        displayValue={isSavedEvent && value ? dayjs(value).format('DD/MM/YYYY') : undefined}
        onValueChange={(nextValue) => onValueChange(field, nextValue)}
      />
    </div>
  )
}

function EventDetailsTimeField({
  field,
  label,
  value,
  date,
  onValueChange,
}: EventDetailsFieldProps & { date: string }): React.JSX.Element {
  const isSavedEvent = useContext(SavedEventContext)
  return (
    <Select
      ariaLabel={label}
      className={`relative h-[43px] min-w-0 justify-end gap-0 max-md:[&>button[data-placeholder]>span:first-child]:text-sm max-md:[&>button[data-placeholder]>span:first-child]:whitespace-nowrap ${isSavedEvent ? '[&>label]:absolute [&>label]:inset-x-0 [&>label]:top-0 [&>label]:leading-[14px] [&>button]:h-[25px] [&>button>span:first-child]:leading-4' : ''}`}
      label={isSavedEvent && value ? label : ''}
      iconClassName="text-primary"
      value={value}
      placeholder={label}
      options={getAvailableTimeOptions(date)}
      side="top"
      onValueChange={(nextValue) => onValueChange(field, String(nextValue))}
    />
  )
}

function updateEventDetails(
  details: EventDetails,
  field: keyof EventDetails,
  value: string,
): EventDetails {
  const nextDetails = { ...details, [field]: value }
  if (field === 'date') {
    if (!isTimeOptionAvailable(value, nextDetails.time)) nextDetails.time = ''
    if (!isTimeOptionAvailable(value, nextDetails.chuppahTime)) nextDetails.chuppahTime = ''
  }
  return nextDetails
}

interface CoupleDetailsFormProps extends Pick<EventDetailsDialogProps, 'draft' | 'onDraftChange'> {
  hasParentNames: boolean
  hasChuppahTime: boolean
}

interface EventVenueFieldsProps {
  details: EventDetails
  hasChuppahTime?: boolean
  onValueChange: (field: keyof EventDetails, value: string) => void
}

function EventVenueFields({
  details,
  hasChuppahTime = false,
  onValueChange,
}: EventVenueFieldsProps): React.JSX.Element {
  const fields = he.eventDetails.wedding.fields

  return (
    <>
      <div
        className={`grid gap-2.5 md:gap-6 ${hasChuppahTime ? 'grid-cols-[minmax(0,1.13fr)_minmax(0,1fr)_minmax(0,0.97fr)] md:grid-cols-3' : 'grid-cols-2'}`}
      >
        <EventDetailsDateField
          field="date"
          label={fields.date}
          value={details.date}
          onValueChange={onValueChange}
        />
        <EventDetailsTimeField
          field="time"
          label={fields.time}
          value={details.time}
          date={details.date}
          onValueChange={onValueChange}
        />
        {hasChuppahTime ? (
          <EventDetailsTimeField
            field="chuppahTime"
            label={fields.chuppahTime}
            value={details.chuppahTime}
            date={details.date}
            onValueChange={onValueChange}
          />
        ) : null}
      </div>
      <div className="event-venue-table-row">
        <EventDetailsField
          field="hallName"
          label={fields.hallName}
          value={details.hallName}
          onValueChange={onValueChange}
        />
      </div>
      <EventDetailsField
        field="hallAddress"
        label={fields.hallAddress}
        value={details.hallAddress}
        onValueChange={onValueChange}
      />
    </>
  )
}

function CoupleDetailsForm({
  draft,
  onDraftChange,
  hasParentNames,
  hasChuppahTime,
}: CoupleDetailsFormProps): React.JSX.Element | null {
  if (!draft) return null
  const updateField = (field: keyof EventDetails, value: string): void => {
    onDraftChange({ ...draft, details: updateEventDetails(draft.details, field, value) })
  }
  const fields = he.eventDetails.wedding.fields

  return (
    <div className="flex flex-col gap-5" dir="rtl" data-couple-details>
      <EventDetailsField
        field="brideName"
        label={fields.brideName}
        value={draft.details.brideName}
        onValueChange={updateField}
      />
      {hasParentNames ? (
        <EventDetailsField
          field="brideParents"
          label={fields.brideParents}
          value={draft.details.brideParents}
          onValueChange={updateField}
        />
      ) : null}
      <EventDetailsField
        field="groomName"
        label={fields.groomName}
        value={draft.details.groomName}
        onValueChange={updateField}
      />
      {hasParentNames ? (
        <EventDetailsField
          field="groomParents"
          label={fields.groomParents}
          value={draft.details.groomParents}
          onValueChange={updateField}
        />
      ) : null}
      <EventVenueFields
        details={draft.details}
        hasChuppahTime={hasChuppahTime}
        onValueChange={updateField}
      />
    </div>
  )
}

interface ChildCelebrationDetailsFormProps extends Pick<
  EventDetailsDialogProps,
  'draft' | 'onDraftChange'
> {
  childField: 'boyName' | 'girlName'
  childLabel: string
  parentsField: 'boyParents' | 'girlParents'
}

function ChildCelebrationDetailsForm({
  draft,
  onDraftChange,
  childField,
  childLabel,
  parentsField,
}: ChildCelebrationDetailsFormProps): React.JSX.Element | null {
  if (!draft) return null
  const updateField = (field: keyof EventDetails, value: string): void => {
    onDraftChange({ ...draft, details: updateEventDetails(draft.details, field, value) })
  }

  return (
    <div className="flex flex-col gap-5" dir="rtl">
      <EventDetailsField
        field={childField}
        label={childLabel}
        value={draft.details[childField]}
        onValueChange={updateField}
      />
      <EventDetailsField
        field={parentsField}
        label={he.eventDetails.childCelebration.parents}
        value={draft.details[parentsField]}
        onValueChange={updateField}
      />
      <EventVenueFields details={draft.details} onValueChange={updateField} />
    </div>
  )
}

interface ConfiguredEventDetailsFormProps extends Pick<
  EventDetailsDialogProps,
  'draft' | 'onDraftChange'
> {
  fields: ReadonlyArray<{ field: keyof EventDetails; label: string }>
  isInline?: boolean
}

function ConfiguredEventDetailsForm({
  draft,
  onDraftChange,
  fields,
  isInline = false,
}: ConfiguredEventDetailsFormProps): React.JSX.Element | null {
  if (!draft) return null
  const updateField = (field: keyof EventDetails, value: string): void => {
    onDraftChange({ ...draft, details: updateEventDetails(draft.details, field, value) })
  }

  return (
    <div className="flex flex-col gap-5" dir="rtl">
      <div className={isInline ? 'grid grid-cols-2 gap-5' : 'flex flex-col gap-5'}>
        {fields.map(({ field, label }) => (
          <EventDetailsField
            key={field}
            field={field}
            label={label}
            value={draft.details[field]}
            onValueChange={updateField}
          />
        ))}
      </div>
      <EventVenueFields details={draft.details} onValueChange={updateField} />
    </div>
  )
}

export function EventDetailsFields({
  draft,
  onDraftChange,
  errors = {},
  isSavedEvent = false,
}: Pick<EventDetailsDialogProps, 'draft' | 'onDraftChange'> & {
  errors?: EventDetailsErrors
  isSavedEvent?: boolean
}): React.JSX.Element {
  const isWedding = draft?.eventType === 'חתונה'
  const isHina = draft?.eventType === 'חינה'
  const isEngagement = draft?.eventType === 'מסיבת אירוסין'
  const isBarMitzvah = draft?.eventType === 'בר מצווה'
  const isBatMitzvah = draft?.eventType === 'בת מצווה'
  const isBrit = draft?.eventType === 'ברית'
  const isBrita = draft?.eventType === 'בריתה'
  const isBirthday = draft?.eventType === 'יום הולדת'
  const isBusiness = draft?.eventType === 'אירוע עסקי'
  const isChallah = draft?.eventType === 'הפרשת חלה'
  const isCoupleEvent = isWedding || isHina || isEngagement
  return (
    <SavedEventContext.Provider value={isSavedEvent}>
      <ValidationContext.Provider value={errors}>
        {isCoupleEvent ? (
          <CoupleDetailsForm
            draft={draft}
            hasParentNames={!isEngagement}
            hasChuppahTime={isWedding}
            onDraftChange={onDraftChange}
          />
        ) : isBarMitzvah ? (
          <ChildCelebrationDetailsForm
            draft={draft}
            childField="boyName"
            childLabel={he.eventDetails.barMitzvah.childName}
            parentsField="boyParents"
            onDraftChange={onDraftChange}
          />
        ) : isBatMitzvah ? (
          <ChildCelebrationDetailsForm
            draft={draft}
            childField="girlName"
            childLabel={he.eventDetails.batMitzvah.childName}
            parentsField="girlParents"
            onDraftChange={onDraftChange}
          />
        ) : isBrit || isBrita ? (
          <ConfiguredEventDetailsForm
            draft={draft}
            fields={[
              {
                field: 'babyParents',
                label: he.eventDetails.babyCelebration.parents,
              },
            ]}
            onDraftChange={onDraftChange}
          />
        ) : isBirthday ? (
          <ConfiguredEventDetailsForm
            draft={draft}
            fields={[
              { field: 'birthdayName', label: he.eventDetails.birthday.name },
              { field: 'birthdayAge', label: he.eventDetails.birthday.age },
            ]}
            isInline
            onDraftChange={onDraftChange}
          />
        ) : isBusiness ? (
          <ConfiguredEventDetailsForm
            draft={draft}
            fields={[
              { field: 'businessName', label: he.eventDetails.business.name },
              { field: 'businessContact', label: he.eventDetails.business.contact },
            ]}
            isInline
            onDraftChange={onDraftChange}
          />
        ) : isChallah ? (
          <ConfiguredEventDetailsForm
            draft={draft}
            fields={[{ field: 'hostName', label: he.eventDetails.challah.hostName }]}
            onDraftChange={onDraftChange}
          />
        ) : null}
      </ValidationContext.Provider>
    </SavedEventContext.Provider>
  )
}

/** Shared accessible shell; each event type supplies its form from the details registry. */
export function EventDetailsDialog({
  draft,
  open,
  onOpenChange,
  onDraftChange,
  onSubmit,
  isSubmitting = false,
  submitError,
}: EventDetailsDialogProps): React.JSX.Element {
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const errors = draft ? getEventDetailsErrors(draft) : {}
  const title = draft
    ? (EVENT_DETAILS_TITLES[draft.eventType] ?? he.eventDetails.dialogLabel)
    : he.eventDetails.dialogLabel
  const handleSubmit = (): void => {
    if (isSubmitting) return
    setHasSubmitted(true)
    if (draft && Object.keys(errors).length === 0) {
      setHasSubmitted(false)
      onSubmit(draft)
    }
  }

  return (
    <ValidationContext.Provider value={hasSubmitted ? errors : {}}>
      <DialogPrimitive.Root
        open={open}
        onOpenChange={(nextOpen) => {
          if (isSubmitting) return
          if (!nextOpen) setHasSubmitted(false)
          onOpenChange(nextOpen)
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-black/30" />
          <DialogPrimitive.Content
            dir="rtl"
            onOpenAutoFocus={(event) => event.preventDefault()}
            className="fixed top-1/2 left-1/2 z-50 flex max-h-[90vh] w-screen -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto bg-white px-[15px] py-5 text-right shadow-section focus:outline-none md:px-6 md:py-10"
          >
            <DialogPrimitive.Description className="sr-only">
              {he.eventDetails.dialogDescription}
            </DialogPrimitive.Description>
            <div className="mx-auto flex w-full flex-col gap-5 md:max-w-[420px]">
              <header className="flex flex-col items-start gap-2.5">
                <DialogPrimitive.Title className="w-full text-right text-base font-medium text-danger md:text-lg">
                  {title}
                </DialogPrimitive.Title>
                <span className="h-px w-[50px] bg-primary" aria-hidden="true" />
              </header>
              <EventDetailsFields
                draft={draft}
                onDraftChange={onDraftChange}
                errors={hasSubmitted ? errors : {}}
              />
              {submitError && (
                <p role="alert" className="text-sm text-danger">
                  {submitError}
                </p>
              )}
              <div className="flex gap-[27px]" dir="rtl">
                <DialogPrimitive.Close
                  disabled={isSubmitting}
                  className="h-[42px] flex-1 cursor-pointer rounded-[25px] border border-primary px-2 text-base text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:flex-none md:w-[196px] md:text-lg"
                >
                  {he.eventDetails.cancel}
                </DialogPrimitive.Close>
                <button
                  type="button"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  className="h-[42px] flex-1 cursor-pointer rounded-[25px] bg-primary px-2 text-lg font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  onClick={handleSubmit}
                >
                  {he.eventDetails.submit}
                </button>
              </div>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </ValidationContext.Provider>
  )
}
