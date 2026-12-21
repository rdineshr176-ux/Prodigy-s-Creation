# Deploying Prodigy's Creation to Vercel

## One-time Setup (Commit Self-Hosted Assets)
Run once on your machine so Vercel never needs to fetch fonts or Three.js at build time:
```bash
bash scripts/fetch-vendor.sh   # macOS / Linux
# OR on Windows PowerShell:
# .\scripts\fetch-vendor.ps1
```
Commit `vendor/` and `assets/fonts/` to Git.

## Route A: GitHub -> Vercel Dashboard (Recommended)
1. Push this repository to GitHub.
2. Open [vercel.com/new](https://vercel.com/new) and click **Add New Project**.
3. Import your repository.
4. Set **Framework Preset** to **Other** (`vercel.json` automatically configures `buildCommand` and `outputDirectory: "dist"`).
5. Click **Deploy**. Your first live URL will be `https://<project>.vercel.app`.

## Route B: Vercel CLI
```bash
# Preview deployment (automatically gets noindex + Disallow-all robots.txt)
npx vercel

# Production deployment
npx vercel --prod
```

## Adding a Custom Domain
1. In Vercel Project Settings -> **Domains**, add your domain (e.g. `prodigyscreation.in`) and update DNS records.
2. Once verified, set `required.domain` in `config.js` to `"https://prodigyscreation.in"`.
3. Run `npm run verify` locally and push to deploy.

## Rollback
In the Vercel Dashboard -> **Deployments**, open the previous working deployment menu (`...`) and click **Instant Rollback**.

## First-Deploy Checklist
- [ ] Click **Get a quote on WhatsApp** and the floating WhatsApp button; verify prefilled text names the page viewed.
- [ ] Test the real enquiry form on `/#contact` and verify demo forms on `/demos/clinic/` and `/demos/gym/` stay preview-only.
- [ ] Open `/` and `/demos/clinic/` on a 360px phone; confirm zero horizontal overflow.
- [ ] Run `npm run qa` and verify Lighthouse Mobile scores (Fast >= 90, Cinematic >= 75).
- [ ] Paste your live URL into WhatsApp / LinkedIn to verify the 1200x630 `og-default.png` share preview card.

## Experience modes (mobile behaviour)
- Phones default to **Fast** mode: text, photos and enquiry buttons load immediately, and three.js is never downloaded before the visitor asks for it.
- Visitors can opt into **Cinematic** mode at any time from the menu (`Mode: Fast` -> `Mode: Cinematic`); the choice is remembered in `localStorage` under `pc_experience_mode`.
- Reduced-motion preference, Data Saver, 2G/3G, low memory and missing WebGL always force Fast mode and cannot be overridden.
- On the gym demo, the plate loader and camera director are Cinematic-only. Fast mode shows an explanatory note instead of dead buttons.
