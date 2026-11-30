# MATRIX

Live site: [stagematrix.site](https://stagematrix.site)

I built MATRIX so that artists can compare the technical setup and rental cost of live venues in Hongdae, Hapjeong, Sangsu, and Mangwon on the same terms. The data comes from a research spreadsheet and lives in Supabase. If a value or a map location isn't confirmed, the site leaves it blank instead of guessing.

## What you can do

- Filter and sort venues by name, area, price by day of the week, capacity, in-house engineer, equipment, and parking
- Share or reload a filtered view, since filters are kept in the URL
- Switch between a list and a Naver map. Desktop shows both side by side; mobile shows a full-screen map
- Open a page for each venue, compare two to four venues, and see the lowest rental fee that can be confirmed
- As an admin: log in with Supabase Auth, add, edit, or delete venues, and edit technical info and equipment
- Upload, replace, and delete several images per venue through Supabase Storage
- Geocode addresses with Naver Maps when an address changes

## How the data is handled

The source spreadsheet lists eight venues. Its price cells often mix day of the week, month, and customer type in one cell, and equipment cells hold several values. Rows missing capacity, coordinates, or a check date are left as they are rather than filled in. For mixed prices, the original text stays in `rental_rates.raw_text`, and only a reviewed representative number goes into `price_krw`.

The area filter shows one field, `area_label`, based on the neighborhood people actually use: `Hongdae`, `Hapjeong`, `Sangsu`, `Mangwon`, or `Other` (stored in Korean). The administrative district is kept separately in `neighborhood`.

## Supabase setup

1. Run [supabase/schema.sql](supabase/schema.sql) in the SQL Editor of your Supabase project.
2. Create an admin account under Authentication.
3. Add that user's UUID to `admin_users` with [supabase/finalize_setup.sql](supabase/finalize_setup.sql).

```sql
insert into public.admin_users (user_id)
values ('admin-auth-users-uuid');
```

4. Check the `venue-images` public bucket and the Storage policies that `schema.sql` created.
5. Review the converted spreadsheet data, then load it into `venues`, `rental_rates`, and the related tables with `scripts/seed-supabase.ts`.

Row-level security lets anyone read public data, but only logged-in users listed in `admin_users` can change venues, prices, equipment, or images. Changes saved in `/admin` show up on the next page load. No redeploy is needed.

## Naver Maps setup

Turn on Dynamic Map and Geocoding for the Maps service in Naver Cloud Platform.

1. Register your production domain and local dev address as Web Service URLs for the Dynamic Map client ID.
2. Issue a Geocoding client ID and secret for server-side use.
3. Normalize the addresses, then run this script once:

```bash
NAVER_MAPS_GEOCODING_CLIENT_ID=... \
NAVER_MAPS_GEOCODING_CLIENT_SECRET=... \
npx tsx scripts/geocode-venues.ts data/import/venues.json data/import/venues.geocoded.json
```

The script only re-requests rows whose address hash (SHA-256) has changed. Set `location_verified=true` only after a person has checked that `geocoded_address` matches the original address. The map shows a venue only when `location_verified=true` and both latitude and longitude exist.

## Environment variables

Locally, put them in `.env.local` or `.dev.vars`. In production, set them as Cloudflare Build Variables and Worker Runtime Variables. Never commit secret keys.

```text
# Safe to expose in the browser. RLS protects writes.
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

# Naver Maps JavaScript map. The client ID is public, so restrict its allowed domains.
NEXT_PUBLIC_NAVER_MAP_CLIENT_ID=

# Only for the local geocoding script. Never expose in the browser.
NAVER_MAPS_GEOCODING_CLIENT_ID=
NAVER_MAPS_GEOCODING_CLIENT_SECRET=
```

`SUPABASE_SECRET_KEY` is optional and only used for local admin jobs like the first import and geocoding. The running site and the browser never get it.

Step-by-step guides (in Korean): [SUPABASE_SETUP.md](SUPABASE_SETUP.md), [NAVER_MAP_SETUP.md](NAVER_MAP_SETUP.md), [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md).

## Importing the spreadsheet

```bash
python scripts/import_venues.py /path/to/hongdae_venue_research_0919.xlsx data/import
```

The original file is never modified. Prices that are too risky to split automatically are written to `import_warnings.json` for manual review.

## Run locally

```bash
npm ci
npm run dev
```

## Deploy to Cloudflare Workers

```bash
npm run check:vinext
npm run build:cloudflare
npm run deploy:cloudflare
```

For automatic deploys from GitHub and connecting a custom domain, see [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md).

## Layout

```text
app/                        List, detail, and admin screens (App Router)
components/                 Search, Naver map, admin, and cost calculator UI
lib/venue-data.ts           Reads from Supabase, falls back to the spreadsheet data
lib/venues.ts               Fallback data used before the environment is set up
scripts/import_venues.py    Spreadsheet to normalized JSON
scripts/seed-supabase.ts    Loads reviewed research data into Supabase
scripts/geocode-supabase.ts Geocodes addresses with Naver and saves them to Supabase
supabase/schema.sql         PostgreSQL tables, RLS, and Storage policies
DESIGN_SYSTEM.md            UI guidelines for MATRIX
```
