# Atelier Hoodie Studio

A browser-based hoodie configurator built with Next.js, React Three Fiber, Drei, and Zustand. It loads the optimized GLB, lets visitors customize garment color and fabric, upload a front-chest print, and save/share looks through the gallery.

## Run locally

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

## Features

- Interactive, centered 3D zip-hoodie preview with orbit and zoom controls.
- Garment color and fabric presets.
- PNG, JPG, and WebP artwork upload (8 MB maximum); uploaded artwork is resized in the browser.
- Bounded front-chest decal position and size, with undo/redo support.
- Save a look, reopen it from a share link, and browse saved looks at `/gallery`.
- Download the current 3D preview as a PNG.

## API

The API contract is documented in [`openapi.yaml`](./openapi.yaml).

- `GET /api/designs?limit=50` — recent public gallery summaries.
- `POST /api/designs` — save a public look and receive its share ID.
- `GET /api/designs/{id}` — retrieve a saved look.

Saved designs are public and appear in the gallery. The default development store is the JSON file `.data/designs.json` (ignored by Git). Set `ATELIER_DATA_DIR` to change its location. This single-process file store is intended for local demos; deploy with a managed database and appropriate access controls for multi-instance or private production use.

## Checks

```bash
pnpm lint
pnpm typecheck
pnpm build
pnpm test
```

The smoke test starts the production build on a temporary local port and uses a temporary data directory.

## Model assets

`public/models/hoodie.glb` is the preserved original. The viewer loads `public/models/hoodie-opt.glb`. In development, add `?model=original` to compare the source model in the same viewer.
