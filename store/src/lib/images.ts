const CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

/** Cloudinary delivery URL for an image path such as products/12/<uuid>. */
export function imageUrl(path: string, width = 800) {
  return `https://res.cloudinary.com/${CLOUD}/image/upload/f_auto,q_auto,c_limit,w_${width}/${path}`;
}
