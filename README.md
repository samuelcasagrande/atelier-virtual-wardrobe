# ATELIER — Virtual Wardrobe & Personal Styling Studio

Desktop-first, responsive virtual wardrobe and AI personal styling web application hosted on **GitHub Pages** and powered by **Supabase** (Auth, PostgreSQL with strict RLS, Private Storage Buckets, and Edge Functions).

## Architecture Highlights
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 (`HashRouter` for zero-404 GitHub Pages routing)
- **Themes:** Warm Alabaster (`#FAF9F7` default) & Obsidian Night (`#141413` dark toggle)
- **Typography:** `Instrument Serif` + `Plus Jakarta Sans` with `tabular-nums` on all `R$` prices
- **Security:** Strict Row Level Security (RLS) across all 7 tables, 4 private user-isolated Storage buckets (`mannequin-refs`, `mannequin-renders`, `wardrobe-items`, `outfit-renders`), and zero AI secrets on the client.

## Local Development

1. Copy `.env.example` to `.env.local` and provide your Supabase project URL and publishable key:
   ```bash
   cp .env.example .env.local
   ```
2. Install dependencies and start Vite:
   ```bash
   npm install
   npm run dev
   ```
