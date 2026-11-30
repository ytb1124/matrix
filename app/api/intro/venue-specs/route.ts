import { getIntroVenueSpecs } from '@/lib/intro-data';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const ids = new URL(request.url).searchParams.getAll('id');
  if (ids.length === 0 || ids.length > 2 || ids.some(id => !uuid.test(id))) {
    return new Response(null, { status: 400 });
  }

  const specs = await getIntroVenueSpecs([...new Set(ids.map(id => id.toLowerCase()))].sort());
  return specs ? Response.json(specs, { headers: { 'Cache-Control': 'public, max-age=60' } })
    : new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
}
