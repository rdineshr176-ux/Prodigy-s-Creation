# Prodigy's Creation — Dual-Platform (Desktop + Dedicated Mobile) Vercel Suite

> **"Anyone can generate a website in 2026. We engineer how your customers feel."**

This production-ready Vercel bundle serves **two purpose-built experiences automatically**:
- **Desktop visitors** receive the full widescreen 3D suite (`/`, `/clinic`, `/gym`, `/student`).
- **Mobile visitors** are automatically routed — via both **Vercel Edge User-Agent rewrites** in `vercel.json` AND a **zero-flicker viewport detector** — to dedicated 9:16 portrait-engineered mobile worlds (`/m`, `/m/clinic`, `/m/gym`, `/m/student`).

---

## Project Structure

```text
.
├── index.html          # Desktop Hub (/)
├── 404.html            # Branded 404 fallback
├── favicon.svg         # Vector monogram favicon
├── robots.txt          # Crawler rules
├── vercel.json         # Edge Mobile UA rewrites + clean URLs + security headers
├── package.json        # Dev & deploy scripts
├── .gitignore
├── README.md
├── SKILL.md            # Reusable Luxury 3D Web Engineering Playbook
├── WHAT_IS.md          # Complete System Encyclopedia
├── worlds/             # Dedicated Desktop Worlds
│   ├── clinic.html     # /clinic
│   ├── gym.html        # /gym
│   └── student.html    # /student
└── m/                  # Dedicated Mobile Worlds (9:16 Portrait + Touch-Scrub + Thumb Dock)
    ├── index.html      # /m
    ├── clinic.html     # /m/clinic
    ├── gym.html        # /m/gym
    └── student.html    # /m/student
```

---

## Deploy to Vercel
1. Extract this ZIP directly into your repository root (so `index.html` and `vercel.json` are at the top level).
2. Import into [Vercel](https://vercel.com/new) with **Framework Preset: `Other`**, empty Build Command, Output Directory `.`, and click **Deploy** — or run:
   ```bash
   npx vercel --prod
   ```
3. To preview the Desktop site on a phone, append `?view=desktop` (or tap **DESKTOP ↗** in the mobile header).
