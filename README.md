# Restaurant & Lounge POS — Frontend

Modern React + Vite + Tailwind CSS v4 frontend for the single-business Restaurant & Lounge POS Management System.

## Highlights
- **Light & Dark Themes** persisted in `localStorage` with zero-flash boot script
- **Role-Based UI** (`ADMIN` and `CASHIER`) with protected routes and session expiry handling
- **Fast POS Checkout** — Dine-in (table number) & Takeaway, instant product search (`/` shortcut), category pills, cart item notes, discounts, split payments across Cash / Bank Transfer / Card, cash change calculator, partial/pending orders
- **Thermal Receipt Printing** — Clean 58mm & 80mm CSS `@media print` templates, receipt preview, sales history reprinting, and optional QZ Tray direct printing layer
- **Admin Modules** — Dashboard analytics, Products & Categories management (with image uploads), Sales History & Refund Authorization, Reports + CSV Export, Staff Management & Audit Logs, Business & Receipt Settings

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` from `.env.example`:
   ```env
   VITE_API_URL=http://localhost:5000/api
   ```

3. Start the dev server (ensure the backend API is running on port `5000`):
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173`. On first launch, you will automatically be routed to `/setup` to initialize your business name and first administrator account.

## Thermal Printing Notes
- **Browser Printing (Default):** Works out of the box via `window.print()` with dedicated `58mm` and `80mm` thermal CSS templates. Set browser print margins to **None** and disable headers/footers in the browser print dialog for cleanest output.
- **Optional QZ Tray Direct Print:** Enable QZ Tray mode in **Settings → Receipt & Thermal Printer Settings** on terminals where QZ Tray desktop software is installed and tested with your physical printer.

## Deployment on Vercel
1. Import this frontend repository into Vercel.
2. **Framework Preset:** Vite (`npm run build`, output directory `dist`).
3. **Environment Variable:**
   - `VITE_API_URL=https://your-backend.onrender.com/api`
4. `vercel.json` is already configured with SPA rewrites so client routes (`/pos`, `/sales`, `/settings`, etc.) work on refresh.
5. Make sure your backend's `CLIENT_URL` environment variable includes your Vercel domain (`https://your-frontend.vercel.app`).
