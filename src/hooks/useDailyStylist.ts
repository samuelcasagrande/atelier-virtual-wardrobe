import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import type { GarmentCategory } from '@/types/database'

export interface DailyWeatherSnapshot {
  city: string
  current_temp_c: number
  feels_like_c: number
  min_temp_c: number
  max_temp_c: number
  diurnal_swing_c: number
  max_rain_prob: number
  avg_humidity: number
  max_wind_kmh: number
  max_uv: number
  condition: string
  drying_hours_estimate: number
  needs_layer: boolean
  needs_rain_gear: boolean
  fetched_at: string
  is_stale: boolean
}

export interface DailyExclusionNote {
  id: string
  name: string
  category: GarmentCategory
  status: string
  note: string
}

export interface DailyTrioLookItem {
  slot: GarmentCategory
  wardrobe_item_id: string
  display_label: string
  name: string
  dominant_hex: string | null
  image_path: string | null
}

export interface DailyTrioLook {
  id: string
  occasion: string
  reason_line: string
  items: DailyTrioLookItem[]
}

export interface DailyStylistResponse {
  weather: DailyWeatherSnapshot
  occasion: string
  exclusions: DailyExclusionNote[]
  compromise_banner: string | null
  looks: DailyTrioLook[]
}

export function useDailyStylist(occasion: string, seed = 0) {
  const { user } = useAuth()
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  )

  useEffect(() => {
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const query = useQuery({
    queryKey: ['daily-stylist', user?.id, occasion, seed],
    enabled: Boolean(user?.id),
    staleTime: 1000 * 60 * 15, // 15 minutes
    gcTime: 1000 * 60 * 60 * 24, // 24 hours offline cache
    queryFn: async (): Promise<DailyStylistResponse> => {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error('Session expired.')
      }

      const { data, error } = await supabase.functions.invoke<
        DailyStylistResponse & { error?: string }
      >('daily-stylist', {
        body: { occasion, seed },
        headers: { Authorization: `Bearer ${session.access_token}` },
      })

      if (error) {
        throw new Error(error.message || 'Could not load daily styling trio.')
      }
      if (!data) {
        throw new Error('Empty response from daily stylist.')
      }
      if (data.error) {
        throw new Error(data.error)
      }

      return data
    },
  })

  const isOfflineOrStale =
    !isOnline || Boolean(query.data?.weather.is_stale) || query.isError

  return {
    data: query.data ?? null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    error: query.error,
    isOfflineOrStale,
    refetch: query.refetch,
  }
}
