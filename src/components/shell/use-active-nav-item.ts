import { ROUTES, type NavItem, type RoutePath } from '@/components/shell/nav-items'

/**
 * resolveActiveNavKey — pick the active NavItem key for a given pathname.
 *
 * Shared by the desktop top-nav and the mobile bottom-nav so both bars compute
 * "active" identically. Matching rules:
 *   - home ('/') matches ONLY the exact root path (otherwise it would light up
 *     on every route).
 *   - every other item matches on exact path OR a nested path (startsWith
 *     `href` followed by '/' or end of string).
 * Returns null when nothing matches (the "no-selection" default — no active
 * styling, no aria-current).
 */
export function resolveActiveNavKey(
  items: readonly NavItem[],
  pathname: string | null,
): string | null {
  if (!pathname) return null

  for (const item of items) {
    if (item.href === (ROUTES.home as RoutePath)) {
      if (pathname === ROUTES.home) return item.key
      continue
    }
    if (pathname === item.href || pathname.startsWith(`${item.href}/`)) {
      return item.key
    }
  }
  return null
}
