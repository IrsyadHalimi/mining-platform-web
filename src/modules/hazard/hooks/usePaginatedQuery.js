import { apiRequest } from '../api/client';
import { createPaginatedQuery } from '@shared/hooks/createPaginatedQuery';

export const usePaginatedQuery = createPaginatedQuery(apiRequest);
