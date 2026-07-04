# ⚡ VOLT — 3D Energy Drink Scroll Experience

A fully 3D, scroll-driven landing page for a fictional energy drink, built with
[Three.js](https://threejs.org). No build step, no framework — just open it with
any static file server.

## The ride

1. **Orbit** — a procedurally textured 3D aluminum can floats in space with Earth
   glowing behind it, surrounded by orbiting energy sparks and a 2,600-star field.
2. **Scroll** — the camera orbits the spinning can; text panels reveal as you go.
3. **Re-entry** — the camera dives toward Earth with an FOV punch and an
   atmospheric white-out flash.
4. **Touchdown** — you're skimming through 42,000 wind-swaying grass blades under
   a shader sky with a sun disc, flying through the field as you scroll.
5. **Landing** — the can settles into the grass for the final call to action.

## Tech

- Three.js (vendored in `vendor/`, works fully offline)
- `InstancedMesh` grass with a custom GLSL wind/fog shader
- Canvas-painted can label and Earth texture (zero image assets)
- UnrealBloom post-processing, ACES tone mapping, film grain + vignette overlays
- Smoothed scroll timeline driving camera, can, lights, and world transitions

## Run it

```bash
cd energy-drink-3d
npx serve .        # or: python3 -m http.server 8080
```

Then open the printed URL. (A server is required because the site uses ES modules —
opening `index.html` directly from disk won't work.)
