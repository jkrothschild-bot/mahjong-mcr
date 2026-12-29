# "Delete my account": proposed design

Status: design, 2026-12-29. Nothing here is built.

## What the player does

1. On the Account page, chooses **Delete my account**.
2. Reads what goes: the account, saved games, learning progress and activity
   linked to the account. It cannot be undone.
3. Enters their password, passes the Turnstile check and presses **Delete
   permanently**.
4. Lands on the homepage, logged out, with "Your account has been deleted."
   Guest play still works.

If it fails, the account is untouched and the page says so.

## How it works

The browser must not be able to delete accounts, and deleting a login needs
Supabase's admin key. A small Supabase Edge Function, `delete-account`, does it:

1. The browser logs in again with the password just entered, which gives a new
   access token, and calls the function with it.
2. The function verifies the token with Supabase, and refuses if the password
   login recorded in it (the `amr` claim) is more than five minutes old. A
   stolen or forgotten open session is therefore not enough.
3. It refuses administrator accounts; those are deleted by hand.
4. It deletes the user ID **taken from the verified token**. It accepts no ID or
   email in the request, so nobody can name someone else's account.
5. The browser clears its saved login, that player's local game, learning
   progress and analytics visitor ID.

The function accepts calls only from our own sites, and logs success or failure
without email addresses.

## The secret key

Supabase supplies the admin key to Edge Functions on its own servers. It is
never copied into the repository, a `VITE_` variable, Cloudflare or GitHub, and
the function never returns it or logs it.

## Database change needed first

Profiles, roles and saved games already disappear with the login. Analytics
rows do not: today they stay, with the user ID blanked but the browser's visitor
ID kept. Changing that link to `on delete cascade` makes one deletion remove
everything together or nothing at all. Tried in a throwaway Postgres on
2026-12-29: no linked rows remained.

Activity from before login was never linked to the account, so it stays.
Clearing the visitor ID stops anything new being connected to it.

## Limits to accept

- An access token already issued can last up to an hour, but there is no data
  left to read, and saves are refused because the user no longer exists.
- Supabase backups keep the data until they expire. The privacy page should say
  so.
- A player who forgot their password resets it first.

## Alternative considered

A database function that lets a player delete their own login would need no
admin key at all. It writes directly to Supabase's internal login tables, which
Supabase may change, so the Edge Function is the safer long-term choice.

## Tests before release

- Player A cannot delete player B, whatever the request contains.
- No token, an expired token, and an old login are each refused.
- A wrong password deletes nothing.
- An administrator is refused.
- Afterwards, no rows for that user remain and the login no longer works.
- The built site contains no secret key.

## Owner decisions, 2026-12-29

1. Activity linked to the account is deleted with it, not anonymised.
2. Deletion is immediate, with no grace period.
