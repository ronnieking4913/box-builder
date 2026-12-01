# Box Builder

Parametric generator for the IKEA Kallax drawer organizer system. Build containers of any size (for example a 3x5 when the pack only has a 5x3) and matching base grids, preview them in 3D, and export printable STL files.

## Project requirements

What this project needs to do, based on the original IKEA Kallax drawer organizer STL pack:

1. **Fit the existing grid.** Every container must have the part on the bottom that drops into the base grid: one foot per grid cell, sized to fit a grid opening.
2. **Keep the cell shape.** The grid cells are rectangles (34.55 × 38.5875 mm), not squares. Feet must always keep that exact shape and the same orientation, whatever the container size.
3. **Customizable size.** The user can choose any number of cells along X and along Y, including sizes the original pack doesn't have. Example: the pack has a 5x3 but no 3x5. A 3x5 must be 3 cells along X and 5 along Y, not a rotated 5x3, so its rectangles still line up with the grid.
4. **Match the original design.** Generated containers should match the originals' walls, floor, top ledge and label slot, so they look and stack like the rest of the set.
5. **Label slot.** Support the slot the printed labels slide into, on the back edge or the left edge, or no slot.
6. **Export printable STLs.** Download a watertight STL ready for a slicer, named like the originals with "Custom" in front (e.g. `Custom Drawer organizer - Container 3x5.stl`).
7. **Preview before printing.** Show the model in 3D, with the option to overlay an original STL to compare.

Nice to have:

- Generate base grids of any size.
- Optional dividers between cells.
- Adjustable fit (foot inset and height, cell pitch) in case prints come out too tight or too loose.
- Generate matching labels for sizes the pack doesn't include (e.g. a 3-wide label). Not built yet.

## Technical requirements

- **Node.js** 20.19+ or 22.12+ (required by Vite 8; tested on Node 26)
- **npm** 10 or newer (comes with Node)
- A modern browser with WebGL (Chrome, Edge, Firefox, Safari)

The project's own dependencies are installed by `npm install` (see `package.json`):

| Package | Purpose |
|---|---|
| `react`, `react-dom` | UI |
| `three`, `@react-three/fiber`, `@react-three/drei` | 3D preview and STL export |
| `vite`, `@vitejs/plugin-react`, `typescript` | Dev server and build |
| `oxlint` | Linting |

## Getting started

```bash
npm install
npm run dev      # start the dev server, then open the URL it prints
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
npm run lint     # run oxlint
```

## Using the app

- **Container tab:** set the number of cells along X and along Y, the height, the label slot (back edge, left edge or none) and optional dividers between cells. A top-down footprint diagram shows which way the cells run.
- **Grid tab:** generate a base grid of any size.
- **Export STL:** downloads the model, named like the originals with "Custom" in front (e.g. `Custom Drawer organizer - Container 3x5.stl`).
- **Reference STL overlay:** load an original STL to compare against the generated model.

## How sizes work

Names follow the original files: **"5x3" means 5 cells along X and 3 along Y**. The grid cells are rectangles, not squares, and they always keep the same orientation:

| Dimension | Value |
|---|---|
| Cell pitch X | 34.55 mm |
| Cell pitch Y | 38.5875 mm |
| Grid bar width / height | 2.4 mm / 2.4 mm |
| Container foot | one per cell, inset 1.4 mm, 2.6 mm tall |
| Container height | 32.5 mm (default) |
| Label slot | 1.5 mm deep; 10 mm strip on the back edge or 15 mm strip on the left edge |

So a 3x5 container is 103.65 × 192.94 mm, and its feet fit the grid the same way as every other container. The grid-fit values can be adjusted under **Advanced** if prints come out too tight or too loose.

The geometry code is in `src/geometry/boxGenerator.ts`.
