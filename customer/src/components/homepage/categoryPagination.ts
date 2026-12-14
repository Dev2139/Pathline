export interface OrderedCategoryLike {
  name: string;
  displayOrder?: number;
}

export function sortCategoriesByDisplayOrder<T extends OrderedCategoryLike>(categories: T[]): T[] {
  return [...categories].sort(
    (a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999) || a.name.localeCompare(b.name),
  );
}

export interface PaginatedSlice<T> {
  items: T[];
  page: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  totalCount: number;
  emptySlots: number;
}

export function paginateCategories<T>(
  categories: T[],
  requestedPage: number,
  pageSize: number,
): PaginatedSlice<T> {
  const safeSize = Math.max(1, pageSize);
  const totalCount = categories.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
  const page = Math.max(0, Math.min(requestedPage, totalPages - 1));
  const startIndex = page * safeSize;
  const items = categories.slice(startIndex, startIndex + safeSize);
  const endIndex = startIndex + items.length;
  const emptySlots = items.length > 0 && items.length < safeSize ? safeSize - items.length : 0;

  return {
    items,
    page,
    totalPages,
    startIndex,
    endIndex,
    totalCount,
    emptySlots,
  };
}
