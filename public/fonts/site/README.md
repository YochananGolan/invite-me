# Site fonts

The root layout uses `next/font/local` so production builds do not fetch Google
Fonts CSS or font files. This avoids the Google Fonts response parsing failure
reported in [Next.js #99114](https://github.com/vercel/next.js/issues/99114).

Heebo and Assistant reuse the variable TTF files and OFL licenses in
`../invitations/`. Kaushan Script is bundled here with its OFL license, from the
[official Google Fonts source](https://github.com/google/fonts/tree/main/ofl/kaushanscript).

The font families and CSS variables used by the site remain the same.
