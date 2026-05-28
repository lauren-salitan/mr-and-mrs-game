# Mr. & Mrs.

A two-player how-well-do-you-know-each-other game. One partner creates a room, the other joins with the code, and you go through a synced deck of questions together — "who is most likely to…" votes plus trivia about each other.

Built with Next.js 16, React 19, Tailwind 4, and Supabase (realtime + Postgres).

## Quick start

```bash
npm install
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
npm run dev
```

## Supabase setup

1. Create a new Supabase project.
2. Open the SQL editor and run [`supabase/schema.sql`](supabase/schema.sql).
3. Either run [`supabase/seed.sql`](supabase/seed.sql) in the SQL editor, **or** with `.env.local` populated, run `npm run seed:questions` to seed the default question pool from TypeScript.
4. Paste the project URL and *publishable* (anon) key into `.env.local`.

## Game flow

- **Lobby** — both players join via room code and enter their names.
- **Setup** — either player chooses scoring mode (team vs. competitive), question count, and adds custom questions (with an option to save them to their personal library for reuse).
- **Playing** — questions appear one at a time; both players submit answers before the reveal is shown. Three question types:
  - **Most likely** — both vote which player; you see if you agreed.
  - **Trivia (one-sided)** — one player tells the truth about themselves, the other guesses.
  - **Trivia (both ways)** — both players answer about themselves AND guess for each other.
- **End** — final score, recap of every round, "play again" resets the room back to setup.

## Deploy on Vercel

1. Push to GitHub.
2. Import the repo in Vercel.
3. Set the same env vars in the Vercel project (NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and optionally SITE_PASSWORD to gate the site).
