"use client";

import Image, { type ImageLoaderProps } from "next/image";

const CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

const loader = ({ src, width }: ImageLoaderProps) =>
  `https://res.cloudinary.com/${CLOUD}/image/upload/f_auto,q_auto,c_limit,w_${width}/${src}`;

/** Shows a Cloudinary image from its path (products/<id>/<uuid>). */
export function CloudImage(props: Omit<React.ComponentProps<typeof Image>, "loader" | "src"> & { path: string }) {
  const { path, alt, ...rest } = props;
  return <Image loader={loader} src={path} alt={alt} {...rest} />;
}
