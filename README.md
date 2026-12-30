# Arka SMP

Web platform and staff dashboard for **Arka SMP**, built with SvelteKit, TypeScript, NeonDB, and Cloudflare Pages.

## Stack

- **Frontend**: Svelte 5, SvelteKit 3, WebGL 2.0
- **Database**: NeonDB (`@neondatabase/serverless`)
- **Hosting**: Cloudflare Pages (`@sveltejs/adapter-cloudflare`)

## Setup

```bash
cp .env.example .env
npm install
npm run dev
```

Set your Discord OAuth2 redirect URI to `http://localhost:5173/api/dash/callback`.

## Scripts

```bash
npm run check     # Typecheck and Svelte diagnostics
npm run build     # Build for Cloudflare Pages (.cloudflare/pages)
npm run preview   # Preview production build
npm run deploy    # Build and deploy to Cloudflare Pages
```
