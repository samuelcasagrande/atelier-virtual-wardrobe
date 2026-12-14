import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { compressImageToWebP, type CompressedWebPResult } from '@/lib/imageCompression'
import {
  buildUserStoragePath,
  removePrivateObjects,
  uploadPrivateWebP,
} from '@/lib/storage'
import type { Database, MannequinRow } from '@/types/database'

type MannequinUpdate = Database['public']['Tables']['mannequins']['Update']

export type ReferencePhotoSlotKey =
  | 'full_front'
  | 'full_side'
  | 'face_front'
  | 'face_left45'
  | 'face_right45'

export type MannequinRenderAngleKey = 'front' | 'angle45' | 'side'

export interface AiMannequinRenderResult {
  status: 'rendered' | 'manual_bridge'
  provider: 'gemini' | 'manual_bridge'
  angle: MannequinRenderAngleKey
  model?: string
  storage_path?: string
  signed_url?: string | null
  prompt?: string
  reason?: string
}

const REF_COLUMN_MAP: Record<
  ReferencePhotoSlotKey,
  | 'ref_full_front_path'
  | 'ref_full_side_path'
  | 'ref_face_front_path'
  | 'ref_face_left45_path'
  | 'ref_face_right45_path'
> = {
  full_front: 'ref_full_front_path',
  full_side: 'ref_full_side_path',
  face_front: 'ref_face_front_path',
  face_left45: 'ref_face_left45_path',
  face_right45: 'ref_face_right45_path',
}

const RENDER_COLUMN_MAP: Record<
  MannequinRenderAngleKey,
  'render_front_path' | 'render_angle45_path' | 'render_side_path'
> = {
  front: 'render_front_path',
  angle45: 'render_angle45_path',
  side: 'render_side_path',
}

export function getReferenceSlotPath(
  mannequin: MannequinRow | null | undefined,
  slotKey: ReferencePhotoSlotKey
): string | null {
  if (!mannequin) return null
  return mannequin[REF_COLUMN_MAP[slotKey]] ?? null
}

export function countUploadedReferencePhotos(
  mannequin: MannequinRow | null | undefined
): number {
  if (!mannequin) return 0
  return (Object.keys(REF_COLUMN_MAP) as ReferencePhotoSlotKey[]).filter((slot) =>
    Boolean(getReferenceSlotPath(mannequin, slot))
  ).length
}

export function useMannequinStudio() {
  const { user, refreshProfile } = useAuth()
  const queryClient = useQueryClient()
  const [urlNonce, setUrlNonce] = useState<number>(() => Date.now())

  const mannequinsQuery = useQuery({
    queryKey: ['mannequins', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<MannequinRow[]> => {
      if (!user) return []
      const { data, error } = await supabase
        .from('mannequins')
        .select('*')
        .eq('user_id', user.id)
        .order('version', { ascending: false })

      if (error) throw new Error(error.message)
      return data ?? []
    },
  })

  const mannequins = mannequinsQuery.data ?? []
  const activeMannequin = mannequins.find((m) => m.is_active) ?? null
  const draftMannequin =
    mannequins.find(
      (m) =>
        m.status === 'draft' ||
        m.status === 'rendering' ||
        m.status === 'pending_approval'
    ) ?? null
  const workingMannequin = draftMannequin ?? activeMannequin ?? mannequins[0] ?? null

  const ensureDraftMannequin = async (): Promise<MannequinRow> => {
    if (!user) throw new Error('You must be signed in.')
    if (draftMannequin) return draftMannequin

    const maxVersion = mannequins.reduce((max, m) => Math.max(max, m.version), 0)
    const nextVersion = maxVersion + 1

    // Carry forward existing reference photo paths when starting a new version
    const seedRefs = activeMannequin
      ? {
          ref_full_front_path: activeMannequin.ref_full_front_path,
          ref_full_side_path: activeMannequin.ref_full_side_path,
          ref_face_front_path: activeMannequin.ref_face_front_path,
          ref_face_left45_path: activeMannequin.ref_face_left45_path,
          ref_face_right45_path: activeMannequin.ref_face_right45_path,
        }
      : {}

    const { data, error } = await supabase
      .from('mannequins')
      .insert({
        user_id: user.id,
        version: nextVersion,
        is_active: false,
        status: 'draft',
        ...seedRefs,
      })
      .select('*')
      .single()

    if (error || !data) {
      throw new Error(error?.message || 'Could not initialize mannequin draft.')
    }

    await queryClient.invalidateQueries({ queryKey: ['mannequins', user.id] })
    return data
  }

  const uploadReferenceMutation = useMutation({
    mutationFn: async ({
      slotKey,
      file,
    }: {
      slotKey: ReferencePhotoSlotKey
      file: File
    }): Promise<{ path: string; compression: CompressedWebPResult }> => {
      if (!user) throw new Error('Not authenticated.')
      const target = await ensureDraftMannequin()
      const compressed = await compressImageToWebP(file, {
        maxDimension: 1200,
        quality: 0.86,
      })

      const storagePath = buildUserStoragePath(
        user.id,
        `v${target.version}/ref_${slotKey}.webp`
      )
      await uploadPrivateWebP('mannequin-refs', storagePath, compressed.blob)

      const columnName = REF_COLUMN_MAP[slotKey]
      const patch: MannequinUpdate = { [columnName]: storagePath }
      const { error } = await supabase
        .from('mannequins')
        .update(patch)
        .eq('id', target.id)

      if (error) throw new Error(error.message)
      return { path: storagePath, compression: compressed }
    },
    onSuccess: async () => {
      setUrlNonce(Date.now())
      await queryClient.invalidateQueries({ queryKey: ['mannequins', user?.id] })
      await queryClient.invalidateQueries({
        queryKey: ['private-signed-urls', 'mannequin-refs'],
      })
    },
  })

  const deleteReferenceMutation = useMutation({
    mutationFn: async (slotKey: ReferencePhotoSlotKey): Promise<void> => {
      if (!user || !workingMannequin) return
      const existingPath = getReferenceSlotPath(workingMannequin, slotKey)
      if (existingPath) {
        await removePrivateObjects('mannequin-refs', [existingPath])
      }
      const columnName = REF_COLUMN_MAP[slotKey]
      const patch: MannequinUpdate = { [columnName]: null }
      const { error } = await supabase
        .from('mannequins')
        .update(patch)
        .eq('id', workingMannequin.id)

      if (error) throw new Error(error.message)
    },
    onSuccess: async () => {
      setUrlNonce(Date.now())
      await queryClient.invalidateQueries({ queryKey: ['mannequins', user?.id] })
      await queryClient.invalidateQueries({
        queryKey: ['private-signed-urls', 'mannequin-refs'],
      })
    },
  })

  const deleteAllReferencesMutation = useMutation({
    mutationFn: async (): Promise<void> => {
      if (!user || mannequins.length === 0) return
      const allRefPaths = mannequins.flatMap((m) => [
        m.ref_full_front_path,
        m.ref_full_side_path,
        m.ref_face_front_path,
        m.ref_face_left45_path,
        m.ref_face_right45_path,
      ])
      await removePrivateObjects('mannequin-refs', allRefPaths)

      const { error } = await supabase
        .from('mannequins')
        .update({
          ref_full_front_path: null,
          ref_full_side_path: null,
          ref_face_front_path: null,
          ref_face_left45_path: null,
          ref_face_right45_path: null,
        })
        .eq('user_id', user.id)

      if (error) throw new Error(error.message)
    },
    onSuccess: async () => {
      setUrlNonce(Date.now())
      await queryClient.invalidateQueries({ queryKey: ['mannequins', user?.id] })
      await queryClient.invalidateQueries({
        queryKey: ['private-signed-urls', 'mannequin-refs'],
      })
    },
  })

  const uploadRenderAngleMutation = useMutation({
    mutationFn: async ({
      angleKey,
      fileOrBlob,
    }: {
      angleKey: MannequinRenderAngleKey
      fileOrBlob: File | Blob
    }): Promise<string> => {
      if (!user) throw new Error('Not authenticated.')
      const target = await ensureDraftMannequin()

      const webpBlob =
        fileOrBlob instanceof File && fileOrBlob.type !== 'image/webp'
          ? (
              await compressImageToWebP(fileOrBlob, {
                maxDimension: 1400,
                quality: 0.9,
              })
            ).blob
          : fileOrBlob

      const storagePath = buildUserStoragePath(
        user.id,
        `v${target.version}/render_${angleKey}.webp`
      )
      await uploadPrivateWebP('mannequin-renders', storagePath, webpBlob)

      const columnName = RENDER_COLUMN_MAP[angleKey]
      const patch: MannequinUpdate = {
        [columnName]: storagePath,
        status: 'pending_approval',
      }
      const { error } = await supabase
        .from('mannequins')
        .update(patch)
        .eq('id', target.id)

      if (error) throw new Error(error.message)
      return storagePath
    },
    onSuccess: async () => {
      setUrlNonce(Date.now())
      await queryClient.invalidateQueries({ queryKey: ['mannequins', user?.id] })
      await queryClient.invalidateQueries({
        queryKey: ['private-signed-urls', 'mannequin-renders'],
      })
    },
  })

  const generateAiAngleMutation = useMutation({
    mutationFn: async (
      angleKey: MannequinRenderAngleKey
    ): Promise<AiMannequinRenderResult> => {
      if (!user) throw new Error('Not authenticated.')
      const target = workingMannequin ?? (await ensureDraftMannequin())

      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error('Your session expired. Please sign in again.')
      }

      const { data, error } = await supabase.functions.invoke<
        AiMannequinRenderResult & { error?: string }
      >('ai-render-studio', {
        body: {
          action: 'generate_mannequin',
          mannequin_id: target.id,
          angle: angleKey,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      })

      if (error) {
        let detailedMessage = error.message || 'AI render studio request failed.'
        try {
          const ctx = (error as { context?: Response }).context
          if (ctx && typeof ctx.json === 'function') {
            const payload = (await ctx.json()) as { error?: string; message?: string }
            if (payload.error || payload.message) {
              detailedMessage = payload.error || payload.message || detailedMessage
            }
          }
        } catch {
          // Keep original error message
        }
        throw new Error(detailedMessage)
      }
      if (!data) {
        throw new Error('Empty response from AI render studio.')
      }
      if (data.error) {
        throw new Error(data.error)
      }

      return data
    },
    onSuccess: async (result) => {
      if (result.status === 'rendered') {
        setUrlNonce(Date.now())
        await queryClient.invalidateQueries({ queryKey: ['mannequins', user?.id] })
        await queryClient.invalidateQueries({
          queryKey: ['private-signed-urls', 'mannequin-renders'],
        })
      }
    },
  })

  const approveMannequinMutation = useMutation({
    mutationFn: async (mannequinId?: string): Promise<MannequinRow> => {
      if (!user) throw new Error('Not authenticated.')
      const target =
        (mannequinId ? mannequins.find((m) => m.id === mannequinId) : null) ??
        workingMannequin ??
        (await ensureDraftMannequin())

      // Archive any currently active mannequin first to preserve version history
      await supabase
        .from('mannequins')
        .update({ is_active: false, status: 'archived' })
        .eq('user_id', user.id)
        .eq('is_active', true)
        .neq('id', target.id)

      const nowIso = new Date().toISOString()
      const { data: approved, error: approveError } = await supabase
        .from('mannequins')
        .update({
          is_active: true,
          status: 'approved',
          approved_at: nowIso,
          last_qa_verified_at: nowIso,
        })
        .eq('id', target.id)
        .select('*')
        .single()

      if (approveError || !approved) {
        throw new Error(approveError?.message || 'Could not approve mannequin.')
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .update({ onboarding_completed: true })
        .eq('id', user.id)

      if (profileError) {
        throw new Error(profileError.message)
      }

      await refreshProfile()
      return approved
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['mannequins', user?.id] })
    },
  })

  return {
    mannequins,
    activeMannequin,
    draftMannequin,
    workingMannequin,
    isLoading: mannequinsQuery.isLoading,
    urlNonce,
    ensureDraftMannequin,
    uploadReferencePhoto: uploadReferenceMutation.mutateAsync,
    isUploadingReference: uploadReferenceMutation.isPending,
    deleteReferencePhoto: deleteReferenceMutation.mutateAsync,
    isDeletingReference: deleteReferenceMutation.isPending,
    deleteAllReferencePhotos: deleteAllReferencesMutation.mutateAsync,
    isDeletingAllReferences: deleteAllReferencesMutation.isPending,
    uploadRenderAngle: uploadRenderAngleMutation.mutateAsync,
    isUploadingRender: uploadRenderAngleMutation.isPending,
    generateAiMannequinAngle: generateAiAngleMutation.mutateAsync,
    isGeneratingAiAngle: generateAiAngleMutation.isPending,
    approveMannequin: approveMannequinMutation.mutateAsync,
    isApprovingMannequin: approveMannequinMutation.isPending,
  }
}
