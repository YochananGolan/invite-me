/**
 * Layout for the auth-screens PREVIEW route group.
 *
 * Deliberately bare (no AppShell): the auth preview renders its own desktop /
 * mobile chrome so Playwright screenshots match the Figma frames 1:1 without
 * the generic app header/footer on top. This route group is a visual QA
 * surface only — NOT the real app entry and NOT guarded (route guards are
 * M1-08).
 */
export default function AuthPreviewLayout({ children }: { children: React.ReactNode }) {
  return children
}
