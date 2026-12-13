# Prodigy's Creation — Vercel-Ready 3D Web Suite

> **"Anyone can generate a website in 2026. We engineer how your customers feel."**

This package is pre-configured for **zero-config Vercel deployment** with clean URLs (`/`, `/clinic`, `/gym`, `/student`), security headers, a custom `404.html`, and zero build-step overhead.

---

## Vercel Project Structure

```text
.
├── index.html          # Route: /          (Prodigy's Creation Crossroads Hub)
├── 404.html            # Custom branded 404 page
├── favicon.svg         # Vector monogram favicon
├── robots.txt          # Search engine crawler config
├── vercel.json         # Clean URLs, rewrites & HTTP security headers
├── package.json        # Local dev & Vercel CLI scripts
├── .gitignore          # Ignores .vercel, node_modules, OS artifacts
├── README.md           # Deployment & architecture guide
├── SKILL.md            # Reusable Luxury 3D Web Engineering Playbook
├── WHAT_IS.md          # Complete system-by-system encyclopedia
└── worlds/
    ├── clinic.html     # Route: /clinic    (Nila Medical Sanctuary)
    ├── gym.html        # Route: /gym       (VAJRA IRON Underground Strength House)
    └── student.html    # Route: /student   (PRODIGY // 7-Act Systems Portfolio)
```

---

## Deploy to Vercel (3 Ways)

### Option 1 — GitHub + Vercel Dashboard (Recommended)
1. Unzip this archive directly into your repository root (so `index.html` and `vercel.json` sit at the top level).
2. Push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial Prodigy's Creation Vercel deploy"
   git push -u origin main
   ```
3. In [Vercel](https://vercel.com/new), import the repository:
   - **Framework Preset:** `Other`
   - **Build Command:** *(leave empty — static zero-build)*
   - **Output Directory:** `.` *(or leave default)*
4. Click **Deploy**. Your live routes will be `/`, `/clinic`, `/gym`, and `/student`.

### Option 2 — Vercel CLI (One Command)
```bash
npm i -g vercel
vercel --prod
```

### Option 3 — Local Preview Before Deploying
Use Vercel's local dev server so clean-URL rewrites (`/clinic`, `/gym`, `/student`) work identically to production:
```bash
npx vercel dev
```
