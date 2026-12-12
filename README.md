# GitTerra

**Turn any public GitHub repository into a rotatable isometric brutalist city diorama.**

100% client-side architectural visualization powered by React, TypeScript, Three.js, and Tailwind CSS v4. Top-level folders become raised City Districts separated by wide avenues, subfolders form blocks, and individual files are synthesized into procedural multi-part architectural structures connected by glowing co-edit transit arcs.

![GitTerra — Obsidian Mode](docs/screenshots/obsidian.png)

---

## Visual Modes

Switch instantly with keys `1`–`4` or the right-edge vertical micro-rail. Floating HUD polarity adapts automatically between dark frosted glass (`Obsidian`, `Blueprint`) and cool light frosted glass (`Gallery`, `Risograph`).

| Obsidian (`1` — Default) | Gallery (`2`) |
| :---: | :---: |
| ![Obsidian Mode](docs/screenshots/obsidian.png) | ![Gallery Mode](docs/screenshots/gallery.png) |

| Blueprint (`3`) | Swiss Risograph Poster (`4`) |
| :---: | :---: |
| ![Blueprint Mode](docs/screenshots/blueprint.png) | ![Risograph Mode](docs/screenshots/risograph.png) |

---

## Interface & Workflow

| Repo Command Modal (`⌘K` / `/`) | Typology Breakdown Popover |
| :---: | :---: |
| ![Command Modal](docs/screenshots/command-modal.png) | ![Typology Breakdown](docs/screenshots/typology-breakdown.png) |

---

## Highlights

- **Zero Blank State:** Ships with three pre-baked repository snapshots (`vercel/next.js`, `BurntSushi/ripgrep`, `supabase/supabase`) so an animated city renders on first paint.
- **Single-Call GitHub Ingestion:** Load any public GitHub URL or `owner/repo` via `GET /repos/{owner}/{repo}/git/trees/{branch}?recursive=1` with noise filtering (`node_modules`, lockfiles, `dist`), `sessionStorage` caching, and an optional PAT stored in `localStorage` for 5,000 req/hr.
- **Deterministic Squarified Treemap City Engine:**
  - **TypeScript / JS** — Stepped glass-and-concrete monoliths with recessed horizontal floor plates.
  - **Rust / C / C++** — Heavy chamfered brutalist towers with buttresses and oxidized-copper domes.
  - **CSS / Styling** — Slender lit utility spires with glowing antenna conduits.
  - **Python / Go / Java** — Terraced modular civic blocks with rooftop vents.
  - **Docs / Config** — Low-rise courtyard plinths and slabs.
- **Co-Edit Transit Arcs & Commit Timeline Scrubber:** Connects frequently co-edited files across districts with elevated catenary arcs and animates added, modified, and deleted structures as you scrub through recent commits.
- **4K Architectural Poster Export:** Renders the current diorama at `3840×2160` framed inside a Swiss drafting poster layout with border, repo title, commit hash, stats, language legend, compass, and scale bar.
- **Spatial Floating HUD & Zen Mode:** Full-bleed viewport with minimal edge-anchored frosted-glass controls, hover building spec card, and `H` Zen toggle to hide all UI chrome.

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `⌘K` / `Ctrl+K` / `/` | Open Repo Command Modal |
| `1` / `2` / `3` / `4` | Switch mode (`Obsidian`, `Gallery`, `Blueprint`, `Risograph`) |
| `R` | Reset orthographic camera framing |
| `H` | Toggle Zen Mode (hide/show HUD) |
| `Esc` | Close open modal or popover |

---

## Running Locally

```bash
# Install dependencies (bun or npm)
bun install

# Start the dev server on http://localhost:3000
bun run dev

# Type-check and build for production
bun run lint
bun run build
```

---

## Project Structure

```text
src/
├── components/   # Spatial floating HUD (CommandModal, RightMicroRail, TimelineCapsule, TopRightCluster, SpecCard)
├── data/         # Pre-baked repository snapshots (next.js, ripgrep, supabase)
├── engine/       # Deterministic squarified treemap, noise filtering, height scaling, timeline deltas
├── scene/        # Three.js viewport, procedural geometries, themes, Risograph post-processing shader
├── services/     # Single-call GitHub API tree & commits ingestion + sessionStorage cache
├── types/        # Shared TypeScript interfaces
└── utils/        # 4K Swiss poster exporter & UI theme polarity tokens
```
