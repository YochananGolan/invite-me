'use client'

import * as React from 'react'

import { Button } from '@/components/base/button'
import { TextField } from '@/components/base/text-field'
import { Checkbox } from '@/components/base/checkbox'
import { RadioGroup } from '@/components/base/radio-group'
import { Select } from '@/components/base/select'
import { Dialog } from '@/components/base/dialog'
import { Drawer } from '@/components/base/drawer'
import { Tabs } from '@/components/base/tabs'
import { EmptyState } from '@/components/base/empty-state'
import { useToast } from '@/hooks/use-toast'
import { TIME_OPTIONS } from '@/lib/time-options'

/**
 * Style guide page: a visual catalogue where every base component is placed
 * with its representative states (recreated from
 * apps/frontend/app/pages/style-guide.vue). Serves as the manual QA surface for
 * RTL, mixed Hebrew/Latin/number rendering and interactive states, and is the
 * dev-server smoke target.
 */

interface ColorSwatch {
  token: string
  hex: string
  className: string
}

interface ButtonGroup {
  title: string
  variant: 'solid' | 'outline'
  color: 'primary' | 'accent'
}

const colorSwatches: ColorSwatch[] = [
  { token: 'primary', hex: '#006EA4', className: 'bg-primary' },
  { token: 'primary-dark', hex: '#005179', className: 'bg-primary-dark' },
  { token: 'accent', hex: '#DE2A6B', className: 'bg-accent' },
  { token: 'accent-dark', hex: '#8F0436', className: 'bg-accent-dark' },
  { token: 'accent-light', hex: '#FF82A9', className: 'bg-accent-light' },
  { token: 'success', hex: '#2E873E', className: 'bg-success' },
  { token: 'error', hex: '#DD343A', className: 'bg-error' },
  { token: 'danger', hex: '#C70700', className: 'bg-danger' },
  { token: 'neutral-900', hex: '#000000', className: 'bg-neutral-900' },
  { token: 'neutral-600', hex: '#707070', className: 'bg-neutral-600' },
  { token: 'neutral-300', hex: '#D3D3D3', className: 'bg-neutral-300' },
  { token: 'neutral-200', hex: '#EEECEC', className: 'bg-neutral-200' },
]

const buttonGroups: ButtonGroup[] = [
  { title: 'Solid · Primary', variant: 'solid', color: 'primary' },
  { title: 'Solid · Accent', variant: 'solid', color: 'accent' },
  { title: 'Outline · Primary', variant: 'outline', color: 'primary' },
  { title: 'Outline · Accent', variant: 'outline', color: 'accent' },
]

const mealOptions = [
  { label: 'בשרי', value: 'meat' },
  { label: 'חלבי', value: 'dairy' },
  { label: 'צמחוני', value: 'vegetarian' },
]

const editorTabs = [
  { label: 'תבנית', value: 'template' },
  { label: 'טקסט', value: 'text' },
  { label: 'תמונה', value: 'image' },
]

export default function StyleGuidePage() {
  // Local models so the text-field demos are interactive on the style guide.
  const [emptyValue, setEmptyValue] = React.useState('')
  const [filledValue, setFilledValue] = React.useState('Field Content')
  const [emailValue, setEmailValue] = React.useState('drorl@gogle.com')
  const [disabledValue, setDisabledValue] = React.useState('')

  // Checkbox demos.
  const [termsAccepted, setTermsAccepted] = React.useState(false)
  const [alwaysChecked, setAlwaysChecked] = React.useState(true)
  const [disabledCheckbox, setDisabledCheckbox] = React.useState(false)

  // Radio group demo.
  const [mealChoice, setMealChoice] = React.useState<string | number>('meat')

  // Select demo.
  const [eventTime, setEventTime] = React.useState<string | number | undefined>()

  // Dialog demo.
  const [isDialogOpen, setIsDialogOpen] = React.useState(false)
  const [dialogForm, setDialogForm] = React.useState({
    company: '',
    contact: '',
    date: '',
    time: undefined as string | number | undefined,
    venue: '',
    tables: '',
    address: '',
  })

  // Drawer demo.
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false)

  // Tabs demo.
  const [activeTab, setActiveTab] = React.useState('template')

  // Toast demo.
  const toast = useToast()

  const setField = (key: keyof typeof dialogForm, value: string | number | undefined) =>
    setDialogForm((prev) => ({ ...prev, [key]: value }))

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-10">
        <h1 className="text-lg font-bold text-neutral-900">Meet-M — Style Guide</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Living catalogue of base components and design tokens.
        </p>
      </header>

      {/* Color tokens */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Colors</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
          {colorSwatches.map((swatch) => (
            <div key={swatch.token}>
              <div className={`h-16 w-full rounded-md shadow-section ${swatch.className}`} />
              <p className="mt-2 text-sm text-neutral-900">{swatch.token}</p>
              <p className="text-sm text-neutral-600">{swatch.hex}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Typography scale */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Typography</h2>
        <div className="space-y-3">
          <p className="text-lg font-bold text-neutral-900">18 Bold · Heebo — חיוב אשראי 123</p>
          <p className="text-lg text-neutral-900">18 Regular · Heebo — חיוב אשראי 123</p>
          <p className="text-base text-neutral-900">16 Regular · Heebo — חיוב אשראי 123</p>
          <p className="text-sm text-neutral-900">14 Regular · Heebo — חיוב אשראי 123</p>
        </div>
      </section>

      {/* Buttons */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Buttons</h2>

        <div className="space-y-8">
          {buttonGroups.map((group) => (
            <div key={group.title} className="space-y-3">
              <h3 className="text-sm font-bold text-neutral-600">{group.title}</h3>
              <div className="flex flex-wrap items-center gap-4">
                <Button variant={group.variant} color={group.color}>
                  חיוב אשראי
                </Button>
                <Button variant={group.variant} color={group.color} isDisabled>
                  Disabled
                </Button>
                <Button variant={group.variant} color={group.color} isLoading>
                  Loading
                </Button>
              </div>
            </div>
          ))}

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-neutral-600">Block</h3>
            <Button isBlock>חיוב אשראי</Button>
          </div>
        </div>
      </section>

      {/* Text fields */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Text fields</h2>
        <div className="grid max-w-md gap-6">
          <TextField
            value={emptyValue}
            onValueChange={setEmptyValue}
            label="Text title"
            placeholder="אנא הזינו את"
          />
          <TextField value={filledValue} onValueChange={setFilledValue} label="Text title" />
          <TextField
            value={emailValue}
            onValueChange={setEmailValue}
            type="email"
            label="אימייל"
            hasError
            message="ברוכים הבאים ל Smart Pay"
          />
          <TextField
            value={disabledValue}
            onValueChange={setDisabledValue}
            label="Disabled"
            placeholder="סיסמה"
            isDisabled
          />
        </div>
      </section>

      {/* Checkbox */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Checkbox</h2>
        <div className="flex flex-col gap-3">
          <Checkbox
            checked={termsAccepted}
            onCheckedChange={setTermsAccepted}
            label="אני מסכים לתנאים"
          />
          <Checkbox
            checked={alwaysChecked}
            onCheckedChange={setAlwaysChecked}
            label="Checked by default"
          />
          <Checkbox
            checked={disabledCheckbox}
            onCheckedChange={setDisabledCheckbox}
            label="Disabled"
            isDisabled
          />
        </div>
      </section>

      {/* Radio group */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Radio group</h2>
        <RadioGroup value={mealChoice} onValueChange={setMealChoice} options={mealOptions} />
      </section>

      {/* Select */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Select</h2>
        <div className="grid max-w-md gap-6">
          <Select
            value={eventTime}
            onValueChange={setEventTime}
            label="שעת האירוע"
            placeholder="שעת האירוע"
            options={TIME_OPTIONS}
          />
          <Select label="Disabled" placeholder="שעת האירוע" options={TIME_OPTIONS} isDisabled />
        </div>
      </section>

      {/* Dialog */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Dialog</h2>
        <Button onClick={() => setIsDialogOpen(true)}>פרטי האירוע</Button>

        <Dialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          title="פרטי האירוע - אירוע עסקי"
          description="טופס פרטי האירוע"
          footer={
            <>
              <Button color="primary" onClick={() => setIsDialogOpen(false)}>
                שליחה
              </Button>
              <Button variant="outline" color="primary" onClick={() => setIsDialogOpen(false)}>
                ביטול
              </Button>
            </>
          }
        >
          {/* Two columns on desktop, one on mobile — matches the Figma layouts. */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField
              value={dialogForm.company}
              onValueChange={(v) => setField('company', v)}
              label="שם החברה"
            />
            <TextField
              value={dialogForm.contact}
              onValueChange={(v) => setField('contact', v)}
              label="איש קשר"
            />
            <TextField
              value={dialogForm.date}
              onValueChange={(v) => setField('date', v)}
              label="תאריך האירוע"
            />
            <Select
              value={dialogForm.time}
              onValueChange={(v) => setField('time', v)}
              label="שעת האירוע"
              placeholder="שעת האירוע"
              options={TIME_OPTIONS}
            />
            <TextField
              value={dialogForm.venue}
              onValueChange={(v) => setField('venue', v)}
              label="שם האולם"
            />
            <TextField
              value={dialogForm.tables}
              onValueChange={(v) => setField('tables', v)}
              label="כמות השולחנות"
            />
            <TextField
              value={dialogForm.address}
              onValueChange={(v) => setField('address', v)}
              label="כתובת האולם"
            />
          </div>
        </Dialog>
      </section>

      {/* Drawer */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Drawer</h2>
        <Button onClick={() => setIsDrawerOpen(true)}>הוספת אורחים דרך Whatsapp</Button>

        <Drawer
          open={isDrawerOpen}
          onOpenChange={setIsDrawerOpen}
          title="הוספת אורחים דרך Whatsapp"
          description="פאנל הוספת אורחים"
          footer={
            <Button
              variant="outline"
              color="primary"
              isBlock
              onClick={() => setIsDrawerOpen(false)}
            >
              סגירה
            </Button>
          }
        >
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <p className="text-sm text-neutral-600">מספר טלפון להוספת אורחים</p>
            <p className="text-base text-neutral-900">0506005054</p>
            <a className="text-sm text-primary underline" href="#">
              לינק לפתיחת Whatsapp Web
            </a>
          </div>
        </Drawer>
      </section>

      {/* Tabs */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Tabs</h2>
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          tabs={editorTabs}
          ariaLabel="עורך הזמנות"
          renderContent={(value) => {
            if (value === 'template')
              return <p className="text-base text-neutral-900">תוכן טאב התבנית</p>
            if (value === 'text')
              return <p className="text-base text-neutral-900">תוכן טאב הטקסט</p>
            return <p className="text-base text-neutral-900">תוכן טאב התמונה</p>
          }}
        />
      </section>

      {/* Toast */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Toast</h2>
        <div className="flex flex-wrap gap-4">
          <Button color="primary" onClick={() => toast.success('ההזמנה נשמרה בהצלחה', 'נשמר')}>
            Success toast
          </Button>
          <Button color="accent" onClick={() => toast.error('אירעה שגיאה, נסו שוב', 'שגיאה')}>
            Error toast
          </Button>
          <Button variant="outline" color="primary" onClick={() => toast.info('מספר הטלפון הועתק')}>
            Info toast
          </Button>
        </div>
      </section>

      {/* Empty / Error state */}
      <section className="mb-12">
        <h2 className="mb-4 text-base font-bold text-neutral-900">Empty / Error state</h2>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-md border border-neutral-300">
            <EmptyState
              title="אנא הוסיפו את האורחים"
              description="באפשרותכם להוסיף אורחים באחד הדרכים הבאות"
              actions={
                <>
                  <Button color="primary">הוספה ידנית</Button>
                  <Button variant="outline" color="primary">
                    העלאת קובץ
                  </Button>
                </>
              }
            />
          </div>

          <div className="rounded-md border border-neutral-300">
            <EmptyState
              variant="error"
              title="אירעה שגיאה"
              description="לא הצלחנו לטעון את הנתונים, נסו שוב"
              actions={<Button color="primary">נסו שוב</Button>}
            />
          </div>
        </div>
      </section>
    </div>
  )
}
