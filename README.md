# Cyberpunk Bench

Cyberpunk Bench is a benchmark for AI-generated interactive 3D scenes. Each model gets the same brief, builds one cyberpunk scene rendered in real time in the browser, and ships it as a complete, self-contained WebGL app. The playground is a thin shell that lets you switch between those apps and compare them.

Live at [cyber-bench.martinzokov.com](https://cyber-bench.martinzokov.com).

## The brief

The exact prompt every model receives will live in [`PROMPT.md`](PROMPT.md), word for word, so any scene can be traced back to what the model was asked for.

## Models

| Model | Reasoning | Time to build | App |
| --- | --- | --- | --- |
| GPT-6.1 Terra | Not exposed | 1m 22s | [`apps/gpt-6.1-terra`](apps/gpt-6.1-terra) |
| GPT-6.1 Sol | Medium | 3m 48s | [`apps/gpt-6.1-sol`](apps/gpt-6.1-sol) |
| GPT-6 | Not exposed | 6m 20s | [`apps/gpt-6`](apps/gpt-6) |
| Haiku 5.5 | Not exposed | 6m 38s | [`apps/haiku-5.5`](apps/haiku-5.5) |
| GPT-6 Sol | Medium | 11m | [`apps/gpt-6-sol`](apps/gpt-6-sol) |
| Opus 5.5 | Medium | 12m | [`apps/opus-5.5`](apps/opus-5.5) |
| Sonnet 5.5 | Medium | 18m | [`apps/sonnet-5.5`](apps/sonnet-5.5) |
| GPT-6.3 Astra | XHigh | 19m 24s | [`apps/gpt-6.3-astra`](apps/gpt-6.3-astra) |


**GPT-6** builds Sector 09: a flooded city canyon beneath the Helios corporate communications ring. Procedural window textures cover the surrounding towers, neon signs light the waterfront, and planar reflections mirror the city in its canal. An elevated maglev, flying traffic, falling rain and a rotating relay animate the scene, with bloom and an orbitable cinematic camera. The runtime did not expose the reasoning setting for this run.

**GPT-6 Sol** builds Noctis, District 07: a dense neon city canyon ruled by the Helix arcology and its glowing surveillance eye. Lit facades, holographic advertisements, elevated transit, flying traffic and falling rain fill the street-level view, with bloom and a camera that can orbit or tour automatically.

**Opus 5.5** builds Neo-Kairos, 2089: a rain-soaked megacity around the stepped black arcology of VANTA-SHIGURE, whose giant holographic eye hovers in front of the tower and stares back at the camera. Every building is one instance of a unit box with its windows, shopfronts, neon trims and crown lights drawn in a single fragment shader. Canvas-drawn ads and kanji blade signs, flying traffic, sweeping searchlights, lightning in underlit smog and a planar-reflected wet street grid sit on top, finished with bloom, chromatic fringing and grain.

**Sonnet 5.5** builds Kessler City, Sector 12: a rain-soaked neon avenue that runs like a canyon to the stepped black Halcyon-Voss arcology, crowned with racing halo rings and a red beam that pierces the cloud deck beneath its slogan, "Tomorrow, owned." Buildings are instanced boxes whose windows, shopfronts, neon trims and data pulses are drawn procedurally in GLSL. Animated ad screens, neon blade signs, maglev trains on viaducts, an ad blimp, patrol drones, flying traffic, umbrella crowds and a planar-reflected wet street with rain ripples sit under lightning-lit smog, finished with bloom, chromatic aberration and grain, and a corporate-dystopia news ticker.

**Haiku 5.5** builds Neo-Veridian, Orbital Corporate Zone 07: a seeded grid of neon-signed towers around the tiered Nexus tower, whose emblems, tilted crown and rotating searchlights anchor the skyline. Procedural window and sign textures, wet streets, rain, instanced ground and air traffic, glitching holographic ads and orbital rings sit under bloom, film grain and a cinematic auto-tour camera. It was run through `claude -p` with no effort setting passed, so the CLI default applied.

**GPT-6.1 Sol** builds Nocturne, Sector 09: a neon corporate city in acid rain, with wet-road reflections, flying traffic, an atmospheric readout panel and a camera that can orbit or tour automatically.

**GPT-6.1 Terra** builds Neon District, Sector 07: a rainy corporate avenue with a procedural skyline, instanced windows, neon billboards, a hovering vehicle and an orbitable camera. It received only the brief in a fresh subagent context, with instructions to access only its own app directory. The subagent runtime did not expose its reasoning setting; time is measured from dispatch of the brief to the completed app.

**GPT-6.3 Astra** builds District 09 — Neon Rain: a rain-soaked street junction hemmed in by corporate skyscrapers, where neon shopfronts and billboards burn through the downpour and the pavement mirrors them back. Buildings, vehicles, pedestrians, overhead transit and signage are generated in JavaScript, the wet road samples a second render from beneath it, and animated trains and surveillance drones cross overhead, finished with bloom, edge shading and grain. You drag to look and walk the junction with WASD, with ambient sound on `M`. It was run through the Codex CLI (codex-cli 0.177.3) at reasoning effort xhigh, and received only the brief in a separate folder outside this repo.

Every model runs at the highest reasoning setting it offers, so the times are comparable as "best effort", not as like-for-like compute. Time to build is wall-clock from the brief to a working app.

## How it works

Model apps are kept exactly as the model wrote them — their own Three.js version, their own build, their own in-scene UI. They are not ported to a shared renderer, because the point of the benchmark is what the model actually produced.

Each app builds to `apps/playground/public/models/<model-id>/`, and the playground loads the selected one in an iframe. That isolation is what lets two apps on different Three.js versions coexist, and it keeps each model's post-processing and animation loop intact.

That output is generated, not committed, so the playground's own `dev` and `build` scripts build every model app in `apps/` first. Deploying works whether the host builds from the repo root or from `apps/playground`.

## Requirements

- Node.js compatible with Vite 6 and React 19.
- pnpm 10.33.0, as declared in `packageManager`.

## Getting started

```sh
pnpm install
```

```sh
pnpm dev
```

`pnpm dev` builds every model app first, then starts the playground. Open the Vite URL it prints, by default:

```txt
http://localhost:5173/
```

The first model in the list is the default. Deep-link to a model with the `model` search param:

```txt
http://localhost:5173/?model=<model-id>
```

To work on a single model app with hot reload, run it on its own:

```sh
pnpm --filter @cyberpunk-bench/<model-id> dev
```

## Scripts

```sh
pnpm dev          # Build the model apps, then start the playground
pnpm build        # Build the model apps, then build the playground
pnpm build:models # Build only the model apps into the playground's public dir
pnpm preview      # Preview the production build
pnpm check        # Run Biome/Ultracite checks
pnpm fix          # Apply Biome/Ultracite fixes
pnpm typecheck    # Run TypeScript checks for the playground
pnpm test:visual  # Run Playwright smoke tests
```

`pnpm test:visual` expects a server to be running, and defaults to the preview port. Set `CYBERPUNK_BENCH_URL` to point somewhere else:

```sh
CYBERPUNK_BENCH_URL=http://localhost:5173/ pnpm test:visual
```

The smoke test loads each model on desktop and mobile viewports, confirms the URL state, checks that the model's canvas has a live WebGL context, watches for page errors, and writes screenshots to `tests/visual`.

## Workspace

```txt
apps/playground       Vite React shell: model selector and viewport
apps/<model-id>       One model's cyberpunk scene, as the model wrote it
tests/visual          Playwright smoke test and generated screenshots
```

Only the playground follows this repo's lint and formatting standards. The model apps are excluded in `biome.jsonc` so their code stays byte-for-byte as generated.

## Deployment

The site is hosted on Vercel. `vercel.json` builds from the repo root with `pnpm build` and serves `apps/playground/dist`.

## UI notes

The playground uses shadcn components and semantic Tailwind tokens — `bg-background`, `text-muted-foreground`, `border-border` and component variants. It deliberately draws nothing over the viewport except a load state, since each model app renders its own title and HUD.

The selected model is stored in the URL with the simplest `nuqs` `useQueryState` flow.

## Credits

Forked from [4 Elements](https://github.com/TheOrcDev/4elements) by TheOrcDev, whose playground architecture this reuses.

## Resources

- [Base UI](https://base-ui.com/) — unstyled, accessible React component primitives.
