# Product shell setup

This covers the landing page, authentication, save/resume and analytics
workstream. Mahjong rules and scoring remain entirely in the engine.

## Environment

Copy `packages/ui/.env.example` to `packages/ui/.env.local` and set:

```text
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
VITE_TURNSTILE_SITE_KEY=YOUR_PUBLIC_SITE_KEY   # optional, see Turnstile below
```

The anon key is designed for browser use with RLS. Never put a service-role
key in a Vite variable or frontend code. Without these values the app still
builds and guest play works; account forms show an actionable configuration
message.

## Supabase database

Create a Supabase project and apply
`supabase/migrations/202608070001_landing_auth_persistence.sql` using the
Supabase CLI or SQL editor. It creates minimal profiles, versioned game
sessions, insert-only client telemetry and ownership policies.

## RLS verification

Use two non-production test accounts, A and B.

1. Log in as A and create a profile/game session with A's UUID.
2. Confirm A can select and update those rows.
3. Using B's authenticated session, select A's UUID/session ID. The result
   must be empty.
4. Using B, insert or update a row whose `user_id` is A. It must fail with an
   RLS policy error.
5. Confirm anonymous and authenticated clients can insert a minimal analytics
   event, but cannot select from `analytics_events`.

The policies use `(select auth.uid())` and explicitly target authenticated or
anonymous roles. React route protection is convenience only; RLS is security.

## Authentication redirects

In Supabase Authentication → URL Configuration, set the Site URL to the final
deployment origin and allow these redirect patterns:

```text
https://mymahjongguide.pages.dev/**
http://localhost:5173/**
```

Any other address that serves the game needs its own entry. Supabase sends
links for an unlisted address to the Site URL instead.

Email verification and password recovery return to the account route. A
recovery link opens the new-password form from whichever page it lands on. An
expired or used link opens the reset page with an explanation.

## Save and recovery behaviour

- Guests use `mcr-mahjong:active-game:v1` in localStorage.
- Registered users write a local recovery copy before attempting Supabase.
- Cloud errors never block play; the game shows a local-recovery status.
- Guest migration uploads and reads back the same session ID before marking
  the browser copy as account-owned.
- Completed sessions remain cloud history but are not resumable.
- Restart/start-new marks the previous cloud session abandoned.

To test guest resume: start a game, discard a tile, refresh `/game`, and
confirm the turn, hand, wall, discards, match scores and replay log resume.
Corrupt or change the schema version in storage and confirm `/game` redirects
safely to `/play`.

## SPA deployment

Vite is configured under `/mahjong-mcr/`. The build copies `index.html` to
`404.html`, giving GitHub Pages a fallback while preserving the pathname for
BrowserRouter. Other hosts need an equivalent rewrite to `index.html`.

## Development server

`npm run dev` accepts connections from this computer only. To open the game on
an iPad or phone on the same network, run `npm run dev:lan` from the repository
root, use the Network address it prints, and stop it when finished.

## Security headers

`packages/ui/public/_headers` is copied into the build and applied by
Cloudflare Pages. It stops other sites framing the game and limits what a page
may load to this site, the Supabase project and Cloudflare Turnstile. The
browser tests serve the build with the same headers
(`e2e/security-headers.spec.ts`).

- If the Supabase project changes, change its address in this file as well.
- A new outside service (fonts, images, analytics) must be added here first.
- GitHub Pages cannot send custom headers, so that copy of the site is not
  protected by them.

## Turnstile on the account forms

Sign-up, login and password reset send a Turnstile token to Supabase, which
checks it. Without `VITE_TURNSTILE_SITE_KEY` the forms show no check and work
as before. Supabase ignores tokens until its own setting is on, so turn that
on **last**:

1. **Cloudflare → Turnstile → Add widget.** Mode: Managed. Hostnames:
   `mymahjongguide.pages.dev`, `jkrothschild-bot.github.io` and `localhost`.
   Copy both keys. The site key is public; the secret key is not.
2. **Add the site key** as `VITE_TURNSTILE_SITE_KEY` in three places:
   Cloudflare Pages → Settings → Variables and Secrets (production and
   preview); GitHub → Settings → Secrets and variables → Actions → Variables;
   and `packages/ui/.env.local`.
3. **Publish**, or redeploy: the key is built in, so adding it alone changes
   nothing.
4. **Check both live sites.** The box appears on `/login`, `/register` and
   `/reset`, and login works.
5. **Wait a day**, so tabs still open on the old version are gone. They send no
   token and could not log in until refreshed.
6. **Supabase → Authentication → Attack Protection** (Bot and Abuse
   Protection). Turn on CAPTCHA protection, choose Turnstile, paste the
   **secret** key and save.
7. **Test at once** on both sites: login, sign-up and reset. If anything fails,
   turn the Supabase setting off; login recovers immediately.

People already logged in stay logged in: Supabase does not check session
refreshes. Any later tool that logs in with a password needs a token too.

Never put the secret key in the repository, a `VITE_` variable, Cloudflare
Pages or GitHub.

## Pre-launch owner checks

- Validate the RLS procedure above against the live Supabase project.
- Configure the final production origin and authentication redirects.
- Approve the privacy, terms and feedback wording and contact details.
- Run a final interaction check on a physical iPad in both orientations.

## Player report (administrators)

`/admin/players`, linked from the account menu for administrators, lists the
browsers in `analytics_events` and separates the administrator's own. Apply
`supabase/migrations/202612300001_player_report.sql`, then
`202612300002_player_report_country.sql`, then
`202612300003_player_report_time.sql` before deploying it.

- `analytics_events` stays unreadable to clients. The report uses database
  functions that check `user_roles` themselves, so hiding the link is not the
  protection.
- A browser is the administrator's own if they ever signed in on it, opened the
  report on it, or marked it with "This is me".
- Each event records a two-letter country code, never the IP address. It comes
  from Cloudflare's `cf-ipcountry` header, which Supabase passes on but does not
  document. Events from before the update have no country.
- Time counts only while the page is visible and the player has clicked, typed
  or scrolled in the last three minutes. Closing the page can lose up to about
  30 seconds. `/game` counts as playing; every page counts towards site time.
- Events are not sent from localhost or home-network addresses, so development
  and Playwright runs do not appear as players.

## Analytics and privacy

Analytics uses a random locally persisted visitor ID and no fingerprinting.
Events contain internal IDs and small product properties, not email, names or
hand contents. Client telemetry is untrusted and may be spammed; never use it
for security or financial logic. Final privacy policy, terms and feedback
wording require owner approval before public launch.
