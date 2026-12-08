import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * cn — merge conditional class names (clsx) and de-duplicate conflicting
 * Tailwind utilities (tailwind-merge). The shadcn-standard class helper used by
 * every base component to compose cva variant maps with per-call overrides.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
