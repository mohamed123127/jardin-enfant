import { z } from 'zod';

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
});

/** Pagination plus the filters of the product list. The store asks for visible products only. */
export const productListQuerySchema = paginationQuerySchema.extend({
  visible: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  /** Part of the name, or the barcode. */
  q: z.string().trim().max(100).optional(),
  categoryId: z.coerce.number().int().min(1).optional(),
  gender: z.enum(['boy', 'girl', 'unisex']).optional(),
  /** in: something can be bought. out: sold out. */
  stock: z.enum(['in', 'out']).optional(),
  promo: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z
    .enum(['position', 'newest', 'oldest', 'price_asc', 'price_desc', 'name_asc', 'name_desc'])
    .default('position'),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Page<T> {
  data: T[];
  meta: PageMeta;
}

export function toSkipTake({ page, pageSize }: PaginationQuery) {
  return { skip: (page - 1) * pageSize, take: pageSize };
}

export function toPage<T>(
  data: T[],
  total: number,
  { page, pageSize }: PaginationQuery,
): Page<T> {
  return {
    data,
    meta: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  };
}
