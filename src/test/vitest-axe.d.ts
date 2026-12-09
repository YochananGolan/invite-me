import 'vitest'
import type { AxeMatchers } from 'vitest-axe/matchers'

/**
 * vitest-axe ships its matcher augmentation against the legacy `Vi.Assertion`
 * namespace, which Vitest 5 no longer uses for the `expect(...)` chain (it
 * augments `declare module 'vitest' { interface Assertion }`, like jest-dom).
 * Re-declare the matcher on the module interface so `toHaveNoViolations` is
 * typed on `expect(await axe(...))`.
 *
 * The interfaces are intentionally empty (they only pull in AxeMatchers via
 * extends), mirroring how @testing-library/jest-dom augments vitest — so the
 * no-empty-object-type rule is disabled for this declaration file.
 */
/* eslint-disable @typescript-eslint/no-empty-object-type, @typescript-eslint/no-unused-vars */
declare module 'vitest' {
  interface Assertion<T = unknown> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}
