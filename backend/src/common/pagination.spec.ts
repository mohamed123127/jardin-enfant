import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  paginationQuerySchema,
  toPage,
  toSkipTake,
} from './pagination.js';

describe('paginationQuerySchema', () => {
  it('defaults to page 1 and page size 12', () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 12 });
    expect(DEFAULT_PAGE_SIZE).toBe(12);
  });

  it('reads numbers from query strings', () => {
    expect(paginationQuerySchema.parse({ page: '3', pageSize: '20' })).toEqual({
      page: 3,
      pageSize: 20,
    });
  });

  it('accepts the maximum page size and rejects above it', () => {
    expect(paginationQuerySchema.parse({ pageSize: '100' }).pageSize).toBe(
      MAX_PAGE_SIZE,
    );
    expect(paginationQuerySchema.safeParse({ pageSize: '101' }).success).toBe(
      false,
    );
  });

  it.each([
    { page: '0' },
    { page: '-1' },
    { page: '1.5' },
    { page: 'abc' },
    { pageSize: '0' },
    { pageSize: '-5' },
    { pageSize: '2.5' },
    { pageSize: 'abc' },
  ])('rejects %o', (query) => {
    expect(paginationQuerySchema.safeParse(query).success).toBe(false);
  });
});

describe('toSkipTake', () => {
  it('skips the previous pages', () => {
    expect(toSkipTake({ page: 1, pageSize: 12 })).toEqual({
      skip: 0,
      take: 12,
    });
    expect(toSkipTake({ page: 3, pageSize: 12 })).toEqual({
      skip: 24,
      take: 12,
    });
  });
});

describe('toPage', () => {
  const query = { page: 1, pageSize: 12 };

  it('has no pages when there are no items', () => {
    expect(toPage([], 0, query).meta).toEqual({
      page: 1,
      pageSize: 12,
      total: 0,
      totalPages: 0,
    });
  });

  it('counts an exact multiple of the page size', () => {
    expect(toPage([], 24, query).meta.totalPages).toBe(2);
  });

  it('rounds up when there is a remainder', () => {
    expect(toPage([], 25, query).meta.totalPages).toBe(3);
    expect(toPage([], 1, query).meta.totalPages).toBe(1);
  });

  it('keeps the requested page even when it is past the end', () => {
    const page = toPage([], 10, { page: 5, pageSize: 12 });
    expect(page.data).toEqual([]);
    expect(page.meta).toEqual({
      page: 5,
      pageSize: 12,
      total: 10,
      totalPages: 1,
    });
  });

  it('returns the data untouched', () => {
    expect(toPage([{ id: 1 }], 1, query).data).toEqual([{ id: 1 }]);
  });
});
