# District 09 — Neon Rain

An interactive Three.js street scene, served by Vite. The city is rendered locally with WebGL 2. The camera stays within the junction.

## Run

Use Node.js 22.12+ or 24. Run `npm ci` and `npm run dev`, then open the address printed by Vite. Run `npm run build` and `npm run preview` to check the production bundle.

## Explore

| Input | Action |
| --- | --- |
| Drag or arrow keys | Look around |
| WASD | Move within the intersection |
| Scroll or pinch | Zoom |
| R or double-click | Reset the camera |
| Space | Pause or resume |
| M | Toggle rain and synth ambience |
| F | Toggle fullscreen where supported |

Sound starts muted. The scene starts paused when the browser requests reduced motion.

## Rendering

The buildings, vehicles, pedestrians, overhead transit and signs are generated in JavaScript. The pavement samples a second render from below the road. Surface noise, moving ripple normals and variable mip levels break up the reflections. A separate cube map captures neon lights for the coupe. The final pass adds bloom, edge shading and grain.

The two artwork textures are documented in [ART.md](ART.md). The signs use a local glyph subset of Noto Sans JP ExtraBold from @expo-google-fonts/noto-sans-jp, under the [SIL Open Font License](public/fonts/OFL.txt).
