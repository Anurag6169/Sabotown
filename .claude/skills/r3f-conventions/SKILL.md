---
name: r3f-conventions
description: Sabotown's rules for writing Three.js / React Three Fiber / drei code. Use whenever creating or changing anything rendered in the 3D scene - components under client/, meshes, models, cameras, the game loop (useFrame), instancing, or performance work.
---

# R3F conventions for Sabotown

Sabotown is a browser 3D party shooter built with React Three Fiber (R3F) + drei.
Before using an API you are not sure of, look it up with the Context7 MCP
(three, @react-three/fiber, @react-three/drei). These libraries change often.

## World units
- 1 unit = 1 metre. Y is up. Player capsule is ~1.8 m tall.
- Angles in radians. Store constants (speeds, sizes, timers) in `shared/constants.ts`, not inline.

## Folder layout (pnpm monorepo; `server/` arrives in M2)
```
client/src/
  scene/        arena, lighting, sky
  entities/     player, traps, projectiles (one folder per entity)
  systems/      per-frame logic hooks (movement, shooting, trap ticks)
  ui/           HTML overlay: HUD, lobby, menus (not inside <Canvas>)
  stores/       Zustand stores
  debug/        dev-only test hook (window.__sabotown)
  config.ts     client-only feel settings (camera, mouse); gameplay numbers stay in shared/
  assets/       generated gltfjsx components
shared/         types, item/trap definitions, constants (client + server)
server/         Colyseus rooms
```

## The game loop
- Per-frame logic goes in `useFrame((state, delta) => {...})`. Always scale movement by `delta`.
- **Never call React `setState` or a Zustand setter every frame.** Mutate refs (`ref.current.position`) instead.
- Read Zustand inside `useFrame` with `useGameStore.getState()`, not with the hook (no re-render).
- React state is for things that change rarely: round phase, scores, inventory, menus.

## React Strict Mode
Dev runs effects twice (mount, unmount, mount). Anything with a cleanup, such as a listener
or a registry entry, must be created in the same `useEffect` that frees it, never in `useMemo`.
One-time async loads started from an effect must share one promise (see `initSim` in
`client/src/net/connection.ts`: a second `RAPIER.init()` corrupts the WASM).

## No allocations in hot paths
- Do not write `new Vector3()`, `new Quaternion()`, `new Color()` or new materials/geometries inside `useFrame` or event handlers that fire often.
- Hoist scratch objects to module scope: `const _v = new THREE.Vector3()` and reuse them.

## Many copies of one thing
- Repeated traps, bullets, decals, debris: use `<instancedMesh>` or drei `<Instances>`/`<Merged>`.
- Bullets, muzzle flashes, particles: use an object pool (fixed array, recycle), never mount/unmount per shot.
- Share geometries and materials between meshes; define them once.

## Models
- Convert .glb with `npx gltfjsx model.glb --transform --types` (Draco/meshopt + resized textures).
- Load with `useGLTF`; call `useGLTF.preload(url)` for anything used in rounds.
- When cloning a skinned/animated model per player use `SkeletonUtils.clone` (drei `<Clone>` for static).

## Cleanup
- R3F disposes objects it created when they unmount. If you create geometries/materials/textures manually (`new ...`, in `useMemo`), dispose them in a `useEffect` cleanup.
- Traps removed between matches must free their resources.

## Canvas setup
- `<Canvas shadows="percentage" dpr={[1, 1.5]} camera={{ fov: 75 }}>`; wrap content in `<Suspense>`.
  Plain `shadows` asks for PCFSoftShadowMap, which three r187 removed (it logs a warning and falls back).
- Use drei `<PerformanceMonitor>` to lower dpr/effects on slow machines.
- Keep HUD/menus as normal HTML over the canvas, not drei `<Html>` (that's for world-space labels like name tags).

## Debug tools
- `leva` for live-tweaking values (trap damage, speeds). Only in dev builds.
- drei `<StatsGl />` in dev (leva toggle "stats") for FPS and frame time. Draw calls: `window.__sabotown.getState().drawCalls`
  (from `renderer.info`). Aim: < 200 draw calls, 60 FPS on a mid laptop.
- Don't add `r3f-perf`: it is unmaintained and pulls in a React 18 copy of drei.

## Checklist before finishing a scene change
- [ ] No setState/allocations per frame
- [ ] Repeated objects instanced or pooled
- [ ] Constants in `shared/`
- [ ] FPS checked in `<StatsGl />`, draw calls in the test hook
