import { useQuery } from '@tanstack/react-query';

import { getApiInfo } from '@manhwa/api/endpoints/meta';
import { STALE } from '@manhwa/shared/constants/query';

import { queryKeys } from '../query/keys';

const DEFAULT_DOCS_URL = 'https://pornhwadb.com/docs';

/** API version and documentation links from GET /api/v1 (no key needed). */
export function useApiInfo() {
  const query = useQuery({
    queryKey: queryKeys.meta,
    queryFn: async () => (await getApiInfo()).data,
    staleTime: STALE.meta,
  });

  const docs = query.data?.docs;
  return {
    version: query.data?.version ?? null,
    docsUrl: docs && docs.startsWith('https://') ? docs : DEFAULT_DOCS_URL,
    isPending: query.isPending,
    isError: query.isError,
  };
}
