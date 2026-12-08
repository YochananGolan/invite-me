/** Never enable provider mocks in a build, on a deployed host, or during SSR. */
export function isLocalProviderMockEnabled(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.NEXT_PUBLIC_LOCAL_PROVIDER_MOCKS === 'true' &&
    typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  )
}
