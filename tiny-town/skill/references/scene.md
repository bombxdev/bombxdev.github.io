# Scene craft

## Build a recognizable skyline

- In `assets/scene.js`, `frame(x,z,yawRadians,y)` returns a local shape builder. Supply center X/Y/Z, width/height/depth, color, optional geometry and rotation in radians. Keep +Z as the front. The shared glass material lights up at dusk. The helper batches static shapes by geometry. Pass the string `glass` only for boxes.
- To introduce a new landmark, add its kind to the checks in `scripts/layout.mjs` and register its shape function in the landmark dispatch in `scene.js`. Update the reserved radius and plaza if needed. Choose two distinct silhouette features before adding small surface details. Model shop signs, eaves and window shades where the tour slows down.
- The layout uses circular clearance tests for procedural lots. For tight terraces, use oriented footprints with a separate awning clearance. Keep one random seed across iterations. Avoid randomizing colors in the animation loop.

## Tell a street story

- Paths expose `at(distance, lateralOffset)` in board units. Connect the pieces of long routes in the plan to reduce visible jumps at endpoints. The starter loops motion independently on up to 12 roads and 4 rivers. Cars slow near the middle, people walk on the shoulders, and boats hide under road crossings. This is decorative motion. It does not resolve intersection collisions, stop for pedestrians or infer one-way rules.
- For a believable queue, choose a crosswalk away from a junction. Give each lane an ordered list of positions along a path. Advance with a fixed time step. At each tick, cap movement by the gap to the leader minus vehicle length and safety gap. During a red phase, treat the stop line as a stationary leader for approaching cars only. Let the first driver move when the crossing clears. Limit acceleration so the tail starts later. Test the wrap-around gap as well as the first stop. For deterministic seeking, replay from the initial state or cache snapshots.
- To stage a purchase, split a walk into approach, pause at the stall and return. Show a bag only on the return. Put the stall beside the sidewalk and keep walkers out of the river.

## Direct the camera

`assets/motion.js` starts wide, visits landmarks in plan order, and finishes on the first road. Each stop lasts 5.5 seconds including travel. Adjust `targets`, `flight` and `homeAngle` in your project copy. For a reel, keep the subject near the center of a 9:16 viewport and watch the route with the interface hidden. Use a quick wide reveal, let a moving subject enter the frame, then hold for the payoff.

Open the HTML with `?tour&clean` appended to the URL. Add `&dusk` for warm windows. H toggles the controls and title. The credit remains visible. In browser-based capture code call `window.tinyTown.tour(true)` once, then `window.tinyTown.seek(frame / fps)` before each capture. Seeking pauses playback and renders immediately. Use `window.tinyTown.light(true)` before seeking to switch to dusk. If reading canvas pixels, capture in the same browser evaluation as the seek. Encode the frame sequence at that same fps. Verify the first and last frame, duration, orientation and credits.
