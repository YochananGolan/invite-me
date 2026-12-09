# Landing Assets (real Figma exports)

These are the real exported assets from the approved Figma (file
`cVa2UIEga92Q2Y3lV2oX8f`, desktop node 754-10265 / mobile node 791-761).
The category and information photos are WebP files. The layered hero photo
is the original PNG from node 754-10617; the icons/vectors are copied from the
Figma SVG exports.

## Photos

| File                       | Role                                                | Figma constant                                 |
| -------------------------- | --------------------------------------------------- | ---------------------------------------------- |
| `hero-couple.webp`         | Former flattened hero export (kept for reference)   | `imgMagnificPleaseAddABodyPartsDtvTzw6Xsl1`    |
| `hero-couple-original.png` | Original hero photo, placed beneath the Figma badge | `imgMagnificPleaseAddABodyPartsDtvTzw6Xsl1`    |
| `category-0.webp`          | בת מצווה card                                       | `imgMagnific265651`                            |
| `category-1.webp`          | בר מצווה card                                       | `img887661`                                    |
| `category-2.webp`          | מסיבת אירוסין card                                  | `img887662`                                    |
| `category-3.webp`          | חינה card                                           | `img887663`                                    |
| `category-4.webp`          | חתונה card                                          | `img887664`                                    |
| `category-5.webp`          | הפרשת חלה card                                      | `imgMagnific265652`                            |
| `category-6.webp`          | אירוע עסקי card                                     | `imgMagnific265653`                            |
| `category-7.webp`          | יום הולדת card                                      | `img887665`                                    |
| `category-8.webp`          | בריתה card                                          | `img887666`                                    |
| `category-9.webp`          | ברית card                                           | `img887667`                                    |
| `info-steps.webp`          | "3 צעדים" laptop photo                              | `imgMagnificEventPlanningItemsListP3AbqVs42C1` |
| `info-control.webp`        | "הכל בשליטה" man+tablet                             | `imgMagnificAModernRealisticPhotogBhCs5YFoQr1` |

Card index follows `EVENT_TYPE_GRID_ORDER` (src/domain/event-types.ts).

## Icons / vectors (SVG, copied verbatim)

| File                  | Role                            | Figma constant         |
| --------------------- | ------------------------------- | ---------------------- |
| `feature-editor.svg`  | Hero feature: עורך הזמנות       | `imgBootomMenuIcons`   |
| `feature-guests.svg`  | Hero feature: הוספת אורחים      | `imgVector`            |
| `feature-send.svg`    | Hero feature: שליחת הזמנות      | `imgSend`              |
| `feature-rsvp.svg`    | Hero feature: מעקב אישורי הגעה  | `imgSurveyChecklist`   |
| `feature-archive.svg` | Hero feature: ארכיון אירועים    | `imgArchive`           |
| `hero-badge.svg`      | White hero badge (754:10618)    | `imgSubtract`          |
| `hero-mark.svg`       | Red hero mark (754:10622)       | `imgVector`            |
| `tool-design.svg`     | Info step: תגדירו עיצוב         | `imgProperty1Design`   |
| `tool-guests.svg`     | Info step: תוסיפו אורחים        | `imgProperty1Guests`   |
| `tool-send.svg`       | Info step: תשלחו הזמנה          | `imgProperty1Send`     |
| `tool-settings.svg`   | Info: ניהול אורחים              | `imgProperty1Settings` |
| `tool-report.svg`     | Info: סקרי RSVP חכמים           | `imgProperty1Report`   |
| `tool-security.svg`   | Info: הבטחת מידע                | `imgProperty1Security` |
| `footer-logo-m.svg`   | Footer logo badge: red "M" mark | `imgVector1`           |
| `footer-chevron.svg`  | Footer link chevron bullet      | `imgFrame58`           |

The footer "meet" wordmark is rendered as text in Kaushan Script (next/font),
not an asset.
