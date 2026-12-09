# Auth screen assets

Assets referenced by the M1 auth screens (phone / Google / OTP / full-name).

## Asset status vs Figma (file `cVa2UIEga92Q2Y3lV2oX8f`)

| Asset                         | Status                 | Notes                                                                                                                                                                                                                       |
| ----------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Meet header logo              | ✅ real Figma asset     | `meet-logo.svg` — exported from Figma node `773:7109` (red "M" #DD2C26 + "meet" in a 320px circle), with text converted to outlines so no Kaushan Script font dependency. Used in both desktop and mobile headers. |
| Google "G" glyph              | ✅ not required         | The Figma Google buttons are **text-only** outline pills (no G glyph). Built text-only to match.                                                                                                                            |
| Stepper completed-step check  | ✅ inline SVG           | Simple white check inside the green chip — matches Figma; no external asset needed.                                                                                                                                        |
| Header "lights" background    | ⚠️ minor approximation | Non-critical faint `#EEECEC` decorative layer (57% opacity) in the Figma header; approximated with the flat `neutral-200` header band. Non-blocking.                                                                        |

File names are stable; component code references these paths.
