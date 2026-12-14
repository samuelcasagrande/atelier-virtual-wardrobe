import { useQuery } from '@tanstack/react-query'
import { getPrivateSignedUrls, type PrivateStudioBucket } from '@/lib/storage'

/**
 * Resolves and caches short-lived signed URLs for private Storage objects.
 * Refreshes automatically before the 1-hour signature expires.
 */
export function usePrivateSignedUrls(
  bucket: PrivateStudioBucket,
  paths: Array<string | null | undefined>,
  cacheBuster?: string | number
) {
  const normalizedPaths = Array.from(
    new Set(paths.filter((p): p is string => Boolean(p && p.trim())))
  ).sort()

  return useQuery({
    queryKey: ['private-signed-urls', bucket, normalizedPaths, cacheBuster ?? 'v1'],
    queryFn: () => getPrivateSignedUrls(bucket, normalizedPaths, 3600),
    enabled: normalizedPaths.length > 0,
    staleTime: 1000 * 60 * 45, // 45 min (well within 60-min signed URL TTL)
  })
}
