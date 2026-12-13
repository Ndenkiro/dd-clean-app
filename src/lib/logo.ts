/** Öffentliche URL eines Firmenlogos (Bucket „logos“ ist öffentlich lesbar). */
export const logoUrl = (path?: string | null) =>
  path ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${path}` : null;
