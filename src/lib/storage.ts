import { supabase } from '@/lib/supabase'

export type PrivateStudioBucket =
  | 'mannequin-refs'
  | 'mannequin-renders'
  | 'wardrobe-items'
  | 'outfit-renders'

/**
 * Generates a short-lived signed URL for an object inside one of ATELIER's
 * 4 strictly private Storage buckets.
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
 * Builds a user-scoped storage path `{userId}/{subpath}` required by
 * ATELIER's folder-isolated `storage.objects` RLS policies.
 */
export function buildUserStoragePath(userId: string, relativePath: string): string {
  const cleanRelative = relativePath.replace(/^\/+/, '')
  return `${userId}/${cleanRelative}`
}
