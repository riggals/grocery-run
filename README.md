# GroceryRun

A fast, shareable, mobile-first grocery list PWA mapped to your store's walking path (starting with **Aldi**, plus **Standard Grocery**, **Costco**, **Target**, and custom stores) with phone-camera barcode scanning.

**Live App:** https://riggals.github.io/grocery-run/

## Features
- **Instant Local Mode** — try everything right away offline with no account required.
- **Real-Time Family Sync** — sign in with Supabase Auth, create or join a household via a 6-character invite code (or `?join=CODE` link), and sync live across phones via Supabase Realtime.
- **Store Walking-Path Mapping** — switch stores at the top to immediately re-sort your list along that store's layout. Includes Aldi's 13-aisle walking path, Standard Grocery, Costco, Target, custom store cloning, drag/arrow reordering, and one-tap **Reverse Path**.
- **Remembered Per-Store Aisles** — move an item to a different aisle for one store and GroceryRun remembers it forever for that store.
- **Phone-Camera Barcode Scanning** — native `BarcodeDetector` with `html5-qrcode` fallback, plus manual entry. Checks saved household/local barcodes first, then Open Food Facts v2, and remembers store-brand items (like Aldi private labels) after one quick entry.
- **Installable PWA** — warm high-contrast mobile UI, custom app icons, and offline-resilient Service Worker.

## Development
```bash
npm install
npm test
npm run dev
npm run build
```

## Supabase Configuration
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (never use a `service_role` key in the frontend). Migrations live in `supabase/migrations/`.

## License
MIT © 2026 Steven Riggall
