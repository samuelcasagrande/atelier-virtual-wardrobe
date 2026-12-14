import { supabase } from '@/lib/supabase'

export type PrivateStudioBucket =
  | 'mannequin-refs'
  | 'mannequin-renders'
  | 'wardrobe-items'
  | 'outfit-renders'

/**
 * Builds a user-scoped storage path `{userId}/{subpath}` required by
 * ATELIER's folder-isolated `storage.objects` RLS policies.
 */
export function buildUserStoragePath(userId: string, relativePath: string): string {
  const cleanRelative = relativePath.replace(/^\/+/, '')
  return `${userId}/${cleanRelative}`
}

/**
 * Uploads a client-compressed WebP blob to one of ATELIER's 4 private buckets.
 * Uses `upsert: true` (backed by SELECT + INSERT + UPDATE storage RLS policies).
 */
export async function uploadPrivateWebP(
  bucket: PrivateStudioBucket,
  objectPath: string,
  blob: Blob
): Promise<string> {
  const { data, error } = await supabase.storage.from(bucket).upload(objectPath, blob, {
    contentType: 'image/webp',
    cacheControl: '3600',
    upsert: true,
  })

  if (error) {
    throw new Error(error.message)
  }

  return data.path
}

/**
 * Permanently deletes one or more objects from a private bucket (LGPD instant deletion).
 */
export async function removePrivateObjects(
  bucket: PrivateStudioBucket,
  objectPaths: Array<string | null | undefined>
): Promise<void> {
  const cleanPaths = Array.from(
    new Set(objectPaths.filter((p): p is string => Boolean(p && p.trim())))
  )
  if (cleanPaths.length === 0) return

  const { error } = await supabase.storage.from(bucket).remove(cleanPaths)
  if (error) {
    throw new Error(error.message)
  }
}

/**
 * Generates a short-lived signed URL for a single private object.
 */
export async function getPrivateSignedUrl(
  bucket: PrivateStudioBucket,
  objectPath: string | null | undefined,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!objectPath) return null
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(objectPath, expiresInSeconds)

  if (error || !data?.signedUrl) {
    return null
  }
  return data.signedUrl
}

/**
 * Batch-generates short-lived signed URLs in a single round-trip.
 * Returns a map `{ [objectPath]: signedUrl }`.
 */
export async function getPrivateSignedUrls(
  bucket: PrivateStudioBucket,
  objectPaths: Array<string | null | undefined>,
  expiresInSeconds = 3600
): Promise<Record<string, string>> {
  const uniquePaths = Array.from(
    new Set(objectPaths.filter((p): p is string => Boolean(p && p.trim())))
  )
  if (uniquePaths.length === 0) return {}

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrls(uniquePaths, expiresInSeconds)

  if (error || !data) {
    return {}
  }

  const urlMap: Record<string, string> = {}
  for (const entry of data) {
    if (entry.path && entry.signedUrl) {
      urlMap[entry.path] = entry.signedUrl
    }
  }
  return urlMap
}
