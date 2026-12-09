# Meet-M

Meet-M is a Next.js application for creating events and invitations, managing guests, and collecting RSVPs. It uses Supabase for authentication, database access, and file storage.

## Local development

1. Install Node.js 24.x and run `npm install`.
2. Copy `.env.example` to `.env.local` and enter the settings for your development environment. Keep credentials out of Git.
3. Run `npm run dev` and open `http://localhost:3000`.

## Project commands

| Command             | Purpose                       |
| ------------------- | ----------------------------- |
| `npm run build`     | Create a production build     |
| `npm run lint`      | Check source code with ESLint |
| `npm run typecheck` | Check TypeScript types        |
| `npm test`          | Run unit and component tests  |
| `npm run test:e2e`  | Run Playwright tests          |

Database migrations are in `supabase/migrations/`. Use [.env.example](.env.example) as the reference for environment variables.
