import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFullProduct, productsApi, type ProductFilters, saveProductChanges, type NewProductDraft, type ProductChanges } from '../services/products.api';
import type { ProductDetail, ProductInput } from '@/lib/types';

export const PRODUCTS_KEY = 'products';

export function useProducts(page: number, pageSize: number, filters: ProductFilters = {}) {
  return useQuery({
    queryKey: [PRODUCTS_KEY, 'list', page, pageSize, filters],
    queryFn: () => productsApi.list(page, pageSize, filters),
    placeholderData: keepPreviousData,
  });
}

/** Every product, for pickers. The backend gives at most 100 per page, so this reads them page by page. */
export function useAllProducts() {
  return useQuery({
    queryKey: [PRODUCTS_KEY, 'all'],
    queryFn: async () => {
      const first = await productsApi.list(1, 100);
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, first.meta.totalPages - 1) }, (_, i) => productsApi.list(i + 2, 100)),
      );
      return [first, ...rest].flatMap((page) => page.data);
    },
  });
}

export function useProduct(id: number | null) {
  return useQuery({
    queryKey: [PRODUCTS_KEY, 'detail', id],
    queryFn: () => productsApi.get(id as number),
    enabled: id != null,
  });
}

/** Every product mutation refreshes the list and the open product. */
function useProductMutation<TVars, TData>(fn: (vars: TVars) => Promise<TData>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [PRODUCTS_KEY] }),
  });
}

export const useCreateProduct = () =>
  useProductMutation((data: Partial<ProductInput>) => productsApi.create(data));

export const useUpdateProduct = () =>
  useProductMutation(({ id, data }: { id: number; data: Partial<ProductInput> }) =>
    productsApi.update(id, data),
  );

export const useDeleteProduct = () =>
  useProductMutation((id: number) => productsApi.remove(id));

export const useAddVariant = (productId: number) =>
  useProductMutation((data: { sizeId: number; colorId: number; stock: number }) =>
    productsApi.addVariant(productId, data),
  );

export const useSetStock = (productId: number) =>
  useProductMutation(({ variantId, stock }: { variantId: number; stock: number }) =>
    productsApi.setStock(productId, variantId, stock),
  );

export const useRemoveVariant = (productId: number) =>
  useProductMutation((variantId: number) => productsApi.removeVariant(productId, variantId));

export const useUploadImage = (productId: number) =>
  useProductMutation(
    ({ file, colorId, isMain }: { file: File; colorId: number | null; isMain: boolean }) =>
      productsApi.uploadImage(productId, file, colorId, isMain),
  );

export const useUpdateImage = (productId: number) =>
  useProductMutation(
    ({ imageId, data }: { imageId: number; data: { colorId?: number | null; isMain?: boolean } }) =>
      productsApi.updateImage(productId, imageId, data),
  );

export const useRemoveImage = (productId: number) =>
  useProductMutation((imageId: number) => productsApi.removeImage(productId, imageId));

export const useCreateFullProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ draft, onProgress }: { draft: NewProductDraft; onProgress: (m: string) => void }) =>
      createFullProduct(draft, onProgress),
    // Also after a partial failure: the product exists.
    onSettled: () => queryClient.invalidateQueries({ queryKey: [PRODUCTS_KEY] }),
  });
};

export const useSaveProductChanges = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      original,
      draft,
      onProgress,
    }: {
      original: ProductDetail;
      draft: ProductChanges;
      onProgress: (m: string) => void;
    }) => saveProductChanges(original, draft, onProgress),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [PRODUCTS_KEY] }),
  });
};

export const useMoveProduct = () =>
  useProductMutation(({ id, position }: { id: number; position: number }) => productsApi.move(id, position));
