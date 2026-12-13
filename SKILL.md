---
name: prodigys-creation-luxury-3d-web
description: End-to-end design and engineering playbook for building multi-million-dollar 3D WebGL, kinetic typography, and procedural Web Audio websites across Clinics, Gyms, Agencies, and Engineering Portfolios.
---

# SKILL.md — Prodigy's Creation Luxury 3D Web Engineering Playbook

This document captures the exact design language, psychological UX frameworks, Three.js engineering standards, kinetic typography physics, and Web Audio synthesis patterns used across the **Prodigy's Creation** suite. Use it as a repeatable blueprint for any future client build.

---

## 1. The 60 / 30 / 10 Architectural Color Rule
Never smear accent colors across large backgrounds. Every world strictly enforces:
- **60% Dominant Canvas:** Sets the emotional baseline (e.g., `#F4F5F7` Architectural Alabaster for medical calm; `#0B0B0D` Forged Basalt for underground iron; `#07090F` Studio Obsidian for systems engineering).
- **30% Structural Contrast:** Full-bleed architectural chambers, panels, and typography framing (`#0B111A` Midnight Obsidian, `#15161A` Cast-Iron Charcoal, `#111624` Slate).
- **10% Kinetic Accent:** Rationed strictly to active focal points, caliper hairlines, live telemetry, hover reticles, and primary CTAs (`#A68B5B` Champagne Gold, `#E06338` Molten Copper, `#7AA2F7` Cobalt-Ice).

---

## 2. Kinetic Motion-Graphics Typography System
Text is never static decoration — it behaves like physical broadcast motion graphics:
1. **Shutter-Mask Curtain Reveals:** Wrap characters or words in `overflow: hidden` masks; animate `translateY(115%) scaleY(1.12) -> translateY(0) scaleY(1)` with `cubic-bezier(0.16, 1, 0.3, 1)` and `18–24ms` stagger.
2. **Spring-Damped Proximity Hover Physics:** Track pointer coordinates relative to every letter's bounding center. Apply Gaussian/cosine distance falloff (`radius ~ 140px`) into damped spring targets (`liftY`, `skewX`, `ghostOffsetX`, `ghostOffsetY`).
3. **Dual-Layer Wireframe Ghost Overlay:** Duplicate each hero character as an absolute sibling styled with `color: transparent; -webkit-text-stroke: 1.5px var(--accent);`. Offset it dynamically by cursor velocity to create a tactile motion-graphics trail.
4. **Sliding Precision Reticle Bar:** Track the active hovered word/letter and smoothly lerp a `2px` glowing accent bar underneath it.
5. **14ms Dual-Layer Character Roll:** Buttons and nav links stack two identical text layers; on hover, layer A rolls `-100%` up while layer B rolls in from `+100%` with per-character `14ms` delay.
6. **Zero AI-Template Clichés:** No generic SaaS card grids with identical rounded shadows, no ALL-CAPS eyebrow spam above every heading, no unnecessary tabs when an editorial accordion or spatial rail tells a clearer story.

---

## 3. Three.js r128 Zero-Error 3D Scene Standards
1. **Strict Floor Grounding (`y = 0`):** Every standing mesh or group calculates `position.y = height / 2` (or builds sub-meshes relative to a group origin at `y = 0`). Never let equipment float or sink.
2. **Lighting Metallic Surfaces Properly:** `MeshStandardMaterial` with high `metalness` renders pure black without sufficient lighting. Always combine:
   - `THREE.HemisphereLight(skyHex, groundHex, 0.85–1.1)` for ambient contour readability.
   - Key `THREE.DirectionalLight` for crisp edge highlights.
   - Local station `THREE.PointLight`s matching the world's accent color.
   - Calibrated PBR ranges: matte cast iron (`metalness: 0.42, roughness: 0.46`), brushed steel (`metalness: 0.62, roughness: 0.28`), chrome (`metalness: 0.72, roughness: 0.18`).
3. **Zero GLSL Precision Mismatches:** When writing custom `THREE.ShaderMaterial` in Three.js r128, **never** manually write `precision mediump float;` inside the fragment shader if uniforms are shared with the vertex shader — Three.js injects matching precision headers automatically.
4. **Unified Damped Camera Rig:** Drive `camera.position` and `camera.lookAt` exclusively through smoothed `THREE.Vector3` targets (`lerp(target, 0.08)`). Gate side-angle camera overrides strictly to their scroll window so scrolling up or down always returns smoothly to the primary spine.
5. **Procedural High-DPI CanvasTextures:** Generate rubber floor grain, oak wood planks, motivational posters, neon signs, and calibrated weight-plate markings via offscreen `HTMLCanvasElement` (`512x512` or `1024x512`) so the entire project stays 100% self-contained with zero broken external image links.

---

## 4. Procedural Web Audio Synthesis Standards
Every world has a distinct psychological soundscape synthesized natively via `AudioContext` (zero MP3 dependencies):
- **Agency Hub (`index.html`):** Deep architectural obsidian drone + harmonic swell on typography-to-core merge.
- **Medical Sanctuary (`worlds/clinic.html`):** True stereo **6 Hz Binaural Beats** (`174 Hz` Left / `180 Hz` Right via `StereoPannerNode`), `4 Hz` C4 shimmer, `87 Hz` sub-warmth, and `0.1 Hz` breathing low-pass pink noise.
- **Underground Gym (`worlds/gym.html`):** Driving **128 BPM Stereo Dark Phonk** loop (pitch-envelope 808 kick, filtered noise hi-hats, D-minor sawtooth bassline, stereo-panned dark synth stabs) + procedural metallic iron plate clank SFX + sub-bass barbell drop thud.
- **Engineering Portfolio (`worlds/student.html`):** Subtle **14 Hz Focus Pulse** + soft mechanical terminal keystroke clicks.

---

## 5. Psychological UX Rules by Vertical
- **Clinics (Doctor-First):** Reduce cortisol on Frame 0. Lead with clarity and unhurried time, offer a 10-second breathing sync, translate medical specialties into plain-language patient symptoms, show transparent consultation duration (45 min) and outpatient emergency clarity, and end with a 3-step zero-friction desk.
- **Gyms (Environment-First):** Make the visitor feel like they physically walked onto the lifting floor. Surround them with recognizable iron equipment, let them physically load plates onto a 3D barbell, reward scrolling with a non-intrusive evolving companion (**RAX**), and close with a tactile metallic Access Keycard.
- **Students / Engineers (Proof-First):** Recruiters and founders want depth, not buzzwords. Prove capability immediately via an interactive systems mode switcher, filterable deep-dive case studies with real architecture diagrams & metrics, a working CLI terminal sandbox, benchmark telemetry, and a one-click recruiter dossier.
