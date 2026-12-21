import { randomUUID } from 'node:crypto';

/** Every image of a product lives in its own folder: products/<id>/<random>. */
export function newImagePath(productId: number): string {
  return `products/${productId}/${randomUUID()}`;
}

export function isImagePathOf(productId: number, path: string): boolean {
  return new RegExp(`^products/${productId}/[A-Za-z0-9-]{36}$`).test(path);
}
