# David Wong · Agentic Engineer

David Wong’s personal site opens on a current of woven light. Leave it alone for a moment and the ships swim past each other, bank on close approaches, and scatter nearby schools. Draw a path through the current and a few swimmers break formation to follow it. A fresh seed changes the scene on each visit.

Work, Research, and About open as dialogs over the field. Each has a shareable URL that GitHub Pages can serve directly. [Visit the site](https://dc-wong.github.io/)

## Explore the field

- Pluck the silk for a quiet pentatonic note. Moving from the upper left toward the lower right raises the pitch. Small settled worlds along its edges exchange shuttles.
- Watch the small bundles at the edges of the silk. Some peel into the distance, some join the weave, and some briefly split and come together again.
- On phones and tablets, choose **Enable tilt** in the optional motion notice. Choose **Not now** and the scout flies its own winding course. The blue scout uses readings on-device, only while the field is open. Hold the device comfortably when you start, then lean farther to accelerate. Tap again to recalibrate, or drag the ship. Fly through any edge to come around on the opposite side. The bronze hunter can follow through the same seam. The roaming scout banks away when it spots the hunter. If tagged, it holds for half a second and fires a short escape burn.
- Tap a ship to sound a chord and send a wake through its neighbors. Each tap on the silk has its own attack, so quick taps can ring together.
- Drag to draw a route. End on Work, Research, or About to open that section. On touchscreens, draw horizontally and scroll vertically.
- With the canvas focused, use the arrow keys to draw, Enter to send, and Escape to pause or resume. The site also respects the system’s reduced-motion setting.

## Run locally

The site uses React, TypeScript, Canvas 2D, and webpack. From the repository root, install the locked dependencies and start the development server.

```sh
npm ci
npm start
```

The development server runs at [localhost:3000](http://localhost:3000/).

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
| Profile, project records, and research | [site.ts](src/content/site.ts) and [dossiers.ts](src/content/dossiers.ts) |
| Ship movement, flocking, and wakes | [shoals.ts](src/components/shoals.ts) and [wake.ts](src/components/wake.ts) |
| Silk, camera, and pointer or keyboard input | [current.ts](src/components/current.ts), [reach.ts](src/components/reach.ts), and [field-atlas.tsx](src/components/field-atlas.tsx) |
| Client routes, static route metadata, and legacy redirects | [App.tsx](src/App.tsx), [static-routes.cjs](scripts/static-routes.cjs), and [redirects.ts](src/content/redirects.ts) |

When adding a public URL, include it in the static route list so direct visits, refreshes, and the generated sitemap all pick it up.
