import { PaginatedResult, PaginationOptions } from '../interfaces';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export interface NormalizedPagination {
  page: number;
  limit: number;
  skip: number;
  sort: Record<string, 1 | -1>;
}

export const normalizePagination = (
  options: PaginationOptions = {},
  defaultSortBy = 'createdAt',
  allowedSortFields?: readonly string[],
): NormalizedPagination => {
  const page = Math.max(DEFAULT_PAGE, Math.floor(options.page ?? DEFAULT_PAGE));
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, Math.floor(options.limit ?? DEFAULT_LIMIT)),
  );
  const skip = (page - 1) * limit;

  const requestedSortBy = options.sortBy ?? defaultSortBy;
  const sortBy =
    allowedSortFields && !allowedSortFields.includes(requestedSortBy)
      ? defaultSortBy
      : requestedSortBy;
  const sortOrder: 1 | -1 = options.sortOrder === 'asc' ? 1 : -1;

  return {
    page,
    limit,
    skip,
    sort: { [sortBy]: sortOrder },
  };
};

export const buildPaginatedResult = <T>(
  items: T[],
  totalItems: number,
  page: number,
  limit: number,
): PaginatedResult<T> => {
  const totalPages = Math.max(1, Math.ceil(totalItems / limit));

  return {
    items,
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
};
