# CarryQ public research project page

Published at **https://nebulis-lab.com/CarryQ/** from this repository’s `docs/` directory.
The public source and author information are maintained independently of the
anonymous submission site.

The React page combines an interactive encoding example, paper results,
real-robot photographs, eight recorded comparison videos and the insertion
workcell. The workcell opens with a responsive still. Pressing Play loads the recorded scene
and starts playback. Selecting Live physics loads MuJoCo on demand. Browsers
that report Data Saver or a 2G connection start in Video mode. Visitors can
switch modes at any time. The wordmark and favicon use the project violet
(`#8080FF`) and are stored in `public/brand/`.

The scene reuses the Franka Panda MJCF and meshes, MuJoCo React loading/rendering,
inverse-kinematics solver, and compact control-panel design of the reference
Franka application. The two insertion fixtures and task controller are new.

Requires Node.js 22.12 or later:

```sh
cd web
npm ci
npm run dev
npm run build:pages
```

For browser checks, start the development server, install Playwright Chromium
with `npx playwright install chromium`, and run `npm run test:browser` in another
terminal. The project-page interaction check is `node scripts/check-project.mjs URL`.
The scene check uses software rendering and verifies both insertions,
measured seating, reset, pause/resume and a mobile viewport. Unit tests run with
`npm test`. The production site can be checked by passing its URL after `--`.

For a portable supplementary build, set `CARRYQ_BASE=./` and
`VITE_SUPPLEMENTARY=true`; this makes resource links point to `../appendix.pdf`
and `../code/README.md`. Serve the package root over HTTP so local JavaScript
modules and MuJoCo assets can load. Remove the duplicate `appendix.pdf` from
that website build; the package uses its unchanged root copy.

The build writes the static site to `docs/` for GitHub Pages at `/CarryQ/`.
`scripts/build-scene.mjs` generates the task MJCF from `public/franka/panda.xml`.
The two arms start with their tools rigidly attached. Control writes joint actuator
targets; MuJoCo advances joint state and contacts. Success is a geometric seating
check. This is a task illustration, not a learned policy or electrical simulation.

Each task includes an offset approach, coarse registration, lateral centering,
final alignment and insertion. The curved cable meshes are presentation geometry
updated from the connector pose, not a flexible-body cable simulation.

## Recorded 3D export

Given a saved-state JSON from the capture workflow, start the site and run:

```sh
node scripts/export-workcell.mjs http://localhost:36832/CarryQ/ states.json recording.json
python3 scripts/pack-recording.py recording.json public/media/workcell.json.gz
```

The exporter preserves the rendered geometry as BufferGeometry, world poses,
materials and per-state cable geometry. The packer deduplicates geometry and
stores exact Float32 attributes as binary data. The site build derives a smaller
recording for playback by indexing repeated vertex values and losslessly compressing
their bytes. The live mode downloads a single compressed archive of the original
Franka meshes and can fall back to individual assets. Source state hashes are retained.
The recorded viewer renders and interpolates saved poses. Its loading poster is
a capture of the same initial workcell. The viewer offers task and camera selection,
phase seeking and a live MuJoCo mode. Its low-bandwidth Video option plays the
complete USB-C and charger sequence with four synchronized camera views. The
860 × 532 H.264 film follows the saved poses at 12 fps.

The plug alignment illustration is in `src/AlignmentDiagram.jsx`; the system diagram is in
`src/ResearchDiagrams.jsx`.
They compute their example values from the shared encoder and support animation
and seeking. Camera assets and mounting transforms are in `src/cameraRig.js`.
The same rig and view renderer serve live physics and recorded playback.
Publisher sources and licenses are in `public/camera-rig/`.

To regenerate the compact camera model pack, download the three upstream assets
listed in `public/camera-rig/sources.json` into a temporary
`public/camera-rig/source/` directory, start the development server, then run:

```sh
node scripts/prepare-camera-assets.mjs http://localhost:36832/CarryQ/ public/camera-rig/models.json.gz
```

Remove the temporary source directory before the production build. The runtime
uses the converted model pack.

To refresh the responsive workcell poster, real-robot photos, and gallery thumbnails
after updating the originals, run `python3 scripts/make-image-variants.py` with Pillow
installed. The gallery loads the full-size selected poster as it approaches the viewport
and keeps video playback on demand.

## Cameras and process figures

The view menu includes two fixed external cameras (one per insertion station)
and two hand-mounted wrist views, in addition to the orbitable workcell and
close-ups. Wrist extrinsics stay fixed in each hand's frame: they do not track
the target independently. The camera bodies and stands are visual instrumentation,
not added collision bodies or loads. Their nominal fields of view are not a
physical camera calibration. Camera definitions are in `src/cameraRig.js`.

To export seven synchronized external/wrist image pairs per task, start the
development server and run:

```sh
node scripts/capture-sequences.mjs http://localhost:36832/CarryQ/ /path/to/output
python3 scripts/compose-sequences.py /path/to/output
```

The compositor requires Pillow and DejaVu Sans (or pass a TrueType font path
as its second argument). The capture uses CPU software rendering,
records actual MuJoCo states during the two-task sequence, checks measured
seating, and renders both sensors from each identical saved state. It also
writes one 3200 × 2400 insertion detail image per task. The layout script
produces 4 × 1, 7 × 1, and 7 × 2 PNG sheets; dual-view rows are external then
wrist. These are task illustrations, not policy-performance evidence. Large
rendered outputs belong outside the source repository. To re-render saved states
after a camera-only change, pass the original `states.json` as a fourth argument.

The Panda assets are from MuJoCo Menagerie (Apache-2.0); their license is preserved
in `public/franka/LICENSE`. The copied model retains the reference application's
actuator tuning. USB-C and two-blade socket geometry is illustrative rather than
a certified connector CAD model. Do not use this controller on physical hardware.

## Website explanations and result panels

`useActionPlayback.js` drives the continuous, viewport-aware teaching animations.
`CodewordExplorer.jsx` shows automatic codeword routing and residual state.
`ResetResponse.jsx` renders the original aggregate reset measurements from
`reset-response.json`; the matching downloadable CSV is in `public/data/`.
`workcellAppearance.js` shares floor, mat and background colors between scene
generation and recorded playback.

Check this presentation with `node scripts/check-refinement.mjs URL`; it tests
autoplay, action horizons, measured point counts, parallel results and mobile
layout. The browser check includes the public author and affiliation block.

`workcellSurfaces.js` applies locally served CC0 scans to the workcell in both
viewers; material sources and conversion hashes are in `public/materials/`.
The wood and woven surfaces use color, normal and roughness maps. The live
floor uses the matte material instead of the original mirror render pass.
No action or collision geometry is changed.

The temporal analysis shows both bit widths and both reset plots directly.
The motivation view includes a local eight-action view using the same computed
values as its global curve.

`cableGeometry.js` generates cable buffers from the current connector pose.
Recorded playback updates them at every displayed time, including direct and
backward seeks. `cables` in the recording identifies both cable meshes and
the USB strain-relief anchor. Export preserves these roles and robot poses;
cable snapshots are unnecessary. Tests check endpoint attachment, buffer reuse,
bench clearance and separation from the insertion fixtures across saved-pose
intervals. `PlayOverlay.jsx` provides the shared initial playback control.
