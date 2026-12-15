import { supabase } from '@/lib/supabase'
import type { PrivateStudioBucket } from '@/lib/storage'
import { buildZipBlob, type ZipEntryInput } from '@/lib/zipBuilder'

export interface ExportProgress {
  phase: 'fetching_records' | 'downloading_photos' | 'building_zip' | 'done'
  completed: number
  total: number
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function fetchUserBackupPayload(userId: string) {
  const [
    profileRes,
    mannequinsRes,
    wardrobeRes,
    wishlistRes,
    outfitsRes,
    wearLogsRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase
      .from('mannequins')
      .select('*')
      .eq('user_id', userId)
      .order('version', { ascending: true }),
    supabase
      .from('wardrobe_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('wishlist_items')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('outfits')
      .select('*, outfit_items(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
    supabase
      .from('wear_logs')
      .select('*')
      .eq('user_id', userId)
      .order('worn_date', { ascending: false }),
  ])

  return {
    exported_at: new Date().toISOString(),
    app: 'ATELIER Virtual Wardrobe & Personal Styling Studio',
    schema_version: '1.0',
    profile: profileRes.data ?? null,
    mannequins: mannequinsRes.data ?? [],
    wardrobe_items: wardrobeRes.data ?? [],
    wishlist_items: wishlistRes.data ?? [],
    outfits: outfitsRes.data ?? [],
    wear_logs: wearLogsRes.data ?? [],
  }
}

export async function exportAtelierJsonOnly(userId: string): Promise<void> {
  const payload = await fetchUserBackupPayload(userId)
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  })
  const dateStamp = new Date().toISOString().slice(0, 10)
  triggerBlobDownload(blob, `atelier-backup-${dateStamp}.json`)
}

export async function exportAtelierFullZip(
  userId: string,
  onProgress?: (progress: ExportProgress) => void
): Promise<{ fileCount: number }> {
  onProgress?.({ phase: 'fetching_records', completed: 0, total: 1 })
  const payload = await fetchUserBackupPayload(userId)

  const photoTargets: Array<{ bucket: PrivateStudioBucket; path: string }> = []
  const addPath = (bucket: PrivateStudioBucket, path: string | null | undefined) => {
    if (path && path.trim()) {
      photoTargets.push({ bucket, path: path.trim() })
    }
  }

  for (const m of payload.mannequins) {
    addPath('mannequin-refs', m.ref_full_front_path)
    addPath('mannequin-refs', m.ref_full_side_path)
    addPath('mannequin-refs', m.ref_face_front_path)
    addPath('mannequin-refs', m.ref_face_left45_path)
    addPath('mannequin-refs', m.ref_face_right45_path)
    addPath('mannequin-renders', m.render_front_path)
    addPath('mannequin-renders', m.render_angle45_path)
    addPath('mannequin-renders', m.render_side_path)
  }

  for (const w of payload.wardrobe_items) {
    addPath('wardrobe-items', w.original_image_path)
    addPath('wardrobe-items', w.flatlay_image_path)
  }

  for (const wl of payload.wishlist_items) {
    addPath('wardrobe-items', wl.product_image_path)
    addPath('wardrobe-items', wl.flatlay_image_path)
  }

  for (const o of payload.outfits) {
    addPath('outfit-renders', o.render_front_path)
    addPath('outfit-renders', o.render_angle45_path)
    addPath('outfit-renders', o.render_side_path)
  }

  const dedupedTargets = Array.from(
    new Map(photoTargets.map((t) => [`${t.bucket}/${t.path}`, t])).values()
  )

  const encoder = new TextEncoder()
  const entries: ZipEntryInput[] = [
    {
      path: 'atelier-backup.json',
      data: encoder.encode(JSON.stringify(payload, null, 2)),
    },
  ]

  let completed = 0
  for (const target of dedupedTargets) {
    onProgress?.({
      phase: 'downloading_photos',
      completed,
      total: dedupedTargets.length,
    })
    const { data: blob } = await supabase.storage
      .from(target.bucket)
      .download(target.path)
    if (blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const cleanRel = target.path.startsWith(`${userId}/`)
        ? target.path.slice(userId.length + 1)
        : target.path
      entries.push({
        path: `photos/${target.bucket}/${cleanRel}`,
        data: bytes,
      })
    }
    completed += 1
  }

  onProgress?.({
    phase: 'building_zip',
    completed: dedupedTargets.length,
    total: dedupedTargets.length,
  })

  const zipBlob = buildZipBlob(entries)
  const dateStamp = new Date().toISOString().slice(0, 10)
  triggerBlobDownload(zipBlob, `atelier-backup-${dateStamp}.zip`)

  onProgress?.({
    phase: 'done',
    completed: dedupedTargets.length,
    total: dedupedTargets.length,
  })

  return { fileCount: entries.length }
}
