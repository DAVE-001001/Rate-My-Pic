# Rate My Pic

A clean starter web app for photo sharing and 1–10 ratings, built with Next.js + Supabase.

## Included
- Public landing page and picture explore page
- Email/password signup and login
- User dashboard
- Upload pictures to Supabase Storage
- Shareable photo URLs
- 1–10 ratings (one rating per account per photo; users can update their rating)
- Owner dashboard displays voter names, scores and dates
- Basic admin overview (role-protected)
- Supabase SQL schema and storage policies

## Setup

1. Install Node.js 20.9+.
2. Create a Supabase project at https://supabase.com.
3. In Supabase SQL Editor, run `supabase/schema.sql`.
4. In Supabase Project Settings -> API, copy Project URL and anon/public key.
5. Copy `.env.example` to `.env.local` and fill in the two values.
6. In the terminal:

```bash
npm install
npm run dev
```

7. Open http://localhost:3000

## Make your account an admin

After signing up once, run this in Supabase SQL Editor, replacing the email:

```sql
update public.profiles p
set role = 'admin'
from auth.users u
where p.id = u.id and u.email = 'YOUR_EMAIL@example.com';
```

Then log out and log back in. Open `/admin`.

## Important production notes

- Configure Supabase Auth email confirmation and your deployed redirect URLs.
- Add your Vercel production URL to Supabase Auth URL Configuration.
- Use the anon key only in the browser; never expose the service-role key.
- Rating rows are protected by Supabase RLS: only the photo owner, the voter, and admins can read individual voter details. Public pages use a database function that returns only the average and vote count.
- Add rate limiting, moderation/reporting, image deletion/storage cleanup, and abuse prevention before opening to a large public audience.
- Competition/battle mode is intentionally left for a later version, as requested.
