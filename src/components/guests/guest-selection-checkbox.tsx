'use client'
import Image from 'next/image'
import { Checkbox } from '@/components/base/checkbox'
export function GuestSelectionCheckbox({
  checked,
  onCheckedChange,
  label,
  isDisabled = false,
}: {
  checked: boolean
  onCheckedChange: (value: boolean) => void
  label: string
  isDisabled?: boolean
}): React.JSX.Element {
  return (
    <Checkbox
      checked={checked}
      onCheckedChange={onCheckedChange}
      isDisabled={isDisabled}
      ariaLabel={label}
      className="size-[18px] shrink-0 gap-0"
      controlClassName="border-primary data-[state=checked]:border-0 data-[state=checked]:bg-transparent"
      checkedIndicator={
        <Image
          src="/guests/list/selected-checkbox.svg"
          alt=""
          width={18}
          height={18}
          className="block shrink-0 max-w-none"
        />
      }
    />
  )
}
