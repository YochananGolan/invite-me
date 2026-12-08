/** @type {import('next').NextConfig} */
module.exports = {
  async rewrites() {
    return {
      // beforeFiles runs before static files, so the Apple Pay domain-association
      // request is served by the API route (correct content-type) instead of the
      // raw static file (which would trigger an octet-stream download).
      beforeFiles: [
        {
          source: '/.well-known/apple-developer-merchantid-domain-association',
          destination: '/api/apple-pay-file',
        },
      ],
    }
  },
  env: {
    // Canonical public Supabase values the browser needs. The transitional
    // SUPABASE_URL / SUPABASE_ANON_KEY aliases were removed in F4 once no
    // transferred handler read them.
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // NOTE on the legacy React single-copy webpack alias (legacy next.config.js
  // hard-aliased react/react-dom/jsx-runtime to ./node_modules/react):
  // deliberately NOT carried forward. Under the App Router, Next 16 injects its
  // own vendored React for Server Components (next/dist/compiled/react); the hard
  // path alias collides with that vendored copy and throws "invalid hook call"
  // (verified: GET / -> 500 "more than one copy of React" with the alias in
  // place). The design (§5.5) ties the alias to `npm ls react react-dom` evidence
  // and allows dropping it when the tree already resolves a single React — which
  // it does here (react@19.3.0 / react-dom@19.3.0, single resolved version). The
  // legacy alias was safe only under the Pages Router; it is unnecessary (and
  // harmful) for App Router + Next 16.
}
