import { Toaster } from '@/components/base/toaster'

/** Public editor route group with editor-specific chrome supplied by the page. */
export default function EditorLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  )
}
