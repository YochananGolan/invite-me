'use client'

import * as React from 'react'
import * as TabsPrimitive from '@radix-ui/react-tabs'

import { cn } from '@/lib/utils'

/**
 * Tabs — content-switching tabs built on Radix (roving focus, arrow-key
 * navigation and ARIA come from the primitive). Recreated from base-tabs.vue.
 *
 * The active-state visual language (brand color + an underline bar under the
 * active item) is taken from the Figma editor navigation (file
 * cVa2UIEga92Q2Y3lV2oX8f, nodes 906:177060 / 791:337). The active color is
 * `primary` (the brand accent) rather than the menu's red, which is specific to
 * that menu.
 *
 * Reka exposed a sliding `TabsIndicator` driven by CSS vars; Radix has no
 * indicator primitive, so the underline is drawn per-trigger via a
 * `data-[state=active]` bottom border on the trigger itself — the same visual
 * (underline under the active tab, primary color) without the slide tween.
 *
 * Each tab's panel is provided by the caller through a render prop keyed by the
 * tab's value.
 */
interface TabItem {
  label: string
  value: string
  isDisabled?: boolean
}

/**
 * Active-state color token. Defaults to `primary` (the brand blue the editor
 * navigation uses). The auth screens pass `danger` (Red #C70700) because that
 * is the active-tab color in the Figma auth design — a per-usage override that
 * leaves every existing `primary` usage untouched.
 */
type TabsActiveColor = 'primary' | 'danger'

// Full static class strings per color so Tailwind v4 can see them at build
// time (no dynamic class-name interpolation).
const activeColorClasses: Record<TabsActiveColor, string> = {
  primary:
    'focus-visible:ring-primary data-[state=active]:border-primary data-[state=active]:text-primary',
  danger:
    'focus-visible:ring-danger data-[state=active]:border-danger data-[state=active]:text-danger',
}

interface TabsProps {
  value?: string
  onValueChange?: (value: string) => void
  defaultValue?: string
  tabs: TabItem[]
  ariaLabel?: string
  /** Active underline/text color token. Defaults to `primary`. */
  activeColor?: TabsActiveColor
  /** Extra classes for the trigger strip (e.g. layout tweaks per screen). */
  listClassName?: string
  /** Renders the panel content for a given tab value. */
  renderContent: (value: string) => React.ReactNode
}

export function Tabs({
  value,
  onValueChange,
  defaultValue,
  tabs,
  ariaLabel,
  activeColor = 'primary',
  listClassName,
  renderContent,
}: TabsProps) {
  return (
    <TabsPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      dir="rtl"
    >
      {/* Tab strip with an underline under the active tab. */}
      <TabsPrimitive.List
        aria-label={ariaLabel}
        className={cn('flex gap-6 border-b border-neutral-300', listClassName)}
      >
        {tabs.map((tab) => (
          <TabsPrimitive.Trigger
            key={tab.value}
            value={tab.value}
            disabled={tab.isDisabled}
            className={cn(
              '-mb-px cursor-pointer border-b-2 border-transparent px-1 pb-3 text-base text-neutral-600 outline-none transition-colors hover:text-neutral-900 focus-visible:ring-2 data-[state=active]:font-bold data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
              activeColorClasses[activeColor],
            )}
          >
            {tab.label}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>

      {/* One content panel per tab; caller fills it via renderContent. */}
      {tabs.map((tab) => (
        <TabsPrimitive.Content
          key={`content-${tab.value}`}
          value={tab.value}
          className="pt-5 outline-none"
        >
          {renderContent(tab.value)}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  )
}
