export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type StudioTheme = 'alabaster' | 'obsidian'
export type GenderPreset = 'male' | 'female'
export type SizingSystem = 'BR' | 'US' | 'EU'
export type TempUnit = 'C' | 'F'
export type GarmentCategory = 'outerwear' | 'tops' | 'bottoms' | 'shoes' | 'accessories'
export type LaundryStatus = 'clean' | 'laundry' | 'drying' | 'repair'
export type OutfitQaStatus =
  | 'pending'
  | 'verified'
  | 'identity_drift'
  | 'color_mismatch'
  | 'manual_bridge'
export type OutfitSourceType = 'daily_trio' | 'url_tryon' | 'builder' | 'onboarding'
export type SlotSourceType = 'wardrobe' | 'url' | 'auto'

export interface DefaultSizes {
  tops: string
  bottoms: string
  shoes: string
}

export interface HardConstraints {
  no_prints: boolean
  plain_basics_only: boolean
  budget_ceiling_brl: number | null
  preferred_stores: string[]
}

export interface WeeklySchedulePlace {
  id: string
  label: string
  days: string[]
  time: string
}

export interface Database {
  __InternalSupabase: {
    PostgrestVersion: '17.1'
  }
  public: {
    Tables: {
      mannequins: {
        Row: {
          approved_at: string | null
          created_at: string | null
          id: string
          is_active: boolean
          last_qa_verified_at: string | null
          ref_face_front_path: string | null
          ref_face_left45_path: string | null
          ref_face_right45_path: string | null
          ref_full_front_path: string | null
          ref_full_side_path: string | null
          render_angle45_path: string | null
          render_front_path: string | null
          render_side_path: string | null
          status: 'draft' | 'rendering' | 'pending_approval' | 'approved' | 'archived' | null
          user_id: string
          version: number
        }
        Insert: {
          approved_at?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          last_qa_verified_at?: string | null
          ref_face_front_path?: string | null
          ref_face_left45_path?: string | null
          ref_face_right45_path?: string | null
          ref_full_front_path?: string | null
          ref_full_side_path?: string | null
          render_angle45_path?: string | null
          render_front_path?: string | null
          render_side_path?: string | null
          status?: 'draft' | 'rendering' | 'pending_approval' | 'approved' | 'archived' | null
          user_id: string
          version?: number
        }
        Update: {
          approved_at?: string | null
          created_at?: string | null
          id?: string
          is_active?: boolean
          last_qa_verified_at?: string | null
          ref_face_front_path?: string | null
          ref_face_left45_path?: string | null
          ref_face_right45_path?: string | null
          ref_full_front_path?: string | null
          ref_full_side_path?: string | null
          render_angle45_path?: string | null
          render_front_path?: string | null
          render_side_path?: string | null
          status?: 'draft' | 'rendering' | 'pending_approval' | 'approved' | 'archived' | null
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      outfit_items: {
        Row: {
          display_label: string
          id: string
          outfit_id: string
          slot: GarmentCategory
          slot_source: SlotSourceType
          sort_order: number | null
          wardrobe_item_id: string | null
          wishlist_item_id: string | null
        }
        Insert: {
          display_label: string
          id?: string
          outfit_id: string
          slot: GarmentCategory
          slot_source: SlotSourceType
          sort_order?: number | null
          wardrobe_item_id?: string | null
          wishlist_item_id?: string | null
        }
        Update: {
          display_label?: string
          id?: string
          outfit_id?: string
          slot?: GarmentCategory
          slot_source?: SlotSourceType
          sort_order?: number | null
          wardrobe_item_id?: string | null
          wishlist_item_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'outfit_items_outfit_id_fkey'
            columns: ['outfit_id']
            isOneToOne: false
            referencedRelation: 'outfits'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'outfit_items_wardrobe_item_id_fkey'
            columns: ['wardrobe_item_id']
            isOneToOne: false
            referencedRelation: 'wardrobe_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'outfit_items_wishlist_item_id_fkey'
            columns: ['wishlist_item_id']
            isOneToOne: false
            referencedRelation: 'wishlist_items'
            referencedColumns: ['id']
          },
        ]
      }
      outfits: {
        Row: {
          created_at: string | null
          id: string
          is_favorite: boolean | null
          is_saved: boolean | null
          mannequin_id: string | null
          mannequin_version: number | null
          occasion: string | null
          qa_report: Json | null
          qa_status: OutfitQaStatus | null
          reason_line: string | null
          render_angle45_path: string | null
          render_front_path: string | null
          render_side_path: string | null
          source_type: OutfitSourceType
          title: string
          user_id: string
          weather_snapshot: Json | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_favorite?: boolean | null
          is_saved?: boolean | null
          mannequin_id?: string | null
          mannequin_version?: number | null
          occasion?: string | null
          qa_report?: Json | null
          qa_status?: OutfitQaStatus | null
          reason_line?: string | null
          render_angle45_path?: string | null
          render_front_path?: string | null
          render_side_path?: string | null
          source_type: OutfitSourceType
          title: string
          user_id: string
          weather_snapshot?: Json | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_favorite?: boolean | null
          is_saved?: boolean | null
          mannequin_id?: string | null
          mannequin_version?: number | null
          occasion?: string | null
          qa_report?: Json | null
          qa_status?: OutfitQaStatus | null
          reason_line?: string | null
          render_angle45_path?: string | null
          render_front_path?: string | null
          render_side_path?: string | null
          source_type?: OutfitSourceType
          title?: string
          user_id?: string
          weather_snapshot?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: 'outfits_mannequin_id_fkey'
            columns: ['mannequin_id']
            isOneToOne: false
            referencedRelation: 'mannequins'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          core_palette: string[] | null
          created_at: string | null
          default_sizes: Json | null
          display_name: string
          gender: GenderPreset | null
          hard_constraints: Json | null
          id: string
          onboarding_completed: boolean | null
          preferred_fit: string | null
          sizing_system: SizingSystem | null
          studio_theme: StudioTheme | null
          style_archetypes: string[] | null
          temp_unit: TempUnit | null
          updated_at: string | null
          weather_city: string | null
          weather_lat: number | null
          weather_lon: number | null
          weekly_schedule: Json | null
        }
        Insert: {
          core_palette?: string[] | null
          created_at?: string | null
          default_sizes?: Json | null
          display_name?: string
          gender?: GenderPreset | null
          hard_constraints?: Json | null
          id: string
          onboarding_completed?: boolean | null
          preferred_fit?: string | null
          sizing_system?: SizingSystem | null
          studio_theme?: StudioTheme | null
          style_archetypes?: string[] | null
          temp_unit?: string | null
          updated_at?: string | null
          weather_city?: string | null
          weather_lat?: number | null
          weather_lon?: number | null
          weekly_schedule?: Json | null
        }
        Update: {
          core_palette?: string[] | null
          created_at?: string | null
          default_sizes?: Json | null
          display_name?: string
          gender?: GenderPreset | null
          hard_constraints?: Json | null
          id?: string
          onboarding_completed?: boolean | null
          preferred_fit?: string | null
          sizing_system?: SizingSystem | null
          studio_theme?: StudioTheme | null
          style_archetypes?: string[] | null
          temp_unit?: string | null
          updated_at?: string | null
          weather_city?: string | null
          weather_lat?: number | null
          weather_lon?: number | null
          weekly_schedule?: Json | null
        }
        Relationships: []
      }
      wardrobe_items: {
        Row: {
          brand: string | null
          category: GarmentCategory
          color_name: string | null
          created_at: string | null
          dominant_hex: string | null
          drying_ready_at: string | null
          fabric_notes: string | null
          flatlay_color_verified: boolean | null
          flatlay_image_path: string | null
          id: string
          last_worn_at: string | null
          laundry_status: LaundryStatus | null
          name: string
          occasion_tags: string[] | null
          original_image_path: string | null
          price_paid: number | null
          product_url: string | null
          purchase_date: string | null
          size: string | null
          store_name: string | null
          subcategory: string | null
          updated_at: string | null
          user_id: string
          wear_count: number | null
          weather_tags: string[] | null
        }
        Insert: {
          brand?: string | null
          category: GarmentCategory
          color_name?: string | null
          created_at?: string | null
          dominant_hex?: string | null
          drying_ready_at?: string | null
          fabric_notes?: string | null
          flatlay_color_verified?: boolean | null
          flatlay_image_path?: string | null
          id?: string
          last_worn_at?: string | null
          laundry_status?: LaundryStatus | null
          name: string
          occasion_tags?: string[] | null
          original_image_path?: string | null
          price_paid?: number | null
          product_url?: string | null
          purchase_date?: string | null
          size?: string | null
          store_name?: string | null
          subcategory?: string | null
          updated_at?: string | null
          user_id: string
          wear_count?: number | null
          weather_tags?: string[] | null
        }
        Update: {
          brand?: string | null
          category?: GarmentCategory
          color_name?: string | null
          created_at?: string | null
          dominant_hex?: string | null
          drying_ready_at?: string | null
          fabric_notes?: string | null
          flatlay_color_verified?: boolean | null
          flatlay_image_path?: string | null
          id?: string
          last_worn_at?: string | null
          laundry_status?: LaundryStatus | null
          name?: string
          occasion_tags?: string[] | null
          original_image_path?: string | null
          price_paid?: number | null
          product_url?: string | null
          purchase_date?: string | null
          size?: string | null
          store_name?: string | null
          subcategory?: string | null
          updated_at?: string | null
          user_id?: string
          wear_count?: number | null
          weather_tags?: string[] | null
        }
        Relationships: []
      }
      wear_logs: {
        Row: {
          created_at: string | null
          feedback_chip: 'just_right' | 'too_warm' | 'too_cold' | 'too_formal' | 'too_casual' | null
          id: string
          occasion: string | null
          outfit_id: string | null
          user_id: string
          worn_date: string
        }
        Insert: {
          created_at?: string | null
          feedback_chip?: 'just_right' | 'too_warm' | 'too_cold' | 'too_formal' | 'too_casual' | null
          id?: string
          occasion?: string | null
          outfit_id?: string | null
          user_id: string
          worn_date?: string
        }
        Update: {
          created_at?: string | null
          feedback_chip?: 'just_right' | 'too_warm' | 'too_cold' | 'too_formal' | 'too_casual' | null
          id?: string
          occasion?: string | null
          outfit_id?: string | null
          user_id?: string
          worn_date?: string
        }
        Relationships: [
          {
            foreignKeyName: 'wear_logs_outfit_id_fkey'
            columns: ['outfit_id']
            isOneToOne: false
            referencedRelation: 'outfits'
            referencedColumns: ['id']
          },
        ]
      }
      wishlist_items: {
        Row: {
          brand: string | null
          card_price: number | null
          category: GarmentCategory
          converted_wardrobe_item_id: string | null
          created_at: string | null
          dominant_hex: string | null
          flatlay_image_path: string | null
          id: string
          in_stock: boolean | null
          installments_text: string | null
          last_checked_at: string | null
          name: string
          pix_price: number | null
          product_image_path: string | null
          product_url: string | null
          size_selected: string | null
          store_name: string | null
          target_pix_price: number | null
          user_id: string
          variant_color_name: string | null
          variant_sku: string | null
        }
        Insert: {
          brand?: string | null
          card_price?: number | null
          category: GarmentCategory
          converted_wardrobe_item_id?: string | null
          created_at?: string | null
          dominant_hex?: string | null
          flatlay_image_path?: string | null
          id?: string
          in_stock?: boolean | null
          installments_text?: string | null
          last_checked_at?: string | null
          name: string
          pix_price?: number | null
          product_image_path?: string | null
          product_url?: string | null
          size_selected?: string | null
          store_name?: string | null
          target_pix_price?: number | null
          user_id: string
          variant_color_name?: string | null
          variant_sku?: string | null
        }
        Update: {
          brand?: string | null
          card_price?: number | null
          category?: GarmentCategory
          converted_wardrobe_item_id?: string | null
          created_at?: string | null
          dominant_hex?: string | null
          flatlay_image_path?: string | null
          id?: string
          in_stock?: boolean | null
          installments_text?: string | null
          last_checked_at?: string | null
          name?: string
          pix_price?: number | null
          product_image_path?: string | null
          product_url?: string | null
          size_selected?: string | null
          store_name?: string | null
          target_pix_price?: number | null
          user_id?: string
          variant_color_name?: string | null
          variant_sku?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'wishlist_items_converted_wardrobe_item_id_fkey'
            columns: ['converted_wardrobe_item_id']
            isOneToOne: false
            referencedRelation: 'wardrobe_items'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

export type ProfileRow = Database['public']['Tables']['profiles']['Row']
export type MannequinRow = Database['public']['Tables']['mannequins']['Row']
export type WardrobeItemRow = Database['public']['Tables']['wardrobe_items']['Row']
export type WishlistItemRow = Database['public']['Tables']['wishlist_items']['Row']
export type OutfitRow = Database['public']['Tables']['outfits']['Row']
export type OutfitItemRow = Database['public']['Tables']['outfit_items']['Row']
export type WearLogRow = Database['public']['Tables']['wear_logs']['Row']
