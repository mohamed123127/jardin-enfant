const CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

if (!CLOUD && typeof window !== 'undefined') {
  console.error(
    'NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME is not set: product images cannot load. Set it in dashboard/.env.local and restart the dev server.',
  );
}

/** Cloudinary delivery URL for an image path such as products/12/<uuid>. Null when the cloud name is missing. */
export function imageUrl(path: string, width = 400): string | null {
  if (!CLOUD) return null;
  return `https://res.cloudinary.com/${CLOUD}/image/upload/f_auto,q_auto,c_limit,w_${width}/${path}`;
}
