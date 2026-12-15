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
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import type {
  Database,
  GarmentCategory,
  LaundryStatus,
  WardrobeItemRow,
} from '@/types/database'

export type WardrobeItemInsert = Omit<
  Database['public']['Tables']['wardrobe_items']['Insert'],
  'user_id'
>
export type WardrobeItemUpdate =
  Database['public']['Tables']['wardrobe_items']['Update']

export interface ExtractedProductData {
  status: 'extracted' | 'blocked' | 'error'
  source_layer?: string
  http_status?: number
  store_name?: string
  domain?: string
  product_url?: string
  name?: string
  brand?: string
  category?: GarmentCategory
  image_url?: string | null
  stored_image_path?: string | null
  signed_image_url?: string | null
  pix_price?: number | null
  card_price?: number | null
  installments_text?: string | null
  variant_sku?: string | null
  variant_color_name?: string | null
  in_stock?: boolean
  message?: string
  error?: string
}

export interface AutoTagResult {
  status: 'tagged' | 'error'
  model?: string
  error?: string
  tags?: {
    name?: string
    category?: GarmentCategory
    subcategory?: string
    color_name?: string
    dominant_hex?: string
    fabric_notes?: string
    weather_tags?: string[]
    occasion_tags?: string[]
    detected_items?: string[]
  }
}

export interface FlatlayGenerationResult {
  status: 'rendered' | 'manual_bridge' | 'error'
  provider?: 'gemini' | 'manual_bridge'
  model?: string
  flatlay_image_path?: string
  signed_url?: string | null
  prompt?: string
  reason?: string
  error?: string
}

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session?.access_token) {
    throw new Error('Your session expired. Please sign in again.')
  }
  return session.access_token
}

async function unwrapInvokeError(error: unknown, fallback: string): Promise<string> {
  if (!error || typeof error !== 'object') return fallback
  const errObj = error as { message?: string; context?: Response }
  try {
    if (errObj.context && typeof errObj.context.json === 'function') {
      const parsed = (await errObj.context.json()) as {
        error?: string
        message?: string
      }
      if (parsed.error || parsed.message) {
        return parsed.error || parsed.message || fallback
      }
    }
  } catch {
    // ignore JSON parse failure
  }
  return errObj.message || fallback
}

export function useWardrobe() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [urlNonce, setUrlNonce] = useState<number>(() => Date.now())

  const itemsQuery = useQuery({
    queryKey: ['wardrobe-items', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<WardrobeItemRow[]> => {
      if (!user) return []
      const { data, error } = await supabase
        .from('wardrobe_items')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return data ?? []
    },
  })

  const items = itemsQuery.data ?? []

  const imagePaths = items.flatMap((item) => [
    item.flatlay_image_path,
    item.original_image_path,
  ])

  const { data: signedUrlMap = {} } = usePrivateSignedUrls(
    'wardrobe-items',
    imagePaths,
    urlNonce
  )

  const createItemMutation = useMutation({
    mutationFn: async (payload: WardrobeItemInsert): Promise<WardrobeItemRow> => {
      if (!user) throw new Error('Not authenticated.')
      const { data, error } = await supabase
        .from('wardrobe_items')
        .insert({ ...payload, user_id: user.id })
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(error?.message || 'Could not save wardrobe item.')
      }
      return data
    },
    onSuccess: async () => {
      setUrlNonce(Date.now())
      await queryClient.invalidateQueries({ queryKey: ['wardrobe-items', user?.id] })
    },
  })

  const updateItemMutation = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string
      patch: WardrobeItemUpdate
    }): Promise<WardrobeItemRow> => {
      if (!user) throw new Error('Not authenticated.')
      const { data, error } = await supabase
        .from('wardrobe_items')
        .update(patch)
        .eq('id', id)
        .eq('user_id', user.id)
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(error?.message || 'Could not update wardrobe item.')
      }
      return data
    },
    onSuccess: async () => {
      setUrlNonce(Date.now())
      await queryClient.invalidateQueries({ queryKey: ['wardrobe-items', user?.id] })
    },
  })

  const deleteItemMutation = useMutation({
    mutationFn: async (item: WardrobeItemRow): Promise<void> => {
      if (!user) throw new Error('Not authenticated.')
      await removePrivateObjects('wardrobe-items', [
        item.original_image_path,
        item.flatlay_image_path,
      ])

      const { error } = await supabase
        .from('wardrobe_items')
        .delete()
        .eq('id', item.id)
        .eq('user_id', user.id)

      if (error) throw new Error(error.message)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wardrobe-items', user?.id] })
    },
  })

  const setLaundryStatusMutation = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string
      status: LaundryStatus
    }): Promise<WardrobeItemRow> => {
      if (!user) throw new Error('Not authenticated.')
      // In humid Curitiba weather, drying typically takes ~18 hours
      const dryingReadyAt =
        status === 'drying'
          ? new Date(Date.now() + 18 * 60 * 60 * 1000).toISOString()
          : null

      const { data, error } = await supabase
        .from('wardrobe_items')
        .update({
          laundry_status: status,
          drying_ready_at: dryingReadyAt,
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(error?.message || 'Could not update laundry status.')
      }
      return data
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wardrobe-items', user?.id] })
    },
  })

  const logWearMutation = useMutation({
    mutationFn: async (item: WardrobeItemRow): Promise<WardrobeItemRow> => {
      if (!user) throw new Error('Not authenticated.')
      const { data, error } = await supabase
        .from('wardrobe_items')
        .update({
          wear_count: (item.wear_count ?? 0) + 1,
          last_worn_at: new Date().toISOString(),
        })
        .eq('id', item.id)
        .eq('user_id', user.id)
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(error?.message || 'Could not log wear.')
      }
      return data
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wardrobe-items', user?.id] })
    },
  })

  const uploadGarmentImage = async (
    file: File,
    folder: 'originals' | 'flatlays' = 'originals'
  ): Promise<{ path: string; compression: CompressedWebPResult }> => {
    if (!user) throw new Error('Not authenticated.')
    const compression = await compressImageToWebP(file, {
      maxDimension: 1200,
      quality: 0.88,
    })
    const fileId = crypto.randomUUID()
    const storagePath = buildUserStoragePath(user.id, `${folder}/${fileId}.webp`)
    await uploadPrivateWebP('wardrobe-items', storagePath, compression.blob)
    setUrlNonce(Date.now())
    return { path: storagePath, compression }
  }

  const extractProductUrl = async (url: string): Promise<ExtractedProductData> => {
    const token = await getAccessToken()
    const { data, error } = await supabase.functions.invoke<ExtractedProductData>(
      'extract-product-url',
      {
        body: { url },
        headers: { Authorization: `Bearer ${token}` },
      }
    )
    if (error) {
      throw new Error(await unwrapInvokeError(error, 'URL extraction failed.'))
    }
    if (!data) throw new Error('No response from URL extractor.')
    return data
  }

  const autoTagGarment = async (
    originalImagePath: string
  ): Promise<AutoTagResult> => {
    const token = await getAccessToken()
    const { data, error } = await supabase.functions.invoke<AutoTagResult>(
      'ai-render-studio',
      {
        body: {
          action: 'auto_tag_garment',
          original_image_path: originalImagePath,
        },
        headers: { Authorization: `Bearer ${token}` },
      }
    )
    if (error) {
      throw new Error(await unwrapInvokeError(error, 'AI Auto-Tagging failed.'))
    }
    if (!data) throw new Error('No response from AI tagging studio.')
    if (data.status === 'error' && data.error) throw new Error(data.error)
    return data
  }

  const generateStudioFlatlay = async (params: {
    original_image_path: string
    category: GarmentCategory
    color_name?: string
    dominant_hex?: string
    name?: string
  }): Promise<FlatlayGenerationResult> => {
    const token = await getAccessToken()
    const { data, error } = await supabase.functions.invoke<FlatlayGenerationResult>(
      'ai-render-studio',
      {
        body: {
          action: 'generate_flatlay',
          ...params,
        },
        headers: { Authorization: `Bearer ${token}` },
      }
    )
    if (error) {
      throw new Error(await unwrapInvokeError(error, 'Studio flat-lay generation failed.'))
    }
    if (!data) throw new Error('No response from AI flat-lay studio.')
    if (data.status === 'error' && data.error) throw new Error(data.error)
    setUrlNonce(Date.now())
    return data
  }

  return {
    items,
    isLoading: itemsQuery.isLoading,
    signedUrlMap,
    urlNonce,
    createItem: createItemMutation.mutateAsync,
    isCreating: createItemMutation.isPending,
    updateItem: updateItemMutation.mutateAsync,
    isUpdating: updateItemMutation.isPending,
    deleteItem: deleteItemMutation.mutateAsync,
    isDeleting: deleteItemMutation.isPending,
    setLaundryStatus: setLaundryStatusMutation.mutateAsync,
    isUpdatingLaundry: setLaundryStatusMutation.isPending,
    logQuickWear: logWearMutation.mutateAsync,
    uploadGarmentImage,
    extractProductUrl,
    autoTagGarment,
    generateStudioFlatlay,
  }
}
