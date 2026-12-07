# Comic Director

> **A local-first 3D/2D desktop comic, manga, webtoon, and animatic studio with non-destructive layers, 10-format export, and a human-in-the-loop AI director.**

---

## 1. Product Purpose

**Comic Director (`v1.0.0`)** is a desktop authoring studio for creating comics, manga, vertical webtoons, and animatics. It combines 3D skeletal character staging, camera/lighting direction, non-destructive 2D retouching, multi-page lettering, and timeline animatics inside a single portable `.comicproj` workspace.

---

## 2. Problem Statement

Purely generative AI comic tools break character consistency across panels and strip creators of fine-grained directorial control over staging, camera angles, pacing, and typography. Conversely, traditional 3D/2D pipelines require juggling disconnected tools.

Comic Director solves this by separating **3D staging** (skeletal rigs, 180° camera rule checks, lighting) from **2D retouching** and **page lettering**, while constraining AI assistance to structured `AIProposal` objects that require **explicit human approval** before any scene or panel state is modified.

---

## 3. Concept & Architecture

```mermaid
flowchart LR
    Script["Script & Beat Parser (TXT/MD/DOCX)"] --> Stage["3D Stage & Camera (Three.js + @pixiv/three-vrm + 21-joint IK)"]
    Stage --> Retouch["Non-Destructive 2D Retouch (PixiJS)"]
    Retouch --> Pages["Page Layout & Lettering (300 DPI, LTR/RTL)"]
    Pages --> Export["10-Format Exporter (PNG/JPEG/WebP/PDF/CBZ/SVG/ORA/Webtoon/GIF/MP4)"]
    AI["AI Director (aiEngine.ts: offline / Ollama / OpenAI-compatible)"] -->|"Emits AIProposal (pending -> approved/rejected)"| Cmd["CommandBus (200-step Undo/Redo, Zustand + Immer)"]
    Cmd --> Stage
    Cmd --> Pages
    Store["Portable .comicproj (node:sqlite v1->v2)"] <--> Cmd
```

- **Stack:** Electron 35, React 19, TypeScript, Zustand + Immer (`CommandBus` Undo/Redo up to 200 steps), Three.js (`@pixiv/three-vrm`), PixiJS, Zod, `node:sqlite`, `pdf-lib`, `fflate`.
- **14 Domain Modules:** Script parsing, Characters (21-joint analytical 2-link IK solver), Stage & Camera (180° rule check, 10 render styles), 2D Retouching, Layout & Lettering (300 DPI, LTR/RTL reading order, Cyrillic wrapping), Timeline/Animatic, and Multi-Format Export.
- **Human-in-the-Loop AI (`aiEngine.ts`):** Supports `offline-director`, `local-ollama`, and `openai-compatible` adapters across 13 directorial capabilities. Every AI suggestion is emitted as a typed `AIProposal` (`pending` → `approved` / `rejected`) and explicitly warns if an action attempts to overwrite a 3D character with a flat image. *(No automated `Judge` agent is implemented; all proposal acceptance is strictly human-driven.)*
- **Built-in `CC0-1.0` Asset Library:** 13 characters, 115 skeletal poses, 16 3D locations, 105 props, 10 page templates, and 6 procedural WAV sound effects (`docs/LICENSES.md`).

For deeper architectural details, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/FORMAT_SPEC.md](docs/FORMAT_SPEC.md), and [docs/BUILD.md](docs/BUILD.md).

---

## 4. Key Features

- **7 Studio Modes:** Script, Characters, Staging, Camera, Storyboard, Pages, and Publish (RU/EN UI, Light/Dark themes).
- **Non-Destructive 3D-to-2D Pipeline:** Updating a 3D pose re-renders the frame while preserving independent 2D retouch layers.
- **10 Export Formats:** PNG, JPEG, WebP, multi-page PDF (`pdf-lib`), CBZ (`ComicInfo.xml`), SVG, layered OpenRaster (`.ora`), vertical Webtoon, GIF89a, and MP4 (via external system `ffmpeg`).
- **Portable `.comicproj` Format:** SQLite-backed project files with schema migration (`v1 → v2`) and crash recovery.

---

## 5. Screenshots

### 3D Staging & Manga Render Style
![Comic Director 3D Staging & Manga Mode](docs/screenshots/comic_director_stage_manga.png)

### Page Layout & Lettering Editor
![Comic Director Pages & Lettering Editor](docs/screenshots/comic_director_pages_editor.png)

---

## 6. Installation & Minimal Reproducible Run

### Prerequisites
- Node.js `v22+` / `v24+`
- Optional: `ffmpeg` on `PATH` for MP4 animatic export

### Build & Test
```bash
npm ci
npm run typecheck
npm test
npm run build
```

### Launch Web Preview or E2E Tests
```bash
# Vite web preview
npm run dev:web

# Playwright E2E tests
npm run test:e2e
```

---

## 7. Test Results & Verification

- **Automated Tests:** `12/12` Vitest unit and 20-step integration tests + Playwright E2E scenario in Chromium (`v1.0.0`); Windows NSIS installer and portable `.exe` builds verified (`docs/VERIFICATION_REPORT.md`).

---

## 8. Limitations & Readiness Stage

- **Readiness Stage:** `v1.0.0` completed desktop release.
- **Limitations:**
  - External paid LLM generation was tested using `test-mock` rather than live API spend.
  - Headless Node CLI PNG rasterizer uses a simplified fallback for Cyrillic speech bubbles (full native Canvas 2D rendering is used inside Electron/Chromium; SVG and PDF preserve full UTF-8 Cyrillic).
  - Windows executables are unsigned developer builds.

---

## 9. Author Role & AI-Agent Attribution

- **Author (Ruslan Nazarov — AI Product Architect & Researcher):** Defined the 14-module architecture, 3D-consistency protection rules, `AIProposal` human-in-the-loop contract, and directed the 20-step acceptance verification.
- **AI Coding Agents:** React/Three.js/PixiJS/Electron implementation, 21-joint IK solver, procedural `CC0-1.0` assets, and Vitest/Playwright test suites were implemented by AI coding agents under author specifications.

---

## Licensing Note

`package.json` declares `"license": "MIT"` and [docs/LICENSES.md](docs/LICENSES.md) documents `CC0-1.0` for the built-in procedural asset library and third-party NPM licenses. No root `LICENSE` file is included pending final author confirmation of the `MIT` license declaration.
