# David Wong

David Wong’s personal site is set in a future where a trip from Chicago to Mars is an ordinary commute. Scroll to see the work and the world around it.

Work, Research, and About open in a reader with a different view of the flight for each section. Open a figure to inspect it at full size, then close it to keep reading in place. Closing the reader returns you to the point where you left the flight. Each section has a shareable URL that GitHub Pages can serve directly. [Visit the site](https://dc-wong.github.io/)

## Explore the field

- Scroll either way to fly. Move the pointer to lean into a turn or look past a ship. On a touchscreen, use one finger to scroll. The camera follows a compressed route from Chicago, around the Moon and through the gate into Martian orbit.
- Pluck the silk for a quiet pentatonic note. Moving from the upper left toward the lower right raises the pitch.
- Tap the surface of a world to send a wave through its settlements. Tap a space elevator to signal the ground station, or an orbital yard to dispatch shuttles.
- Tap the flagship to sound a chord and watch its escorts bank and regroup. At the Moon, the carrier launches tenders and the crescent port sends out tugs. Tap the rim of the gate to send a sail freighter through.
- Drag Earth or Mars along its axis. A flick carries the turn briefly as the silk changes ports. The lunar surface stays fixed while two satellites pass over its observatories and solar fields.
- The rings turn slowly even when the camera stops. Drag a ring or satellite and let go to watch it settle back into orbit. On touchscreens, swipe horizontally to interact and vertically to scroll.
- With the canvas focused, use the left and right arrows to turn Earth or Mars, Enter to send a signal, and Escape to pause or resume. The site also respects the system’s reduced-motion setting.

## Run locally

The site uses React, TypeScript, WebGL, Canvas 2D, and webpack. From the repository root, install the locked dependencies and start the development server.

```sh
npm ci
npm start
```

The development server runs at [localhost:3000](http://localhost:3000/). Run `npm test` to check camera and lane clearance, globe rotation, orbits, terrain, weather, polar ice, and the direction of the fleet across desktop and mobile layouts.

## Build for GitHub Pages

```sh
npm run build
```

The build type-checks the source, bundles the client, and writes the publishable site to `docs/`. It also renders HTML for direct links, the custom 404, and redirects from older journal URLs. To check the same files Pages will serve, run the following command from the repository root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Open the [local homepage](http://127.0.0.1:8000/), then try refreshing a [project deep link](http://127.0.0.1:8000/work/milo/). For a release, commit the rebuilt `docs/` alongside the source and publish from the `/docs` folder of the repository’s Pages publishing branch. Asset URLs assume the site is served at the domain root.

## Where to make changes

| Change | Files |
| --- | --- |
| Homepage copy and navigation | [portfolio.tsx](src/components/portfolio.tsx) |
| Reader layout, figures, and camera positions | [detail-modal.tsx](src/components/detail-modal.tsx), [record.tsx](src/components/record.tsx), [modal.css](src/modal.css), and [record-vista.ts](src/components/record-vista.ts) |
| Profile, project records, and research | [site.ts](src/content/site.ts) and [dossiers.ts](src/content/dossiers.ts) |
| Ships, formations, and surface signals | [orbital-fleet.ts](src/components/orbital-fleet.ts) and [orbital-signal.ts](src/components/orbital-signal.ts) |
| Ports, elevators, and the fold | [orbital-habitat.ts](src/components/orbital-habitat.ts), [lunar-port.ts](src/components/lunar-port.ts), [lunar-relays.ts](src/components/lunar-relays.ts), and [orbital-arch.ts](src/components/orbital-arch.ts) |
| Globe projection and lighting | [spin.ts](src/components/spin.ts), [globes.ts](src/components/globes.ts), [elevation.ts](src/components/elevation.ts), and [itinerary.ts](src/components/itinerary.ts) |
| Planetary surfaces and settlements | [terrain.ts](src/components/terrain.ts), [relief.ts](src/components/relief.ts), [cities.ts](src/components/cities.ts), [lunar-relief.ts](src/components/lunar-relief.ts), and [lunar-cities.ts](src/components/lunar-cities.ts) |
| Flight choreography and sky | [itinerary.ts](src/components/itinerary.ts), [transfer.ts](src/components/transfer.ts), [galaxy.ts](src/components/galaxy.ts), and [starfield.ts](src/components/starfield.ts) |
| Silk, camera, and pointer or keyboard input | [current.ts](src/components/current.ts), [reach.ts](src/components/reach.ts), and [field-atlas.tsx](src/components/field-atlas.tsx) |
| Client routes, static route metadata, and legacy redirects | [App.tsx](src/App.tsx), [static-routes.cjs](scripts/static-routes.cjs), and [redirects.ts](src/content/redirects.ts) |

When adding a public URL, include it in the static route list so direct visits, refreshes, and the generated sitemap all pick it up.

## How the flight is drawn

The sky, terrain, ships, stations, and transfer lanes share one camera. The renderer projects stars at a distance, paints the visible faces of the globes with WebGL, and draws the moving traffic and signals on a transparent canvas above them. Each world has two overlapping terrain maps. Six transfer ports serve Earth and five serve Mars. Each world has five independently operated elevators. During a turn, the silk branches to the next city while the terrain, elevators, and surface signals rotate together. Canvas 2D uses a smaller cached projection when WebGL is unavailable. Reduced motion selects a still view for each chapter.

The browser decodes a small Earth preview, then requests one level of detail for each world as the flight approaches it. Each planet has a separate weather map. Earth’s cloud bands move over the continents and curl around two storm eyes. On Mars, thin ice clouds outrun the dust fronts while the polar ice stays fixed to the terrain. The renderer samples the maps using the same clock as the fleet, so pausing the flight also stops the wind.

[RenderBudget](src/components/render-budget.ts) limits the pixel count of each drawing layer independently. On a slower device, repeated late frames during a scroll or drag reduce the resolution for the rest of the visit. Text and pointer coordinates stay at the original scale. A slow network can select smaller maps independently of the animation speed.

When the camera stops, the sky and planets redraw less often than passing ships. The reader borrows the flight’s graphics context and stops drawing when its cover leaves the viewport or a figure opens. Lower-powered devices get a still cover.

Earth uses public-domain [Natural Earth land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) and [lake outlines](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-lakes/) at 1:110 million scale. The two compressed height grids come from [NASA’s Lunar Reconnaissance Orbiter laser altimeter](https://svs.gsfc.nasa.gov/4720/) and the [Mars Global Surveyor MOLA elevation model](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html). The weather, settlements, and Martian waterways are imagined.

### Rebuilding the planet maps

The geographic source files stay in [src/content](src/content). For planetary terrain and weather, GitHub Pages ships only the precomputed [WebP maps](public/assets/flight). Regular builds copy those maps as-is. After editing the terrain, cities, or weather, run [the map generator](scripts/bake-atlases.cjs) from the repository root. It uses an offline Chromium canvas and the same projection as the flight renderer. Set `CHROMIUM_PATH` to your local Chromium executable.

```sh
npm install --no-save --package-lock=false playwright-core@1.62.1
CHROMIUM_PATH=/path/to/chromium node scripts/bake-atlases.cjs
npm run build
```

Include the regenerated maps with the source and the rebuilt site.
