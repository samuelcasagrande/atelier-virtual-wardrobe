import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { compressImageToWebP } from '@/lib/imageCompression'
import {
  buildUserStoragePath,
  removePrivateObjects,
  uploadPrivateWebP,
} from '@/lib/storage'
import { usePrivateSignedUrls } from '@/hooks/usePrivateSignedUrls'
import type {
  Database,
  GarmentCategory,
  OutfitItemRow,
  OutfitQaStatus,
  OutfitRow,
  OutfitSourceType,
  SlotSourceType,
  WearLogRow,
  WishlistItemRow,
} from '@/types/database'

export interface OutfitWithItems extends OutfitRow {
  outfit_items: OutfitItemRow[]
}

export interface QaColorCheck {
  slot: string
  label: string
  store_hex: string
  render_hex: string
  delta_e: number
  passed: boolean
}

export interface QaReportShape {
  identity_match?: boolean
  identity_notes?: string
  color_checks?: QaColorCheck[]
}

export interface TryOnSlotPayload {
  slot: GarmentCategory
  slot_source: SlotSourceType
  display_label: string
  name: string
  wardrobe_item_id?: string | null
  wishlist_item_id?: string | null
  color_name?: string | null
  dominant_hex?: string | null
  storage_path?: string | null
  external_image_url?: string | null
  brand?: string | null
}

export interface TryOnRenderResponse {
  status: 'rendered' | 'manual_bridge' | 'error'
  provider?: 'gemini' | 'manual_bridge'
  model?: string
  outfit?: OutfitRow
  outfit_items?: OutfitItemRow[]
  signed_url?: string | null
  qa_status?: OutfitQaStatus
  qa_report?: QaReportShape
  prompt?: string
  reason?: string
  error?: string
}

type WishlistInsert = Omit<
  Database['public']['Tables']['wishlist_items']['Insert'],
  'user_id'
>
type WishlistUpdate = Database['public']['Tables']['wishlist_items']['Update']
export type WearFeedbackChip =
  | 'just_right'
  | 'too_warm'
  | 'too_cold'
  | 'too_formal'
  | 'too_casual'

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session?.access_token) {
    throw new Error('Your session expired. Please sign in again.')
  }
  return session.access_token
}

export function useOutfitsAndWishlist() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [urlNonce, setUrlNonce] = useState<number>(() => Date.now())

  const outfitsQuery = useQuery({
    queryKey: ['outfits', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<OutfitWithItems[]> => {
      if (!user) return []
      const { data, error } = await supabase
        .from('outfits')
        .select('*, outfit_items(*)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return (data ?? []).map((row) => ({
        ...row,
        outfit_items: [...(row.outfit_items ?? [])].sort(
          (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
        ),
      }))
    },
  })

  const wishlistQuery = useQuery({
    queryKey: ['wishlist-items', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<WishlistItemRow[]> => {
      if (!user) return []
      const { data, error } = await supabase
        .from('wishlist_items')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return data ?? []
    },
  })

  const wearLogsQuery = useQuery({
    queryKey: ['wear-logs', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<WearLogRow[]> => {
      if (!user) return []
      const { data, error } = await supabase
        .from('wear_logs')
        .select('*')
        .eq('user_id', user.id)
        .order('worn_date', { ascending: false })
        .order('created_at', { ascending: false })

      if (error) throw new Error(error.message)
      return data ?? []
    },
  })

  const outfits = outfitsQuery.data ?? []
  const wishlistItems = wishlistQuery.data ?? []
  const wearLogs = wearLogsQuery.data ?? []

  const outfitRenderPaths = outfits.flatMap((o) => [
    o.render_front_path,
    o.render_angle45_path,
    o.render_side_path,
  ])

  const { data: outfitSignedUrls = {} } = usePrivateSignedUrls(
    'outfit-renders',
    outfitRenderPaths,
    urlNonce
  )

  const createWishlistMutation = useMutation({
    mutationFn: async (payload: WishlistInsert): Promise<WishlistItemRow> => {
      if (!user) throw new Error('Not authenticated.')
      const { data, error } = await supabase
        .from('wishlist_items')
        .insert({ ...payload, user_id: user.id })
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(error?.message || 'Could not save wishlist item.')
      }
      return data
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wishlist-items', user?.id] })
    },
  })

  const promoteWishlistMutation = useMutation({
    mutationFn: async (wishlistItem: WishlistItemRow): Promise<string> => {
      if (!user) throw new Error('Not authenticated.')

      const { data: newWardrobe, error: insertErr } = await supabase
        .from('wardrobe_items')
        .insert({
          user_id: user.id,
          name: wishlistItem.name,
          category: wishlistItem.category,
          brand: wishlistItem.brand,
          store_name: wishlistItem.store_name,
          product_url: wishlistItem.product_url,
          size: wishlistItem.size_selected,
          color_name: wishlistItem.variant_color_name,
          dominant_hex: wishlistItem.dominant_hex,
          price_paid: wishlistItem.pix_price ?? wishlistItem.card_price,
          purchase_date: new Date().toISOString().slice(0, 10),
          original_image_path: wishlistItem.product_image_path,
          flatlay_image_path: wishlistItem.flatlay_image_path,
          laundry_status: 'clean',
        })
        .select('id')
        .single()

      if (insertErr || !newWardrobe) {
        throw new Error(insertErr?.message || 'Failed to move item to Owned Wardrobe.')
      }

      const { error: linkErr } = await supabase
        .from('wishlist_items')
        .update({ converted_wardrobe_item_id: newWardrobe.id })
        .eq('id', wishlistItem.id)
        .eq('user_id', user.id)

      if (linkErr) throw new Error(linkErr.message)
      return newWardrobe.id
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['wishlist-items', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['wardrobe-items', user?.id] }),
      ])
    },
  })

  const generateTryOnMutation = useMutation({
    mutationFn: async (params: {
      slots: TryOnSlotPayload[]
      title: string
      occasion?: string
      reason_line?: string
      source_type?: OutfitSourceType
    }): Promise<TryOnRenderResponse> => {
      const token = await getAccessToken()
      const { data, error } = await supabase.functions.invoke<TryOnRenderResponse>(
        'ai-render-studio',
        {
          body: {
            action: 'generate_tryon',
            ...params,
          },
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (error) {
        throw new Error(error.message || 'Virtual try-on render failed.')
      }
      if (!data) throw new Error('Empty response from AI try-on studio.')
      if (data.status === 'error' && data.error) throw new Error(data.error)
      return data
    },
    onSuccess: async (res) => {
      if (res.status === 'rendered') {
        setUrlNonce(Date.now())
        await queryClient.invalidateQueries({ queryKey: ['outfits', user?.id] })
      }
    },
  })

  const saveManualBridgeOutfitMutation = useMutation({
    mutationFn: async (params: {
      file: File
      mannequinId: string | null
      mannequinVersion: number
      title: string
      occasion: string
      reasonLine?: string
      sourceType: OutfitSourceType
      slots: TryOnSlotPayload[]
    }): Promise<OutfitWithItems> => {
      if (!user) throw new Error('Not authenticated.')
      const outfitId = crypto.randomUUID()
      const compressed = await compressImageToWebP(params.file, {
        maxDimension: 1400,
        quality: 0.9,
      })
      const renderPath = buildUserStoragePath(user.id, `outfits/${outfitId}_front.webp`)
      await uploadPrivateWebP('outfit-renders', renderPath, compressed.blob)

      const { data: outfitRow, error: outfitErr } = await supabase
        .from('outfits')
        .insert({
          id: outfitId,
          user_id: user.id,
          mannequin_id: params.mannequinId,
          mannequin_version: params.mannequinVersion,
          title: params.title,
          source_type: params.sourceType,
          occasion: params.occasion,
          reason_line: params.reasonLine ?? null,
          render_front_path: renderPath,
          qa_status: 'manual_bridge',
          is_saved: true,
          is_favorite: false,
        })
        .select('*')
        .single()

      if (outfitErr || !outfitRow) {
        throw new Error(outfitErr?.message || 'Could not save manual bridge outfit.')
      }

      const { data: insertedItems } = await supabase
        .from('outfit_items')
        .insert(
          params.slots.map((s, idx) => ({
            outfit_id: outfitId,
            slot: s.slot,
            slot_source: s.slot_source,
            wardrobe_item_id: s.wardrobe_item_id ?? null,
            wishlist_item_id: s.wishlist_item_id ?? null,
            display_label: s.display_label.toUpperCase(),
            sort_order: idx,
          }))
        )
        .select('*')

      return { ...outfitRow, outfit_items: insertedItems ?? [] }
    },
    onSuccess: async () => {
      setUrlNonce(Date.now())
      await queryClient.invalidateQueries({ queryKey: ['outfits', user?.id] })
    },
  })

  const updateWishlistMutation = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string
      patch: WishlistUpdate
    }): Promise<WishlistItemRow> => {
      if (!user) throw new Error('Not authenticated.')
      const { data, error } = await supabase
        .from('wishlist_items')
        .update(patch)
        .eq('id', id)
        .eq('user_id', user.id)
        .select('*')
        .single()

      if (error || !data) {
        throw new Error(error?.message || 'Could not update wishlist item.')
      }
      return data
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wishlist-items', user?.id] })
    },
  })

  const deleteWishlistMutation = useMutation({
    mutationFn: async (item: WishlistItemRow): Promise<void> => {
      if (!user) throw new Error('Not authenticated.')
      if (!item.converted_wardrobe_item_id) {
        await removePrivateObjects('wardrobe-items', [
          item.product_image_path,
          item.flatlay_image_path,
        ])
      }
      const { error } = await supabase
        .from('wishlist_items')
        .delete()
        .eq('id', item.id)
        .eq('user_id', user.id)

      if (error) throw new Error(error.message)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wishlist-items', user?.id] })
    },
  })

  const saveQuickOutfitComboMutation = useMutation({
    mutationFn: async (params: {
      mannequinId: string | null
      mannequinVersion: number
      title: string
      occasion: string
      reasonLine?: string | null
      sourceType: OutfitSourceType
      slots: TryOnSlotPayload[]
    }): Promise<OutfitWithItems> => {
      if (!user) throw new Error('Not authenticated.')
      const outfitId = crypto.randomUUID()
      const { data: outfitRow, error: outfitErr } = await supabase
        .from('outfits')
        .insert({
          id: outfitId,
          user_id: user.id,
          mannequin_id: params.mannequinId,
          mannequin_version: params.mannequinVersion,
          title: params.title,
          source_type: params.sourceType,
          occasion: params.occasion,
          reason_line: params.reasonLine ?? null,
          render_front_path: null,
          qa_status: 'verified',
          is_saved: true,
          is_favorite: false,
        })
        .select('*')
        .single()

      if (outfitErr || !outfitRow) {
        throw new Error(outfitErr?.message || 'Could not save outfit combo.')
      }

      const { data: insertedItems } = await supabase
        .from('outfit_items')
        .insert(
          params.slots.map((s, idx) => ({
            outfit_id: outfitId,
            slot: s.slot,
            slot_source: s.slot_source,
            wardrobe_item_id: s.wardrobe_item_id ?? null,
            wishlist_item_id: s.wishlist_item_id ?? null,
            display_label: s.display_label.toUpperCase(),
            sort_order: idx,
          }))
        )
        .select('*')

      return { ...outfitRow, outfit_items: insertedItems ?? [] }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['outfits', user?.id] })
    },
  })

  const updateOutfitFlagsMutation = useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string
      patch: { is_saved?: boolean; is_favorite?: boolean; title?: string }
    }) => {
      if (!user) throw new Error('Not authenticated.')
      const { error } = await supabase
        .from('outfits')
        .update(patch)
        .eq('id', id)
        .eq('user_id', user.id)

      if (error) throw new Error(error.message)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['outfits', user?.id] })
    },
  })

  const deleteOutfitMutation = useMutation({
    mutationFn: async (outfit: OutfitRow) => {
      if (!user) throw new Error('Not authenticated.')
      await removePrivateObjects('outfit-renders', [
        outfit.render_front_path,
        outfit.render_angle45_path,
        outfit.render_side_path,
      ])
      const { error } = await supabase
        .from('outfits')
        .delete()
        .eq('id', outfit.id)
        .eq('user_id', user.id)
      if (error) throw new Error(error.message)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['outfits', user?.id] })
    },
  })

  const logOutfitWearMutation = useMutation({
    mutationFn: async (params: {
      outfit: OutfitWithItems
      feedbackChip?: WearFeedbackChip
    }) => {
      if (!user) throw new Error('Not authenticated.')
      const { error } = await supabase.from('wear_logs').insert({
        user_id: user.id,
        outfit_id: params.outfit.id,
        occasion: params.outfit.occasion,
        feedback_chip: params.feedbackChip ?? 'just_right',
      })
      if (error) throw new Error(error.message)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['wear-logs', user?.id] })
    },
  })

  return {
    outfits,
    isLoadingOutfits: outfitsQuery.isLoading,
    outfitSignedUrls,
    wishlistItems,
    isLoadingWishlist: wishlistQuery.isLoading,
    wearLogs,
    urlNonce,
    createWishlistItem: createWishlistMutation.mutateAsync,
    updateWishlistItem: updateWishlistMutation.mutateAsync,
    deleteWishlistItem: deleteWishlistMutation.mutateAsync,
    promoteWishlistToWardrobe: promoteWishlistMutation.mutateAsync,
    isPromotingWishlist: promoteWishlistMutation.isPending,
    generateVirtualTryOn: generateTryOnMutation.mutateAsync,
    isGeneratingTryOn: generateTryOnMutation.isPending,
    saveManualBridgeOutfit: saveManualBridgeOutfitMutation.mutateAsync,
    saveQuickOutfitCombo: saveQuickOutfitComboMutation.mutateAsync,
    isSavingQuickCombo: saveQuickOutfitComboMutation.isPending,
    updateOutfitFlags: updateOutfitFlagsMutation.mutateAsync,
    deleteOutfit: deleteOutfitMutation.mutateAsync,
    logOutfitWear: logOutfitWearMutation.mutateAsync,
  }
}
