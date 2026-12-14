-- ============================================================================
-- ATELIER — Virtual Wardrobe & Personal Styling Studio
-- Migration: 001_initial_schema.sql
-- Description: Complete initial database schema, FK indexes, lifecycle triggers,
--              strict Row Level Security (RLS), and private Storage buckets.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  gender text check (gender in ('male', 'female')) default 'male',
  studio_theme text check (studio_theme in ('alabaster', 'obsidian')) default 'alabaster',
  sizing_system text check (sizing_system in ('BR', 'US', 'EU')) default 'BR',
  temp_unit text check (temp_unit in ('C', 'F')) default 'C',
  default_sizes jsonb default '{"tops": "M", "bottoms": "40", "shoes": "41"}'::jsonb,
  style_archetypes text[] default array['Minimalist', 'Smart Casual'],
  preferred_fit text default 'Regular',
  core_palette text[] default array['Neutrals & Monochrome', 'Earth Tones'],
  hard_constraints jsonb default '{"no_prints": false, "plain_basics_only": false, "budget_ceiling_brl": null, "preferred_stores": ["Renner", "C&A", "Zara"]}'::jsonb,
  weekly_schedule jsonb default '[
    {"id": "home_office", "label": "Home Office", "days": ["Mon","Tue","Wed","Thu","Fri"], "time": "Daytime"},
    {"id": "school_run", "label": "School Run", "days": ["Mon","Tue","Wed","Thu","Fri"], "time": "Daytime"},
    {"id": "church", "label": "Saturday Church", "days": ["Sat"], "time": "Morning"},
    {"id": "family_outing", "label": "Family Outing", "days": ["Sat","Sun"], "time": "Daytime & Evening"}
  ]'::jsonb,
  weather_city text default 'Curitiba, Brazil',
  weather_lat double precision default -25.4284,
  weather_lon double precision default -49.2733,
  onboarding_completed boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- 2. MANNEQUINS (Versioned, Identity-Locked)
-- ----------------------------------------------------------------------------
create table public.mannequins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  version int not null default 1,
  is_active boolean not null default false,
  status text check (status in ('draft', 'rendering', 'pending_approval', 'approved', 'archived')) default 'draft',
  ref_full_front_path text,
  ref_full_side_path text,
  ref_face_front_path text,
  ref_face_left45_path text,
  ref_face_right45_path text,
  render_front_path text,
  render_angle45_path text,
  render_side_path text,
  approved_at timestamptz,
  last_qa_verified_at timestamptz,
  created_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- 3. WARDROBE ITEMS (Owned Clothes)
-- ----------------------------------------------------------------------------
create table public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text check (category in ('outerwear', 'tops', 'bottoms', 'shoes', 'accessories')) not null,
  subcategory text,
  brand text,
  size text,
  color_name text,
  dominant_hex text,
  store_name text,
  product_url text,
  price_paid numeric(10,2),
  purchase_date date,
  fabric_notes text,
  weather_tags text[] default array['mild'],
  occasion_tags text[] default array['casual'],
  original_image_path text,
  flatlay_image_path text,
  flatlay_color_verified boolean default true,
  laundry_status text check (laundry_status in ('clean', 'laundry', 'drying', 'repair')) default 'clean',
  drying_ready_at timestamptz,
  wear_count int default 0,
  last_worn_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- 4. WISHLIST ITEMS (Store URL Try-On Shelf — Separate from Owned Wardrobe)
-- ----------------------------------------------------------------------------
create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text check (category in ('outerwear', 'tops', 'bottoms', 'shoes', 'accessories')) not null,
  brand text,
  store_name text,
  product_url text,
  variant_sku text,
  variant_color_name text,
  dominant_hex text,
  size_selected text,
  pix_price numeric(10,2),
  card_price numeric(10,2),
  installments_text text,
  target_pix_price numeric(10,2),
  in_stock boolean default true,
  product_image_path text,
  flatlay_image_path text,
  last_checked_at timestamptz default now(),
  converted_wardrobe_item_id uuid references public.wardrobe_items(id) on delete set null,
  created_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- 5. OUTFITS (Editorial Outfit Cards & Lookbook)
-- ----------------------------------------------------------------------------
create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mannequin_id uuid references public.mannequins(id) on delete set null,
  mannequin_version int,
  title text not null,
  source_type text check (source_type in ('daily_trio', 'url_tryon', 'builder', 'onboarding')) not null,
  occasion text,
  reason_line text,
  weather_snapshot jsonb,
  render_front_path text,
  render_angle45_path text,
  render_side_path text,
  qa_status text check (qa_status in ('pending', 'verified', 'identity_drift', 'color_mismatch', 'manual_bridge')) default 'pending',
  qa_report jsonb,
  is_saved boolean default false,
  is_favorite boolean default false,
  created_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- 6. OUTFIT ITEMS (Slots Linked to Wardrobe OR Wishlist)
-- ----------------------------------------------------------------------------
create table public.outfit_items (
  id uuid primary key default gen_random_uuid(),
  outfit_id uuid not null references public.outfits(id) on delete cascade,
  slot text check (slot in ('outerwear', 'tops', 'bottoms', 'shoes', 'accessories')) not null,
  slot_source text check (slot_source in ('wardrobe', 'url', 'auto')) not null,
  wardrobe_item_id uuid references public.wardrobe_items(id) on delete set null,
  wishlist_item_id uuid references public.wishlist_items(id) on delete set null,
  display_label text not null,
  sort_order int default 0
);

-- ----------------------------------------------------------------------------
-- 7. WEAR LOGS
-- ----------------------------------------------------------------------------
create table public.wear_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  outfit_id uuid references public.outfits(id) on delete set null,
  worn_date date not null default current_date,
  occasion text,
  feedback_chip text check (feedback_chip in ('just_right', 'too_warm', 'too_cold', 'too_formal', 'too_casual')),
  created_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- 8. INDEXES (All Foreign Keys, Ownership Columns & Active Mannequin Guard)
-- ----------------------------------------------------------------------------
create index mannequins_user_id_idx on public.mannequins (user_id);
create unique index mannequins_one_active_per_user_idx on public.mannequins (user_id) where is_active = true;
create unique index mannequins_user_version_idx on public.mannequins (user_id, version);

create index wardrobe_items_user_id_idx on public.wardrobe_items (user_id);
create index wardrobe_items_user_category_idx on public.wardrobe_items (user_id, category);

create index wishlist_items_user_id_idx on public.wishlist_items (user_id);
create index wishlist_items_converted_wardrobe_item_id_idx on public.wishlist_items (converted_wardrobe_item_id);

create index outfits_user_id_idx on public.outfits (user_id);
create index outfits_mannequin_id_idx on public.outfits (mannequin_id);

create index outfit_items_outfit_id_idx on public.outfit_items (outfit_id);
create index outfit_items_wardrobe_item_id_idx on public.outfit_items (wardrobe_item_id);
create index outfit_items_wishlist_item_id_idx on public.outfit_items (wishlist_item_id);

create index wear_logs_user_id_idx on public.wear_logs (user_id);
create index wear_logs_outfit_id_idx on public.wear_logs (outfit_id);

-- ----------------------------------------------------------------------------
-- 9. LIFECYCLE TRIGGERS (updated_at + New User Profile Provisioning)
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger wardrobe_items_set_updated_at
  before update on public.wardrobe_items
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  extracted_first_name text;
begin
  extracted_first_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'given_name'), ''),
    nullif(trim(split_part(coalesce(new.raw_user_meta_data ->> 'full_name', ''), ' ', 1)), ''),
    nullif(trim(split_part(coalesce(new.raw_user_meta_data ->> 'name', ''), ' ', 1)), ''),
    nullif(trim(split_part(coalesce(new.email, ''), '@', 1)), ''),
    ''
  );

  insert into public.profiles (id, display_name)
  values (new.id, extracted_first_name)
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 10. PRIVILEGES & STRICT ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
revoke all on table
  public.profiles,
  public.mannequins,
  public.wardrobe_items,
  public.wishlist_items,
  public.outfits,
  public.outfit_items,
  public.wear_logs
from anon;

grant select, insert, update, delete on table
  public.profiles,
  public.mannequins,
  public.wardrobe_items,
  public.wishlist_items,
  public.outfits,
  public.outfit_items,
  public.wear_logs
to authenticated;

alter table public.profiles enable row level security;
alter table public.mannequins enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.wear_logs enable row level security;

-- Profiles Policies
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

-- Mannequins Policies
create policy "mannequins_select_own" on public.mannequins
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "mannequins_insert_own" on public.mannequins
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "mannequins_update_own" on public.mannequins
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "mannequins_delete_own" on public.mannequins
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Wardrobe Items Policies
create policy "wardrobe_items_select_own" on public.wardrobe_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "wardrobe_items_insert_own" on public.wardrobe_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "wardrobe_items_update_own" on public.wardrobe_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "wardrobe_items_delete_own" on public.wardrobe_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Wishlist Items Policies
create policy "wishlist_items_select_own" on public.wishlist_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "wishlist_items_insert_own" on public.wishlist_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "wishlist_items_update_own" on public.wishlist_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "wishlist_items_delete_own" on public.wishlist_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Outfits Policies
create policy "outfits_select_own" on public.outfits
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "outfits_insert_own" on public.outfits
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "outfits_update_own" on public.outfits
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "outfits_delete_own" on public.outfits
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Outfit Items Policies (verifies ownership of parent outfit + any linked wardrobe/wishlist item)
create policy "outfit_items_select_own" on public.outfit_items
  for select to authenticated
  using (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_items.outfit_id
        and o.user_id = (select auth.uid())
    )
  );

create policy "outfit_items_insert_own" on public.outfit_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_items.outfit_id
        and o.user_id = (select auth.uid())
    )
    and (
      outfit_items.wardrobe_item_id is null
      or exists (
        select 1 from public.wardrobe_items w
        where w.id = outfit_items.wardrobe_item_id
          and w.user_id = (select auth.uid())
      )
    )
    and (
      outfit_items.wishlist_item_id is null
      or exists (
        select 1 from public.wishlist_items wl
        where wl.id = outfit_items.wishlist_item_id
          and wl.user_id = (select auth.uid())
      )
    )
  );

create policy "outfit_items_update_own" on public.outfit_items
  for update to authenticated
  using (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_items.outfit_id
        and o.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_items.outfit_id
        and o.user_id = (select auth.uid())
    )
    and (
      outfit_items.wardrobe_item_id is null
      or exists (
        select 1 from public.wardrobe_items w
        where w.id = outfit_items.wardrobe_item_id
          and w.user_id = (select auth.uid())
      )
    )
    and (
      outfit_items.wishlist_item_id is null
      or exists (
        select 1 from public.wishlist_items wl
        where wl.id = outfit_items.wishlist_item_id
          and wl.user_id = (select auth.uid())
      )
    )
  );

create policy "outfit_items_delete_own" on public.outfit_items
  for delete to authenticated
  using (
    exists (
      select 1 from public.outfits o
      where o.id = outfit_items.outfit_id
        and o.user_id = (select auth.uid())
    )
  );

-- Wear Logs Policies
create policy "wear_logs_select_own" on public.wear_logs
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "wear_logs_insert_own" on public.wear_logs
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      wear_logs.outfit_id is null
      or exists (
        select 1 from public.outfits o
        where o.id = wear_logs.outfit_id
          and o.user_id = (select auth.uid())
      )
    )
  );

create policy "wear_logs_update_own" on public.wear_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (
      wear_logs.outfit_id is null
      or exists (
        select 1 from public.outfits o
        where o.id = wear_logs.outfit_id
          and o.user_id = (select auth.uid())
      )
    )
  );

create policy "wear_logs_delete_own" on public.wear_logs
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 11. PRIVATE STORAGE BUCKETS & FOLDER-SCOPED POLICIES ({user_id}/...)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('mannequin-refs', 'mannequin-refs', false, 10485760, array['image/webp', 'image/jpeg', 'image/png']),
  ('mannequin-renders', 'mannequin-renders', false, 10485760, array['image/webp', 'image/png', 'image/jpeg']),
  ('wardrobe-items', 'wardrobe-items', false, 10485760, array['image/webp', 'image/png', 'image/jpeg']),
  ('outfit-renders', 'outfit-renders', false, 15728640, array['image/webp', 'image/png', 'image/jpeg'])
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "atelier_storage_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('mannequin-refs', 'mannequin-renders', 'wardrobe-items', 'outfit-renders')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "atelier_storage_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('mannequin-refs', 'mannequin-renders', 'wardrobe-items', 'outfit-renders')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "atelier_storage_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('mannequin-refs', 'mannequin-renders', 'wardrobe-items', 'outfit-renders')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id in ('mannequin-refs', 'mannequin-renders', 'wardrobe-items', 'outfit-renders')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "atelier_storage_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('mannequin-refs', 'mannequin-renders', 'wardrobe-items', 'outfit-renders')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
