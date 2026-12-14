# ATELIER — Virtual Wardrobe & Personal Styling Studio
## Technical & Product Specification (`PROJECT_SPEC.md`)

**Version:** 1.0 (Personal MVP — Commercial-Ready Architecture)  
**Deployment Target:** GitHub Pages (Frontend SPA) + Supabase (Auth, Postgres, Storage, Edge Functions)  
**Primary Design Reference:** Exported Google Stitch screens & components (located in `/design-reference` if provided)

---

## 1. Product Vision & Scope

**ATELIER** is a desktop-first, responsive virtual wardrobe and AI styling studio. Users create a photorealistic, identity-locked virtual mannequin from five reference photographs, catalog their real clothing, receive weather- and schedule-aware daily outfit trios, build outfits manually or with AI, and virtually try on garments from any online store by pasting product URLs—pairing new store items directly with clothes they already own.

### Core Product Pillars (Non-Negotiable)
1. **Identity-Locked Mannequin:** Every generated outfit must preserve the user's approved mannequin (face, proportions, skin tone, neutral studio). Mannequins are versioned (`v1`, `v2`, ...) and never silently overwritten.
2. **Store URL + Owned Wardrobe Pairing:** Pasting 1 to 5 store URLs renders the target product(s) combined with owned wardrobe items (or auto-completed from the user's closet).
3. **Wishlist ≠ Owned Wardrobe:** Store URL items live on a separate `wishlist_items` shelf until explicitly marked *"I bought it"*, keeping wardrobe truth intact.
4. **Earned Trust QA:** Every render runs through color-truth and identity verification states (never blindly saving drifted renders).
5. **Brazilian Localization & Curitiba Reality:** Native support for Brazilian sizing (`P/M/G`, numeric bottoms `38/40/42`, `BR` shoes), `R$` pricing split into **Pix vs. Card vs. Installments**, Brazilian retailers (`Renner`, `C&A`, `Zara`), and hourly Curitiba weather (diurnal swings, humidity, rain timing, and laundry drying time).

### Explicit MVP Exclusions (Do NOT Build)
- No social feeds, follower counts, likes/comments, or community discovery.
- No subscription paywalls, pricing tables, credit meters, or in-app checkout carts.
- No CAPTCHA-bypassing scrapers (always fall back gracefully to screenshot/manual input when a store returns HTTP 403).

---

## 2. Design System & Visual Tokens

Implement these exact CSS variables and Tailwind v4 theme tokens across all screens.

### Color Palette — Warm Alabaster Studio (Light — Default)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#FAF9F7` | Primary page canvas |
| `--bg-surface` | `#FFFFFF` | Cards, panels, modals, inputs, right column of Editorial Card |
| `--bg-studio-well` | `#ECEBE8` / `#E2E1DF` | Seamless cyclorama backdrop behind mannequin & flat-lay wells |
| `--border-hairline` | `#E6E3DD` / `#ECEAE5` | 1px structural borders & vertical card dividers |
| `--text-primary` | `#141413` | Headlines, primary CTA fill, bold uppercase card names |
| `--text-secondary` | `#5E5B55` | Secondary metadata & body copy |
| `--text-caption` | `#76726B` | Captions & placeholders (WCAG AA 4.55:1 — do NOT use `#95918A` for text) |
| `--icon-muted` | `#95918A` | Inactive icons only |
| `--accent-ai` | `#9B7B56` | Editorial Bronze — **STRICTLY for AI actions & active focus rings** (use `#141413` text on bronze; never small bronze text) |
| `--accent-verified` | `#3D6B59` | Soft Sage — **STRICTLY for Identity Locked & In Wardrobe / Clean badges** |
| `--accent-error` | `#9E2A2B` | Identity/color drift flags & destructive actions |

### Color Palette — Obsidian Night (Dark — Optional Toggle)
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#141413` | Primary dark canvas |
| `--bg-surface` | `#1B1A18` | Elevated cards, drawers, modals, right breakdown panel |
| `--bg-studio-well` | `#201F1D` | Mannequin studio cyclorama & garment wells |
| `--border-hairline` | `#2C2B28` | 1px dividers |
| `--text-primary` | `#F2F0EC` | Primary text & primary CTA fill (with `#141413` button text) |
| `--text-secondary` | `#C9C4BA` | Secondary copy |
| `--text-caption` | `#95918A` | Captions & placeholders |
| `--accent-ai` | `#C8A87E` | Lifted Editorial Bronze (with `#141413` text) |
| `--accent-verified` | `#7FB69E` | Lifted Soft Sage (with `#141413` text) |
| `--accent-error` | `#E06D6E` | Error / drift flags |

### Typography, Layout & Motion
- **Fonts (Google Fonts):** `Instrument Serif` (Display/Editorial headings: 44px / 34px / 26px) + `Plus Jakarta Sans` (UI, body 14–15px, bold uppercase Outfit Card name header 20px with `0.12em` tracking, centered garment micro-labels 10–11px uppercase with `0.08em` tracking).
- **Numerals:** Enforce `font-variant-numeric: tabular-nums` on all `R$` prices, wear counts, and measurements.
- **Grid & Radii:** Desktop `1440px` (`max-w-[1320px]`, `32px–40px` outer padding, `24px` gutters); tablet `1024px` 2-col; mobile `390px` 1-col with fixed 5-tab bottom navigation (`Home`, `Try On`, `Wardrobe`, `Builder`, `Lookbook`) respecting `env(safe-area-inset-bottom)`. Radii: `12px` cards/modals, `8px` inputs/thumbnails, `9999px` pills.
- **Motion & Accessibility:** `120ms ease-out` for states, `220ms cubic-bezier(0.2, 0, 0, 1)` for drawers/modals, `2px solid var(--accent-ai)` visible focus rings, honor `prefers-reduced-motion`. Keyboard shortcuts: `Esc` closes modals/viewers, `←`/`→` navigate looks.

---

## 3. Tech Stack & Deployment Architecture

### Frontend (GitHub Pages)
- **Framework:** React 19 + TypeScript + Vite + Tailwind CSS v4
- **Routing:** `react-router-dom` using `HashRouter` (guarantees zero 404 refresh errors on GitHub Pages; easily switchable to `BrowserRouter` upon commercial custom-domain migration).
- **State & Caching:** TanStack Query (with IndexedDB/localStorage persistence for offline read access to wardrobe, lookbook, and cached weather with stale timestamp).
- **Icons:** `lucide-react` (thin `1.5px` stroke weight).
- **Card PNG Export & Sharing:** Client-side canvas/DOM compositor (`html-to-image` or Canvas 2D renderer) generating crisp **4:5 Editorial PNG**, **9:16 Social Story PNG**, and **Spec Sheet PNG** (with prices/store links), paired with `navigator.clipboard.write([new ClipboardItem(...)])` for desktop WhatsApp Web / DM pasting and `navigator.share({ files })` for native mobile share sheets.
- **CI/CD:** `.github/workflows/deploy.yml` building and deploying `/dist` to GitHub Pages on push to `main`. Set `base: './'` (or repo base path) in `vite.config.ts`.

### Backend (Supabase Free Tier)
- **Auth:** Supabase Auth with **Google OAuth (`Continue with Google`)** as the primary 1-click sign-in/sign-up flow, plus Email/Password fallback. Architecture supports adding Facebook/Apple OAuth later via Supabase Dashboard config without frontend rewrites.
- **Database:** PostgreSQL with strict **Row Level Security (RLS)** on every table (`auth.uid() = user_id`).
- **Storage (Private Buckets + Signed URLs):**
  - `mannequin-refs` (5 user reference photos — strictly private, user-deletable at any time for LGPD compliance)
  - `mannequin-renders` (versioned base mannequins)
  - `wardrobe-items` (original uploads + studio flat-lay cutouts, converted client-side to WebP ≤ 1200px before upload)
  - `outfit-renders` (generated full-body try-ons and exported lookbook boards)
- **Edge Functions (Deno / TypeScript):** All external API keys (`GEMINI_API_KEY`) stay strictly server-side inside Supabase Secrets—never shipped to the client bundle.

---

## 4. Database Schema (Supabase PostgreSQL)

Create a single reproducible SQL migration in `supabase/migrations/001_initial_schema.sql`:

```sql
-- 1. PROFILES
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

-- 2. MANNEQUINS (Versioned, Identity-Locked)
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

-- 3. WARDROBE ITEMS (Owned Clothes)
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
  weather_tags text[] default array['mild'], -- 'hot', 'mild', 'cool', 'rain'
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

-- 4. WISHLIST ITEMS (Store URL Try-On Shelf — Separate from Owned Wardrobe)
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

-- 5. OUTFITS (Editorial Outfit Cards & Lookbook)
create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mannequin_id uuid references public.mannequins(id) on delete set null,
  mannequin_version int,
  title text not null,
  source_type text check (source_type in ('daily_trio', 'url_tryon', 'builder', 'onboarding')) not null,
  occasion text,
  reason_line text,
  weather_snapshot jsonb, -- {"temp_c": 19, "feels_like_c": 18, "condition": "Light Rain", "rain_prob": 65, "fetched_at": "..."}
  render_front_path text,
  render_angle45_path text,
  render_side_path text,
  qa_status text check (qa_status in ('pending', 'verified', 'identity_drift', 'color_mismatch', 'manual_bridge')) default 'pending',
  qa_report jsonb, -- {"identity_match": true, "color_checks": [{"slot": "tops", "store_hex": "#7D8B7A", "render_hex": "#7B8A79", "delta_e": 1.8, "passed": true}]}
  is_saved boolean default false,
  is_favorite boolean default false,
  created_at timestamptz default now()
);

-- 6. OUTFIT ITEMS (Slots Linked to Wardrobe OR Wishlist)
create table public.outfit_items (
  id uuid primary key default gen_random_uuid(),
  outfit_id uuid not null references public.outfits(id) on delete cascade,
  slot text check (slot in ('outerwear', 'tops', 'bottoms', 'shoes', 'accessories')) not null,
  slot_source text check (slot_source in ('wardrobe', 'url', 'auto')) not null,
  wardrobe_item_id uuid references public.wardrobe_items(id) on delete set null,
  wishlist_item_id uuid references public.wishlist_items(id) on delete set null,
  display_label text not null, -- e.g. 'BOMBER JACKET', 'SHIRT', 'JEANS', 'SLIP-ON SHOES'
  sort_order int default 0
);

-- 7. WEAR LOGS
create table public.wear_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  outfit_id uuid references public.outfits(id) on delete set null,
  worn_date date not null default current_date,
  occasion text,
  feedback_chip text check (feedback_chip in ('just_right', 'too_warm', 'too_cold', 'too_formal', 'too_casual')),
  created_at timestamptz default now()
);

-- Enable RLS & policies on all tables (auth.uid() = user_id / auth.uid() = id for profiles)
```

---

## 5. Edge Functions & AI Pipeline Specifications

### A. Pluggable AI Render Pipeline (`supabase/functions/ai-render-studio`)
Implement a clean `RenderProvider` interface controlled by env var `RENDER_PROVIDER` (`'gemini'` | `'manual_bridge'`):
- **Primary Live Model (Image Generation & Editing):** `gemini-nano-banana-3` (Google GenAI SDK).
  - **Mannequin Generation:** Takes all 5 reference photos + user's `gender`, `style_archetypes`, and starter basics → generates full-body studio mannequin on seamless `#E2E1DF` cyclorama (`1K` default; `2K` optional).
  - **Studio Flat-Lay Conversion:** Takes raw uploaded garment photo → outputs isolated top-down flat-lay render with native alpha transparency (`transparent background`), preserving exact fabric texture and hex color.
  - **Virtual Try-On Render:** Passes the **approved active mannequin image** as the locked identity anchor + every selected garment image + explicit hex color values → instructs `gemini-nano-banana-3` to change **only** the clothing while preserving facial identity, hair/beard, body proportions, skin tone, pose, and `#E2E1DF` studio backdrop.
- **Text / Vision Reasoning & Trust QA Model:** `gemini-3.5-flash-lite` (or `gemini-4-hydrogen`).
  - **Auto-Tagging:** Extracts category, subcategory, color name, dominant hex, fabric, weather suitability, and multi-item detection (up to 4 items from a mirror photo).
  - **Earned Trust QA Check:** Compares generated render against approved mannequin (identity check) and samples garment region hex vs. store photo hex (color-truth delta check). If either fails, returns `qa_status: 'identity_drift'` or `'color_mismatch'` with actionable swatch pairs rather than silently saving.
- **Manual / Free Bridge Mode (`RENDER_PROVIDER=manual_bridge`):** When no billing key is configured, returns the exact assembled studio prompt + reference thumbnails so the user can test for $0 using the Gemini consumer app and upload the resulting PNG directly into the slot/outfit.

### B. Layered Store URL Extractor (`supabase/functions/extract-product-url`)
1. Attempt polite server-side fetch with standard headers (timeout 6s, respect robots/ToS, never bypass CAPTCHAs).
2. **Layer 1:** Parse JSON-LD (`@type: Product`) and OpenGraph tags (`og:title`, `og:image`, `product:price:amount`).
3. **Layer 2 (Brazil Retailers):**
   - **VTEX stores (e.g., C&A):** Extract SKU, variant color, gallery images, Pix price, card price, and installment text.
   - **Renner:** Parse SKU/color variant from URL path/query so the exact color variant is captured (not the default page swatch).
4. **Layer 3 (Blocked / HTTP 403 Fallback — e.g., Zara):** Return `{ status: 'blocked', store_name, domain, message }`. The UI immediately renders the calm inline fallback card allowing the user to **paste a product screenshot** (`Ctrl+V` / upload) or enter `Name`, `Color`, and `Pix Price` in seconds.

### C. Curitiba-Grade Weather & Daily Trio Service (`supabase/functions/daily-stylist`)
- **Weather Source:** Free **Open-Meteo API** (`https://api.open-meteo.com/v1/forecast?latitude=...&longitude=...&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,relative_humidity_2m,wind_speed_10m,uv_index&timezone=auto`). No API key required.
- **Styling Logic:**
  1. Reads user's `weekly_schedule` for the current day/time (plus quick-switch weekend occasion tabs).
  2. Evaluates hourly `apparent_temperature` min/max (diurnal swing → triggers removable outerwear layer) and `precipitation_probability` (triggers rain-ready shoes/outerwear).
  3. Excludes items with `laundry_status` in `('laundry', 'drying', 'repair')` and records explicit exclusion notes (e.g., *"Bomber excluded — drying, ready tomorrow"*).
  4. Always returns **3 distinct outfit combinations** per occasion with a concise `reason_line` (e.g., *"Layered for 19°C & afternoon rain"*) and honest compromise banner if clean matches are scarce.

---

## 6. Screen Architecture & Key Interactions (All 12 Screens)

1. **Account & Login (`/auth`):** Split 50/50 editorial screen; prominent **`Continue with Google`** button (Supabase Google OAuth) + collapsible Email/Password fallback.
2. **Onboarding Step 1 — Identity & Gender-Adaptive 5-Photo Capture (`/onboarding/photos`):**
   - Top **`Male` | `Female`** segmented selector that dynamically swaps all 5 pose-guide silhouettes/illustrations (`Full Body Front`, `Full Body Side`, `Face Front`, `Face 45° Left`, `Face 45° Right`) to match the selected gender, and sets default BR size presets.
   - First Name (printed on Outfit Cards), BR-first sizing, collapsible Photo Quality Checklist, and clear LGPD privacy note (private storage, never used to train models, instant deletion).
3. **Onboarding Step 2 — Style, Places & Weekly Schedule (`/onboarding/style`):** Style archetypes, preferred fit, core palette, hard constraints (`No prints`, `Budget ceiling`), editable Places & Weekly Schedule (`Home Office`, `School Run`, `Saturday Church`, `Family Outing`), and Weather City (`Curitiba, Brazil`).
4. **Onboarding Step 3 — Mannequin Review & Approval Gate (`/onboarding/mannequin`):** Front/45°/Side preview on `#E2E1DF`, verification summary, starter outfit, `Approve Mannequin (v1) & Enter Studio` CTA, and `"This doesn't look like me"` retake guidance.
5. **Home Studio Dashboard (`/`):**
   - Hero **"Try on anything from the web"** URL bar + `Auto-complete from my wardrobe` toggle + `Build multi-URL outfit →`.
   - **Styled For Today (3-Card Trio):** Live Curitiba weather + timestamp pill, occasion switcher tabs, 3 complete split-column Editorial Outfit Cards with reason lines, `Open`, `Customize`, `Download`, `Share`, and `Refresh 3 Looks`.
   - Quick Action Strip (`Outfit Builder`, `Add Item`, `Lookbook`) + Wardrobe Snapshot.
6. **Instant Virtual Try-On Composer (`/try-on`):**
   - Left (`42%`): `Single Item` | `Multi-Item` toggle + 5 category slots (`Outerwear`, `Tops`, `Bottoms`, `Shoes`, `Accessories`), each with `Paste URL` | `My Wardrobe` | `Auto-Fill` segmented switch, store/variant/Pix-price state chip, HTTP 403 screenshot fallback, and `Total to Buy` summary + Purchase Decision & Duplicate Warning strip.
   - Right (`58%`): Live **Editorial Outfit Card** matching the signature split layout (`#E2E1DF` full-body mannequin left; white panel right with bold centered uppercase first name, hairline-framed vertical flat-lay stack, centered micro-labels).
7. **Editorial Outfit Card Detail (`/outfit/:id`):** Full-focus view with `Mannequin v1 · 5 references · verified` provenance strip, interactive Piece Inspector (with **Color-Truth Swatch Pair** + `Swap This Piece` + `+ Save to Wardrobe` / `"I bought it"`), Maximize Viewer with **Before/After Truth Slider**, and **Share Outfit Modal** (`Editorial 4:5` | `Social Story 9:16` | `Spec Sheet`, `Copy Image`, `Download PNG`, `Share via Device...`).
8. **Digital Wardrobe (`/wardrobe`):** 4-col grid, search, category/color/brand/BR-size/weather filters, sort (`Recently Added`, `Brand A–Z`, `Most Worn`), serif gap-insight banner, quiet laundry/wear/cost-per-wear micro-labels, and slide-over Item Detail Drawer with 1-tap `Mark Laundry / Drying / Clean`.
9. **Add & Edit Clothing Item (`/wardrobe/new`, `/wardrobe/:id/edit`):** Left preview with `Studio Flat-Lay` ⇄ `Original Photo` toggle + color-verified indicator; right structured form with `URL Autofill`, BR sizes, price paid, purchase date, fabric/weather tags.
10. **Outfit Builder Studio (`/builder`):** Left wardrobe picker with selection badges; right styling board with `Manual` / `Auto-Style` mode, active 5-slot tray (click or drag-to-swap), weather/occasion chips, and live mannequin card preview.
11. **Personal Lookbook (`/lookbook`):** 3-col gallery of saved Editorial Outfit Cards (fixed portrait aspect so head/shoes never crop), filters (`All`, `Owned Only`, `Includes Store URLs`, `Favorites`), provenance line (`3 Owned · 1 Store URL`), `Wear This Today` 1-tap wear logging, download/share actions.
12. **Profile, Mannequin & Settings (`/settings`):** Tabs for `Virtual Mannequin` (version history, 5 refs, display name, regenerate new version), `Style & Weekly Places`, `Account & Sizing` (BR default), and `App Preferences` (`Warm Alabaster` / `Obsidian Night` toggle, **One-Tap JSON + Photo ZIP Data Export**, LGPD photo deletion).

### Mandatory Non-Happy-Path UI States
Every relevant screen must implement: `Render Pending` stone skeleton, `Identity Drift Flagged` alert, `Color Mismatch` swatch pair, `URL Import Blocked (403)` screenshot/manual fallback, `Wrong Variant` switcher, `Laundry/Drying Exclusion` note, `Honest Weather Compromise` banner, `Offline/Stale Weather` indicator, `Wishlist Price/Stock Change` pill, and editorial `Empty States`.

---

## 7. Phased Build Plan

- **Phase 1 — Foundation, Theme & Auth:** Vite + React + TypeScript + Tailwind v4 setup, ATELIER Alabaster & Obsidian Night tokens, responsive desktop top bar + mobile 5-tab bottom bar, Supabase client + SQL migration (`001_initial_schema.sql`), Google OAuth login screen, GitHub Pages deploy workflow.
- **Phase 2 — Onboarding & Mannequin Studio:** Gender-adaptive 5-photo upload screen (Male/Female pose SVGs), Style & Weekly Schedule step, Mannequin Review & Approval screen, client-side WebP compression, private Supabase Storage upload + signed URL hooks.
- **Phase 3 — Digital Wardrobe & Add/Edit Item:** Wardrobe grid, filters, search, item drawer with laundry/wear status, Add/Edit item studio with flat-lay preview toggle and `extract-product-url` autofill.
- **Phase 4 — Instant Virtual Try-On, Editorial Card & Share Engine:** 5-slot URL/Wardrobe/Auto composer, `ai-render-studio` Edge Function (`manual_bridge` + `gemini-nano-banana-3`), HTTP 403 fallback, Color-Truth & Identity QA states, Editorial Outfit Card component, 4:5 & 9:16 PNG compositor + Copy Image + Web Share API modal.
- **Phase 5 — Homepage Styled For Today & Outfit Builder:** Open-Meteo Curitiba weather integration, 3-outfit daily trio engine with occasion switcher and laundry exclusions, Outfit Builder Studio with drag-to-swap and Auto-Style.
- **Phase 6 — Lookbook, Wishlist, Settings & Data Portability:** Personal Lookbook filters + 1-tap wear logging, Wishlist `"I bought it"` promotion + Pix/target-price tracking, Obsidian Night toggle, and 1-tap JSON/ZIP backup export.