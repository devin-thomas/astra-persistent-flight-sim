# Flight as an instrument

Use **Showcases** to start one piece, **Flight menu → Experiments** to layer pieces, or **Lab** to alter a running piece. **Open controls** exposes the detail panel. **Clear effects** releases their resources. All ten use the same versioned registry. A shared-flight client obeys the server instead of independently replacing its world.

| Piece | Try it | Mechanism and boundary |
| --- | --- | --- |
| Living Earth | Compare recorded and synthetic wind. Note drift and lighting. | A ground station becomes a wind vector and cloud darkness. Seeded gusts, thermal lift and rain illustrate the observation; they are not a weather model. Recorded fallback is labeled. |
| Internet Atlas | Open a location on the map, enter its beacon and inspect the source. Compose a postcard. | Tangent-plane projection and rendered article labels connect space to hypertext. A deliberate click opens a canonical page-ID link. The local composer hashes marker data into a course, briefing and camera track. |
| Dreamspace | Change the seed and play the synthesized score. Bank and climb. | Instanced structures and rings, Lorenz attractor points, bank-sensitive rotation and pitch-sensitive Web Audio. Sound requires an explicit gesture; motion reduction holds decorative movement. |
| Split Cockpit | Open local instruments. Grant trim, change it in the popup, revoke. | Checked same-origin MessagePort for local instruments. Authenticated companions use the server protocol. The horizon and numbers use the flight state. No ambient permission transfer. |
| Data Storm | Pick a quake and fly past its pillar. Change the data mode. | Longitude and latitude become a scaled field, magnitude becomes height and depth changes footprint. Kinetic labels and a nearby-event readout retain attribution. Not hazard information. |
| Flight Anatomy | Pull back, slow down and watch the vectors change. | Solver-derived forces, banked lift, gravity, drag and thrust. Fifteen moving streamlines illustrate deflection only; this is not CFD. |
| Director | Orbit, save timed keyframes, play, export JSON and record a scene. | Smoothstep time interpolation and shortest-angle orbit at fixed simulation ticks. Still PNG via canvas; video via MediaRecorder with a requested 60 fps capture stream. Actual cadence is device-dependent. No screen or microphone permissions. |
| GPU Playground | Switch fields, change grid size, then cancel with Shift + Escape. | Independent WebGL2 ping-pong RGBA textures. A reduced scalar CPU visualization is labeled if graphics support fails. Timers describe CPU submission, not GPU execution. |
| Shared Skies | Join another signed-in browser. Grant a second aircraft and bank past it. | Server flight ticks, revision-checked writes, client interpolation, single active pilot and optional delegation. Disconnect restores a private solo snapshot. |
| Agent Pilot | Run the runway hop, inspect telemetry and take over. | The local and remote command schemas share the flight controls. The clickless test leaves the runway, climbs, touches down, brakes, snapshots and replays. Remote authority needs an explicit expiring grant. |

### GPU fields

The radial distance to a rippling ring approximates a 2D signed-distance contour, not a ray-marched 3D solid. A divergence-free sinusoidal vector field provides curl motion. A two-species Gray–Scott-style stencil integrates neighbor diffusion and reaction. A moving 3×3 neighborhood measures nearest-cell distance for Voronoi. Decaying history stores the afterimage. Semi-Lagrangian backtracing advects dye through the flow, not a complete fluid solver. Chemical gradients warp a procedural interference pattern to suggest refracted light. The final field iterates a bounded trigonometric strange-attractor map. Dreamspace separately integrates a Lorenz system in 3D.

### Flight and composition

The simulation uses a local east/up/south frame, SI values and a 120 Hz point-mass solver. Positive bank turns right. Lift, bank, thrust, drag, weight, energy loss, ground forces and a soft post-stall curve feed the same state viewed by instruments, the agent and experiments. Slow flight can stall. Reduce angle of attack and add power to recover. The graphics budget changes presentation, never the fixed timestep.

Navigation measures time to the approach ring. Time trial uses six gates in order. Exploration needs three distinct sites. Landing records vertical speed at touchdown inside the runway, below 5 m/s. Free flight has no goal. Activities can be restarted without progression checks. Combine Anatomy and Director to inspect a maneuver, or use Atlas postcards for a Dreamspace and Director composition. World or aircraft changes restart a flight, so save first.

For Earth, select a known airfield or enter coordinates on the map. A virtual strip at arbitrary coordinates is not an assertion that a real runway exists. The highest available local terrain sample wins. Missing data falls back to procedural topography. Airfield surroundings are hand-composed or generated, not imagery. Never use this game as a flight-planning tool.
