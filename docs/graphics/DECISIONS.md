# The 345 decisions

[Plan and queue](README.md) · [Original vocabulary](game-dev-vocabulary.md) · [Evidence and acceptance](PROOF.md) · [Technology boundaries](TECHNOLOGY.md)

Each source bullet has exactly one row. The links in the first column point to the original line. The final column names the decision owner, **not a claim that the engine already ships the effect**. Two entries for Cloud Shadows are intentional: receiver and atmosphere. A technique used in an optional experiment never creates a mandatory dependency.

| Decision | Count | Meaning |
| --- | ---: | --- |
| Core | 130 | Proposed baseline outcome. Keep its visual purpose across profiles. |
| Test | 30 | Compare bounded alternatives within the linked ticket; choose the simplest passing path. |
| Lab | 36 | Isolated candidate, off by default. It must win a paired test. |
| Bake | 33 | Author offline or use as a comparison plate. Not a runtime requirement. |
| Idea | 37 | Borrow the principle without claiming the named implementation. |
| Later | 34 | Outside this graph until the stated need appears. |
| No | 45 | Reject for this flight brief. |

## Lighting

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [5](game-dev-vocabulary.md?plain=1#L5) | Global Illumination (GI) | Idea | Start with sky irradiance, local occlusion and bounded bounce. They approximate indirect response, not a solved transport field. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [6](game-dev-vocabulary.md?plain=1#L6) | Real-time GI | Later | Revisit only if changing local light invalidates the cheaper static cockpit or apron solution. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [7](game-dev-vocabulary.md?plain=1#L7) | Baked GI | Bake | Freeze indirect energy for a rigid interior insert, not a moving sun shadow on the runway. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [8](game-dev-vocabulary.md?plain=1#L8) | Lightmaps | Bake | Give only static structures non-overlapping light UVs with padding and a probe alternative for moving objects. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [9](game-dev-vocabulary.md?plain=1#L9) | Light Probes | Lab | Test sparse irradiance samples in the hangar transition; bound their influence to the local bay. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [10](game-dev-vocabulary.md?plain=1#L10) | Irradiance Volumes | Lab | Compare grid interpolation to one local probe; measure leakage through a roof before keeping volume storage. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [11](game-dev-vocabulary.md?plain=1#L11) | DDGI (Dynamic Diffuse Global Illumination) | Later | Probe updates and visibility rays need a proven dynamic-interior problem; the roaming open sky does not justify them. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [12](game-dev-vocabulary.md?plain=1#L12) | Radiance Cache | Idea | Cache the filtered environment by sky state rather than claiming a world-space radiance cache. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [13](game-dev-vocabulary.md?plain=1#L13) | Surfel GI | Later | No dense moving interiors justify maintaining surface samples across origin changes. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [14](game-dev-vocabulary.md?plain=1#L14) | Voxel GI (VXGI) | Later | The optional voxel add-on is not a checked flight path. Price volume updates and leak tests only after probes fail. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [15](game-dev-vocabulary.md?plain=1#L15) | Screen-Space GI (SSGI) | Lab | Restrict to a visible, short-range color bounce and fade to sky lighting where screen data ends. | [FLT-066](../tickets/FLT-066-screen-bounce-test.md) |
| [16](game-dev-vocabulary.md?plain=1#L16) | Lumen-style Hybrid GI | Idea | Combine baked near occlusion and a distant sky; never describe that approximation as Lumen. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [17](game-dev-vocabulary.md?plain=1#L17) | Multi-Bounce Indirect Light | Bake | Produce an offline multi-bounce comparison of the wing underside to judge a cheap runtime approximation. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [18](game-dev-vocabulary.md?plain=1#L18) | Color Bleeding | Test | Compare faint reflected pavement color on shaded paint; reject saturated tint leaking through panels. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [19](game-dev-vocabulary.md?plain=1#L19) | Sky Light | Core | Use the same sky for shaded faces, glossy reflection and the horizon. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [20](game-dev-vocabulary.md?plain=1#L20) | Skylight Occlusion | Core | Reduce indirect light in wheel wells and under roofs without dimming the sun twice. | [FLT-039](../tickets/FLT-039-grounded-shadow.md) |
| [21](game-dev-vocabulary.md?plain=1#L21) | Bent Normals | Bake | Bake the visible sky direction in tight cavities only if it improves directional fill. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [22](game-dev-vocabulary.md?plain=1#L22) | Spherical Harmonics (SH) Lighting | Lab | Evaluate low-frequency diffuse sky or probe response; do not smear the direct sun into that basis. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [23](game-dev-vocabulary.md?plain=1#L23) | Image-Based Lighting (IBL) | Core | Filter an original environment by roughness so canopy and matte paint see the same surroundings differently. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [24](game-dev-vocabulary.md?plain=1#L24) | HDRI Environment Lighting | Bake | Generate local high-range sky states; exclude the direct disc from diffuse duplication. No remote environment fetch. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [25](game-dev-vocabulary.md?plain=1#L25) | Physical Sun & Sky | Core | Couple the visible disc to one key direction, radiance and atmospheric parameters. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [26](game-dev-vocabulary.md?plain=1#L26) | Directional Light | Core | Use one distant source and a defined target; verify by a chrome-sphere and ground-shadow pair. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [27](game-dev-vocabulary.md?plain=1#L27) | Point / Spot / Rect / Area Lights | Test | Compare one nearby physical fixture with a cheap emissive lens before adding local lights across an apron. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [28](game-dev-vocabulary.md?plain=1#L28) | LTC Area Lights | Later | Only a broad rectangular interior emitter that visibly fails as a baked patch justifies area integration. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [29](game-dev-vocabulary.md?plain=1#L29) | IES Light Profiles | Later | Require an authentic fixture profile and a dusk use case before authoring beam photometry. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [30](game-dev-vocabulary.md?plain=1#L30) | Light Functions / Gobos / Cookies | Idea | Project the wind-driven coverage mask along the sun direction, not a drifting screen texture. | [FLT-050](../tickets/FLT-050-sky-weather.md) |
| [31](game-dev-vocabulary.md?plain=1#L31) | Emissive Lighting | Core | Let recessed ring strips appear bright. Motivate nearby response separately; emissive color alone does not illuminate a wall. | [FLT-056](../tickets/FLT-056-lucid-reach.md) |
| [32](game-dev-vocabulary.md?plain=1#L32) | Practical Lights | Core | Build fixtures around visible lenses, with stable size and controlled brightness against the sky. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [33](game-dev-vocabulary.md?plain=1#L33) | Motivated Lighting | Core | Every bright edge needs a source the camera could turn toward. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [34](game-dev-vocabulary.md?plain=1#L34) | Three-Point Lighting | Bake | Use a controlled studio rig to inspect curvature, never sticky key and rim lights during flight. | [FLT-034](../tickets/FLT-034-scale-and-reference.md) |
| [35](game-dev-vocabulary.md?plain=1#L35) | Rim Light | Core | Obtain the outline from grazing sky and sun response, not a camera-aligned white border. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [36](game-dev-vocabulary.md?plain=1#L36) | Bounce Card / Fill Light | Bake | Use a movable neutral card in a material test to reveal dents and unwanted normal breaks. | [FLT-034](../tickets/FLT-034-scale-and-reference.md) |
| [37](game-dev-vocabulary.md?plain=1#L37) | Light Portals | No | An open apron has no enclosed opening problem to solve with a transport portal. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [38](game-dev-vocabulary.md?plain=1#L38) | Clustered Forward / Deferred Lighting | Later | Revisit only if many measured overlapping apron lights dominate a real frame. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [39](game-dev-vocabulary.md?plain=1#L39) | Tiled Lighting | Later | Count lights per tile before paying for light lists. Daylight mainly needs one key. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [40](game-dev-vocabulary.md?plain=1#L40) | Many-Light Sampling | No | Sparse local fixtures give no reason to sample hundreds of sources. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [41](game-dev-vocabulary.md?plain=1#L41) | ReSTIR | No | Reservoir reuse adds substantial history and visibility work for a sun-dominated scene. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [42](game-dev-vocabulary.md?plain=1#L42) | MegaLights-style Stochastic Lighting | Idea | Use the priority principle: only nearby motivated fixtures need dynamic shading. No proprietary renderer integration. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [43](game-dev-vocabulary.md?plain=1#L43) | Light Leaking Prevention | Core | Check roof edges, narrow struts, undercarriage and wet shoulders against false bright gaps. | [FLT-039](../tickets/FLT-039-grounded-shadow.md) |
| [44](game-dev-vocabulary.md?plain=1#L44) | Physically Based Light Units (Lux, Lumens, Candela) | Core | State units per source and any normalization. Do not equate an arbitrary sky intensity scalar with measured lux. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [45](game-dev-vocabulary.md?plain=1#L45) | Kelvin Color Temperature | Core | Set a shared white point for direct daylight and fill; retain a neutral paint reference in twilight. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [46](game-dev-vocabulary.md?plain=1#L46) | Time-of-Day Lighting | Test | Compare two explicitly seeded lighting states, not a wall-clock cycle or a claim about local astronomical time. | [FLT-036](../tickets/FLT-036-one-sun.md) |

## Shadows & Occlusion

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [50](game-dev-vocabulary.md?plain=1#L50) | Shadow Maps | Core | Fit one near map to the useful pilot area before extending its range. | [FLT-039](../tickets/FLT-039-grounded-shadow.md) |
| [51](game-dev-vocabulary.md?plain=1#L51) | Cascaded Shadow Maps (CSM) | Lab | Test split frusta only where a tower shadow disappears too soon. | [FLT-065](../tickets/FLT-065-cascade-test.md) |
| [52](game-dev-vocabulary.md?plain=1#L52) | Cascade Blending | Lab | Overlap split bands and test a fast reverse crossing under a low sun. | [FLT-065](../tickets/FLT-065-cascade-test.md) |
| [53](game-dev-vocabulary.md?plain=1#L53) | Virtual Shadow Maps | Idea | Allocate ordinary map resolution to nearby receivers first. Do not claim virtual paged shadows. | [FLT-065](../tickets/FLT-065-cascade-test.md) |
| [54](game-dev-vocabulary.md?plain=1#L54) | PCF Soft Shadows | Core | Use supported filtered PCF and tune the footprint. The pinned common renderer replaces the old PCFSoftShadowMap setting. | [FLT-039](../tickets/FLT-039-grounded-shadow.md) |
| [55](game-dev-vocabulary.md?plain=1#L55) | PCSS (Percentage-Closer Soft Shadows) | Lab | Try separation-dependent penumbra only after stable bias and ordinary filtering pass. | [FLT-065](../tickets/FLT-065-cascade-test.md) |
| [56](game-dev-vocabulary.md?plain=1#L56) | Contact Shadows | Core | Anchor each tyre and strut to the loaded surface without a hovering dark oval. | [FLT-039](../tickets/FLT-039-grounded-shadow.md) |
| [57](game-dev-vocabulary.md?plain=1#L57) | Screen-Space Shadows | Later | Missing offscreen casters make this unsuitable as the primary wheel or wing shadow. | [FLT-066](../tickets/FLT-066-screen-bounce-test.md) |
| [58](game-dev-vocabulary.md?plain=1#L58) | Distance Field Shadows | Later | A second distance volume per moving terrain cell needs evidence of unresolved distant occlusion. | [FLT-065](../tickets/FLT-065-cascade-test.md) |
| [59](game-dev-vocabulary.md?plain=1#L59) | Capsule Shadows | Idea | A projected simplified airframe hull can provide a cheap footprint; capsules alone miss the wings. | [FLT-039](../tickets/FLT-039-grounded-shadow.md) |
| [60](game-dev-vocabulary.md?plain=1#L60) | Ray-Traced Shadows | Bake | Compare a reference penumbra offline. No hardware ray requirement for a pilot. | [FLT-065](../tickets/FLT-065-cascade-test.md) |
| [61](game-dev-vocabulary.md?plain=1#L61) | Cloud Shadows | Core | Project cloud coverage onto ground and aircraft with the common light vector. Check moving shadow alignment. | [FLT-050](../tickets/FLT-050-sky-weather.md) |
| [62](game-dev-vocabulary.md?plain=1#L62) | Shadow Bias / Slope Bias | Core | Calibrate bias in world and texel terms on slopes; test both detachments and self-shadow acne. | [FLT-039](../tickets/FLT-039-grounded-shadow.md) |
| [63](game-dev-vocabulary.md?plain=1#L63) | Ambient Occlusion (AO) | Core | Put restrained occlusion into recessed seams and gear wells, not every silhouette. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [64](game-dev-vocabulary.md?plain=1#L64) | SSAO | Test | Use a simple screen-space estimate only as a cost and halo control for the GTAO trial. | [FLT-066](../tickets/FLT-066-screen-bounce-test.md) |
| [65](game-dev-vocabulary.md?plain=1#L65) | HBAO+ | No | Vendor package is not a portable baseline. Test an available horizon-based alternative instead. | [FLT-066](../tickets/FLT-066-screen-bounce-test.md) |
| [66](game-dev-vocabulary.md?plain=1#L66) | GTAO | Lab | Compare a half-size local pass to authored contact at the same exposure. | [FLT-066](../tickets/FLT-066-screen-bounce-test.md) |
| [67](game-dev-vocabulary.md?plain=1#L67) | Ray-Traced AO (RTAO) | Bake | Render reference cavity accessibility offline instead of relying on accelerated rays. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [68](game-dev-vocabulary.md?plain=1#L68) | Distance Field AO | Later | Only consider a local field if authored masks and probes fail on a large static interior. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [69](game-dev-vocabulary.md?plain=1#L69) | Baked AO | Bake | Bake seams and undercuts without sun direction in the base color. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [70](game-dev-vocabulary.md?plain=1#L70) | Specular Occlusion | Core | Suppress implausible sky glints inside enclosed recesses while keeping exposed metal responsive. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [71](game-dev-vocabulary.md?plain=1#L71) | Micro-Shadowing | Test | Compare rough micro-relief shading at a grazing angle; remove if the terrain looks peppered. | [FLT-045](../tickets/FLT-045-strata.md) |
| [72](game-dev-vocabulary.md?plain=1#L72) | Horizon-Based Occlusion | Idea | Check whether a visible local horizon explains the cavity; never darken a wing against distant sky. | [FLT-066](../tickets/FLT-066-screen-bounce-test.md) |

## Reflections

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [76](game-dev-vocabulary.md?plain=1#L76) | Screen-Space Reflections (SSR) | Lab | Trace visible shoreline only and blend invalid hits back to the environment. | [FLT-067](../tickets/FLT-067-reflection-test.md) |
| [77](game-dev-vocabulary.md?plain=1#L77) | Hi-Z SSR | Later | Build a depth pyramid only if the plain ray-step budget is the measured bottleneck. | [FLT-067](../tickets/FLT-067-reflection-test.md) |
| [78](game-dev-vocabulary.md?plain=1#L78) | Reflection Probes | Core | Use a filtered sky reference first; bound any additional local capture to its physical region. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [79](game-dev-vocabulary.md?plain=1#L79) | Reflection Captures | Bake | Make an authored hangar reflection without aircraft, HUD or a second water reflection. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [80](game-dev-vocabulary.md?plain=1#L80) | Box-Projected / Parallax-Corrected Cubemaps | Lab | Compare the reflected bay doorway against a simple sky cube inside one bounded volume. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [81](game-dev-vocabulary.md?plain=1#L81) | Planar Reflections | Lab | Limit the second camera to close, near-flat water with correct clipping and no recursive reflectors. | [FLT-067](../tickets/FLT-067-reflection-test.md) |
| [82](game-dev-vocabulary.md?plain=1#L82) | Ray-Traced Reflections | Bake | Use an offline mirrored-water reference to catch false edge hits and masking. | [FLT-067](../tickets/FLT-067-reflection-test.md) |
| [83](game-dev-vocabulary.md?plain=1#L83) | Hybrid Reflections (SSR + RT Fallback) | Idea | Combine screen confidence with a probe fallback, explicitly not an RT fallback. | [FLT-067](../tickets/FLT-067-reflection-test.md) |
| [84](game-dev-vocabulary.md?plain=1#L84) | Stochastic SSR | Later | Rough water already admits a filtered sky solution. First justify visible improvement over ordinary screen rays. | [FLT-067](../tickets/FLT-067-reflection-test.md) |
| [85](game-dev-vocabulary.md?plain=1#L85) | Glossy Reflections | Core | Adjust lobe width by surface finish so painted skin, tyre and metal remain distinct. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [86](game-dev-vocabulary.md?plain=1#L86) | Fresnel | Core | Preserve the shift from depth color to reflected sky at grazing view. | [FLT-040](../tickets/FLT-040-channel-water.md) |
| [87](game-dev-vocabulary.md?plain=1#L87) | Specular Highlights | Core | Share the direction of direct glints across nacelle, windscreen and channel. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [88](game-dev-vocabulary.md?plain=1#L88) | Specular Anti-Aliasing | Core | Increase roughness with unresolved normal variance before a bright stripe turns into crawling pixels. | [FLT-062](../tickets/FLT-062-stable-edges.md) |

## Ray Tracing & Path Tracing

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [92](game-dev-vocabulary.md?plain=1#L92) | Hardware Ray Tracing | No | The current browser contract has no portable hardware-ray requirement. A graphics card name cannot change that. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [93](game-dev-vocabulary.md?plain=1#L93) | Ray Queries / Inline Ray Tracing | No | Do not depend on a native ray-query pipeline. Shipping evidence must include the existing WebGL2 route. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [94](game-dev-vocabulary.md?plain=1#L94) | BVH (Bounding Volume Hierarchy) | Later | Price a spatial tree against simple terrain-cell bounds only if profiling reveals a visibility bottleneck. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [95](game-dev-vocabulary.md?plain=1#L95) | TLAS / BLAS | Idea | Use separate static-cell and moving-instance bounds; these are not native acceleration structures. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [96](game-dev-vocabulary.md?plain=1#L96) | RT Global Illumination (RTGI) | Bake | Produce one reference indirect-light plate, not a real-time GI promise. | [FLT-064](../tickets/FLT-064-local-bounce-test.md) |
| [97](game-dev-vocabulary.md?plain=1#L97) | RT Reflections | Bake | Judge missed shoreline and wing reflections against an external offline control. | [FLT-067](../tickets/FLT-067-reflection-test.md) |
| [98](game-dev-vocabulary.md?plain=1#L98) | RT Shadows | Bake | Use high-sample shadow edges to judge contact and softness. | [FLT-065](../tickets/FLT-065-cascade-test.md) |
| [99](game-dev-vocabulary.md?plain=1#L99) | RT Translucency | Later | A single windscreen reads with bounded reflections and a dark interior; recursive transport is disproportionate. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [100](game-dev-vocabulary.md?plain=1#L100) | RT Caustics | No | Complex refracted light paths are largely invisible from flight altitude. | [FLT-047](../tickets/FLT-047-wet-edge.md) |
| [101](game-dev-vocabulary.md?plain=1#L101) | Path Tracing | Bake | Use an offline, original material turntable as a lighting reference, never as gameplay footage. | [FLT-034](../tickets/FLT-034-scale-and-reference.md) |
| [102](game-dev-vocabulary.md?plain=1#L102) | Denoising | Lab | Filter only a noisy volume buffer; preserve the high-contrast leading edge. | [FLT-068](../tickets/FLT-068-volume-test.md) |
| [103](game-dev-vocabulary.md?plain=1#L103) | SVGF / Temporal Denoiser | Idea | Use a variance check to reject unstable history around moving surfaces. Not an implementation claim. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [104](game-dev-vocabulary.md?plain=1#L104) | NRD-style Denoising | No | No compatible native denoiser integration or matching noisy ray buffer is required here. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [105](game-dev-vocabulary.md?plain=1#L105) | Importance Sampling | Bake | Spend more samples on high-energy sky directions when filtering a probe, not per flight frame. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [106](game-dev-vocabulary.md?plain=1#L106) | Blue Noise Sampling | Lab | Test a deterministic low-correlation sampling pattern against visible bands during a slow climb. | [FLT-068](../tickets/FLT-068-volume-test.md) |

## Materials & Surfaces

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [110](game-dev-vocabulary.md?plain=1#L110) | PBR (Physically Based Rendering) | Core | Keep energy, roughness and scale consistent across real and invented aircraft. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [111](game-dev-vocabulary.md?plain=1#L111) | Metallic / Roughness Workflow | Core | Painted aluminium is dielectric at the surface. Reserve metallic response for actually exposed conductor. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [112](game-dev-vocabulary.md?plain=1#L112) | Albedo / Base Color | Core | Use authored reflectance without baked directional shadows; verify sRGB decoding exactly once. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [113](game-dev-vocabulary.md?plain=1#L113) | Normal Maps | Core | Check tangent orientation on mirrored wings and preserve smooth leading edges. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [114](game-dev-vocabulary.md?plain=1#L114) | Detail Normal Maps | Core | Blend close stone grain in world units and attenuate when unresolved. | [FLT-045](../tickets/FLT-045-strata.md) |
| [115](game-dev-vocabulary.md?plain=1#L115) | Roughness Maps | Core | Let touchdown wear disturb the gloss before changing pavement hue. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [116](game-dev-vocabulary.md?plain=1#L116) | Height Maps | Core | Use the existing authoritative height samples. Keep micro-height in shading away from collision. | [FLT-044](../tickets/FLT-044-terrain-authority.md) |
| [117](game-dev-vocabulary.md?plain=1#L117) | Parallax Occlusion Mapping (POM) | Later | A close inspection of a recessed drain must justify steep-angle cost and UV distortion. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [118](game-dev-vocabulary.md?plain=1#L118) | Displacement | Test | Only displace non-contact details when a silhouette truly changes; protect the runway and flight envelope. | [FLT-045](../tickets/FLT-045-strata.md) |
| [119](game-dev-vocabulary.md?plain=1#L119) | Tessellation | Idea | Subdivide coarse cells explicitly by screen error rather than requiring a native tessellation stage. | [FLT-044](../tickets/FLT-044-terrain-authority.md) |
| [120](game-dev-vocabulary.md?plain=1#L120) | Micro-Displacement | Bake | Convert small chips to normals and curvature; do not stream subpixel triangles. | [FLT-045](../tickets/FLT-045-strata.md) |
| [121](game-dev-vocabulary.md?plain=1#L121) | Triplanar Mapping | Core | Use world-axis material projection on steep faces without stretching the cliff horizontally. | [FLT-045](../tickets/FLT-045-strata.md) |
| [122](game-dev-vocabulary.md?plain=1#L122) | Layered Materials | Core | Separate pavement, rubber transfer, paint and dampness so each ages differently. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [123](game-dev-vocabulary.md?plain=1#L123) | Material Blending | Core | Normalize rock, soil and ground-cover weights using plausible exposure and slope. | [FLT-045](../tickets/FLT-045-strata.md) |
| [124](game-dev-vocabulary.md?plain=1#L124) | Vertex Color Blending | Core | Retain cheap broad coverage weights, not random brightness per tessellated vertex. | [FLT-045](../tickets/FLT-045-strata.md) |
| [125](game-dev-vocabulary.md?plain=1#L125) | Height-Based Blending | Test | Let shallow soil collect between rocks; compare borders against a simple normalized blend. | [FLT-045](../tickets/FLT-045-strata.md) |
| [126](game-dev-vocabulary.md?plain=1#L126) | Clear Coat | Test | Add a second lobe only to the close painted cowling if moving reflections justify the cost. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [127](game-dev-vocabulary.md?plain=1#L127) | Anisotropy | Test | Restrict directional polish to machined parts with a checked tangent field. | [FLT-052](../tickets/FLT-052-fleet.md) |
| [128](game-dev-vocabulary.md?plain=1#L128) | Sheen | Later | Fabric sheen belongs on a visible seat or lining, not the outside of the plane. | [FLT-054](../tickets/FLT-054-cockpit.md) |
| [129](game-dev-vocabulary.md?plain=1#L129) | Thin-Film Iridescence | Lab | Test only on a designed Lucid coating, with the same material readable in white light. Avoid oil-slick paint everywhere. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [130](game-dev-vocabulary.md?plain=1#L130) | Subsurface Scattering (SSS) | Idea | Use a bounded backlight response on thin leaves, not a general scattering solver. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [131](game-dev-vocabulary.md?plain=1#L131) | Screen-Space Subsurface Scattering | No | A filtered skin-like post pass would blur canopy silhouettes without a flight-scale subject. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [132](game-dev-vocabulary.md?plain=1#L132) | Translucency | Core | Let light pass through exposed leaf edges without illuminating trunks. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [133](game-dev-vocabulary.md?plain=1#L133) | Two-Sided Foliage Shading | Core | Correct backface normals on sparse near cards and compare against opaque crown clusters. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [134](game-dev-vocabulary.md?plain=1#L134) | Transmission | Test | Compare low-cost acrylic reflection over an interior with actual transmission in close-up. Avoid double refraction. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [135](game-dev-vocabulary.md?plain=1#L135) | Multi-Scatter Energy Compensation | Test | Check rough-metal energy under a uniform environment before adding any custom compensation to Three’s BRDF. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [136](game-dev-vocabulary.md?plain=1#L136) | GGX / Microfacet BRDF | Core | Start with the pinned standard material model; verify a curved highlight rather than replacing the BRDF. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [137](game-dev-vocabulary.md?plain=1#L137) | Detail Textures | Core | Add a controlled near scale under broad land patterns; filter it at altitude. | [FLT-045](../tickets/FLT-045-strata.md) |
| [138](game-dev-vocabulary.md?plain=1#L138) | Texture Atlases | Core | Pack repeated local fixtures with gutters and valid lower mips. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [139](game-dev-vocabulary.md?plain=1#L139) | Trim Sheets | Bake | Reuse a dimensioned strip for hangar ribs, thresholds and door edges without repeating damage identically. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [140](game-dev-vocabulary.md?plain=1#L140) | Tileable Textures | Bake | Make seamless rock and soil patches at documented physical sizes. | [FLT-045](../tickets/FLT-045-strata.md) |
| [141](game-dev-vocabulary.md?plain=1#L141) | Texture Bombing / Anti-Tiling | Test | Break repetition with deterministic rotated variants. Compare the extra samples to a simple macro mask. | [FLT-045](../tickets/FLT-045-strata.md) |
| [142](game-dev-vocabulary.md?plain=1#L142) | Stochastic Texturing | Later | Only pay for random multi-tap blends when a long ridge visibly tiles at cruise. | [FLT-045](../tickets/FLT-045-strata.md) |
| [143](game-dev-vocabulary.md?plain=1#L143) | Decals | Core | Fit worn paint, rubber and service markings in runway coordinates. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [144](game-dev-vocabulary.md?plain=1#L144) | Deferred Decals | No | A unified deferred surface buffer is unnecessary for a handful of authored markings. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [145](game-dev-vocabulary.md?plain=1#L145) | Mesh Decals | Core | Fit the roundel to the curved wing without a second hovering disc. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [146](game-dev-vocabulary.md?plain=1#L146) | Wear & Tear / Edge Wear | Bake | Keep wear on access latches, tread paths and handled edges rather than outlining every seam. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [147](game-dev-vocabulary.md?plain=1#L147) | Weathering | Core | Weather a coastal roof differently from inland concrete; compare wet and sheltered sides. | [FLT-049](../tickets/FLT-049-places.md) |
| [148](game-dev-vocabulary.md?plain=1#L148) | Grime / Dirt Masks | Bake | Give service panels, drainage paths and wheel wells restrained, local dirt accumulation. | [FLT-052](../tickets/FLT-052-fleet.md) |
| [149](game-dev-vocabulary.md?plain=1#L149) | Curvature Maps | Bake | Derive masks from local form, then remove implausible uniform edge wear by hand. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [150](game-dev-vocabulary.md?plain=1#L150) | Wetness / Rain Puddles | Core | Vary roughness in low points under labeled rain. A wet strip is not one large mirror. | [FLT-051](../tickets/FLT-051-living-weather.md) |
| [151](game-dev-vocabulary.md?plain=1#L151) | Snow Accumulation | Test | Author retained snow only in justified high, sheltered patches; preserve clean warm-climate surfaces. | [FLT-045](../tickets/FLT-045-strata.md) |
| [152](game-dev-vocabulary.md?plain=1#L152) | Moss / Age Layers | Bake | Use exposure and splash height for damp masonry; keep fresh markings clear. | [FLT-049](../tickets/FLT-049-places.md) |
| [153](game-dev-vocabulary.md?plain=1#L153) | Procedural Materials | Core | Key original surface variation by absolute coordinates and seed, independent of the view origin. | [FLT-045](../tickets/FLT-045-strata.md) |

## Geometry & Detail

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [157](game-dev-vocabulary.md?plain=1#L157) | Level of Detail (LOD) | Core | Swap by projected error, preserve outlines and use overlap or hysteresis at thresholds. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [158](game-dev-vocabulary.md?plain=1#L158) | HLOD (Hierarchical LOD) | Core | Collapse distant settlement lots to coherent blocks instead of vanishing individual houses. | [FLT-049](../tickets/FLT-049-places.md) |
| [159](game-dev-vocabulary.md?plain=1#L159) | Virtual Geometry (Nanite-style) | Idea | Preserve screen-space silhouette error with bounded terrain rings, not a claim of Nanite. | [FLT-044](../tickets/FLT-044-terrain-authority.md) |
| [160](game-dev-vocabulary.md?plain=1#L160) | Meshlets / Cluster Culling | Lab | Compare practical cell-sized clusters to ordinary instancing before subdividing meshes further. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [161](game-dev-vocabulary.md?plain=1#L161) | GPU-Driven Rendering | Lab | Move one proven hot visibility or particle loop to GPU with an equivalent CPU model. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [162](game-dev-vocabulary.md?plain=1#L162) | Indirect Draw | Lab | Verify supported indirect submission and count visibility wins without same-frame readback. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [163](game-dev-vocabulary.md?plain=1#L163) | Instancing | Core | Share crown, runway light and grass geometry per material and stable cell. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [164](game-dev-vocabulary.md?plain=1#L164) | Hierarchical Instanced Meshes | Idea | Cull bounded instance groups hierarchically. No engine-specific instance-tree dependency. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [165](game-dev-vocabulary.md?plain=1#L165) | Impostors | Core | Replace distant crowns with color- and coverage-matched silhouettes. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [166](game-dev-vocabulary.md?plain=1#L166) | Octahedral Impostors | Later | Test directional sprites only if a banking camera exposes unacceptable flat distant crowns. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [167](game-dev-vocabulary.md?plain=1#L167) | Billboards | Core | Reserve cards for far cloud groups with world anchors, depth and a stable orientation. | [FLT-050](../tickets/FLT-050-sky-weather.md) |
| [168](game-dev-vocabulary.md?plain=1#L168) | Mesh Simplification | Bake | Preserve wing profile, canopy edge and fan opening before collapsing unseen faces. | [FLT-052](../tickets/FLT-052-fleet.md) |
| [169](game-dev-vocabulary.md?plain=1#L169) | Bevel / Chamfer Edges | Core | Catch a narrow highlight at panel lips and frame edges without rounding every surface. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [170](game-dev-vocabulary.md?plain=1#L170) | Weighted Normals | Bake | Smooth a broad wing panel while retaining a crisp root break. | [FLT-041](../tickets/FLT-041-kestrel-closeup.md) |
| [171](game-dev-vocabulary.md?plain=1#L171) | Smoothing Groups | Core | Share normals across curved fuselage bands; split at actual fabricated seams. | [FLT-052](../tickets/FLT-052-fleet.md) |
| [172](game-dev-vocabulary.md?plain=1#L172) | Silhouette Detail | Core | Spend triangles on the leading edge, canopy bow and ring support outline first. | [FLT-052](../tickets/FLT-052-fleet.md) |
| [173](game-dev-vocabulary.md?plain=1#L173) | Kitbashing | Bake | Assemble only original reusable hangar, pier and settlement pieces at a common scale. | [FLT-049](../tickets/FLT-049-places.md) |
| [174](game-dev-vocabulary.md?plain=1#L174) | Modular Assets | Core | Provide snapped roof, foundation, door and apron modules with varied proportions. | [FLT-049](../tickets/FLT-049-places.md) |
| [175](game-dev-vocabulary.md?plain=1#L175) | Frustum Culling | Core | Build real bounds per cell; validate against the brute-force visibility set. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [176](game-dev-vocabulary.md?plain=1#L176) | Occlusion Culling | Test | Use a ridge-hidden control as well as open sea; not every flight benefits from occlusion work. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [177](game-dev-vocabulary.md?plain=1#L177) | Hi-Z Occlusion | Lab | Test depth hierarchy only after conservative cell culling leaves significant hidden work. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [178](game-dev-vocabulary.md?plain=1#L178) | Distance Culling | Core | Cull tiny details by projected size; keep landmarks and instrument targets alive. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [179](game-dev-vocabulary.md?plain=1#L179) | Streaming | Core | Stage near-to-far terrain cells and cancel stale generations on a world change. | [FLT-044](../tickets/FLT-044-terrain-authority.md) |
| [180](game-dev-vocabulary.md?plain=1#L180) | Virtual Texturing | Later | Measure working-set pressure and repetition before considering paged textures. | [FLT-073](../tickets/FLT-073-compressed-detail-test.md) |
| [181](game-dev-vocabulary.md?plain=1#L181) | Runtime Virtual Texturing | Idea | Precompute per-cell land coverage and masks, not an Unreal runtime virtual texture system. | [FLT-045](../tickets/FLT-045-strata.md) |
| [182](game-dev-vocabulary.md?plain=1#L182) | Mipmapping | Core | Preserve alpha coverage and normal filtering down the mip chain, including angled runway paint. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [183](game-dev-vocabulary.md?plain=1#L183) | Texture Streaming | Core | Keep coarse local mips first; upload higher detail only after a visible need and available space. | [FLT-061](../tickets/FLT-061-asset-residency.md) |

## Atmosphere & Sky

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [187](game-dev-vocabulary.md?plain=1#L187) | Physical Sky Atmosphere | Core | Make direct light, zenith, horizon and environment samples part of one authored atmosphere. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [188](game-dev-vocabulary.md?plain=1#L188) | Rayleigh Scattering | Core | Give distant clear-air paths a wavelength-sensitive blue bias with an analytic or baked approximation. | [FLT-042](../tickets/FLT-042-air-between-ridges.md) |
| [189](game-dev-vocabulary.md?plain=1#L189) | Mie Scattering | Core | Add restrained forward haze around the actual sun with a bounded lobe. | [FLT-042](../tickets/FLT-042-air-between-ridges.md) |
| [190](game-dev-vocabulary.md?plain=1#L190) | Aerial Perspective | Core | Control contrast and air color by optical path, not an arbitrary setting selected by the GPU. | [FLT-042](../tickets/FLT-042-air-between-ridges.md) |
| [191](game-dev-vocabulary.md?plain=1#L191) | Height Fog | Core | Keep haze close to sea level while retaining distant high ridges. | [FLT-042](../tickets/FLT-042-air-between-ridges.md) |
| [192](game-dev-vocabulary.md?plain=1#L192) | Exponential Height Fog | Core | Use a stable level-ray limit for height falloff at long distance. | [FLT-042](../tickets/FLT-042-air-between-ridges.md) |
| [193](game-dev-vocabulary.md?plain=1#L193) | Volumetric Fog | Lab | Compare localized cloud interiors against cheaper height and coverage models. | [FLT-068](../tickets/FLT-068-volume-test.md) |
| [194](game-dev-vocabulary.md?plain=1#L194) | Froxel Fog | Later | A full view-frustum voxel grid needs a measured benefit over a bounded near bank. | [FLT-068](../tickets/FLT-068-volume-test.md) |
| [195](game-dev-vocabulary.md?plain=1#L195) | God Rays / Light Shafts | Lab | Composite shafts only where the sun is partially occluded. Reject a radial overlay attached to the screen. | [FLT-068](../tickets/FLT-068-volume-test.md) |
| [196](game-dev-vocabulary.md?plain=1#L196) | Crepuscular Rays | Idea | Darken actual cloud gaps and terrain shade in a common field; do not count the same scattering twice. | [FLT-050](../tickets/FLT-050-sky-weather.md) |
| [197](game-dev-vocabulary.md?plain=1#L197) | Volumetric Clouds | Lab | Spend integration steps near fly-throughs, not across an empty sky. | [FLT-068](../tickets/FLT-068-volume-test.md) |
| [198](game-dev-vocabulary.md?plain=1#L198) | Cloud Shadows | Core | Synchronize cloud-base wind, projected coverage and visible shadow delay. Pair with the ground receiver test on line 61. | [FLT-050](../tickets/FLT-050-sky-weather.md) |
| [199](game-dev-vocabulary.md?plain=1#L199) | Sky Dome | Core | Keep a cheap distant sky with a camera-centred directional lookup and a stable horizon. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [200](game-dev-vocabulary.md?plain=1#L200) | Star Field / Night Sky | Later | Add a night reference only when night lighting, runway readability and contrast have a separate brief. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [201](game-dev-vocabulary.md?plain=1#L201) | Moonlight | Later | A second celestial source needs a defined night state; do not add unmotivated blue fill. | [FLT-036](../tickets/FLT-036-one-sun.md) |
| [202](game-dev-vocabulary.md?plain=1#L202) | Weather System | Core | Distinguish station data from artistic weather. Keep origin, observation time and fallback visible. | [FLT-051](../tickets/FLT-051-living-weather.md) |
| [203](game-dev-vocabulary.md?plain=1#L203) | Rain / Snow Particles | Core | Use bounded synthetic rain only when selected; defer snowfall until a supported winter scene exists. | [FLT-051](../tickets/FLT-051-living-weather.md) |
| [204](game-dev-vocabulary.md?plain=1#L204) | Wind System | Core | Derive visual motion from the same wind convention without modifying the flight vector. | [FLT-050](../tickets/FLT-050-sky-weather.md) |
| [205](game-dev-vocabulary.md?plain=1#L205) | Dust / Haze | Core | Tune dry inland haze independently from saturated coastal mist; keep the threshold readable. | [FLT-042](../tickets/FLT-042-air-between-ridges.md) |
| [206](game-dev-vocabulary.md?plain=1#L206) | Heat Shimmer | Lab | Compare a restrained, local refractive cue behind an active jet only; no static luminous cylinder. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |

## Water

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [210](game-dev-vocabulary.md?plain=1#L210) | FFT Ocean | Later | A coastal channel and high camera do not require a spectral open-ocean simulation. | [FLT-040](../tickets/FLT-040-channel-water.md) |
| [211](game-dev-vocabulary.md?plain=1#L211) | Gerstner Waves | Test | Benchmark a few deterministic analytic wave slopes against a scrolling normal pair. Keep collision flat. | [FLT-040](../tickets/FLT-040-channel-water.md) |
| [212](game-dev-vocabulary.md?plain=1#L212) | Water Caustics | Bake | Try shallow mottling beneath transparent-looking shallows, never white patterns over the deep channel. | [FLT-047](../tickets/FLT-047-wet-edge.md) |
| [213](game-dev-vocabulary.md?plain=1#L213) | Underwater Fog | No | No submerged pilot view is in scope. Keep the camera and collision behavior intact. | [FLT-040](../tickets/FLT-040-channel-water.md) |
| [214](game-dev-vocabulary.md?plain=1#L214) | Refraction | Test | Test shallow distortion only where a known bottom exists and the refracted sample remains underwater. | [FLT-047](../tickets/FLT-047-wet-edge.md) |
| [215](game-dev-vocabulary.md?plain=1#L215) | Foam | Core | Break foam by depth and exposure; avoid tracing every island with a glowing outline. | [FLT-047](../tickets/FLT-047-wet-edge.md) |
| [216](game-dev-vocabulary.md?plain=1#L216) | Shoreline Waves | Core | Orient short wavelets toward the beach and filter them out before they shimmer at altitude. | [FLT-047](../tickets/FLT-047-wet-edge.md) |
| [217](game-dev-vocabulary.md?plain=1#L217) | Flow Maps | Bake | Use stable coastal masks for sheltered eddies and headland flow, not a full fluid solve. | [FLT-047](../tickets/FLT-047-wet-edge.md) |
| [218](game-dev-vocabulary.md?plain=1#L218) | Depth-Based Water Color | Core | Attenuate the bottom contribution with positive depth, then mix with reflected sky. | [FLT-040](../tickets/FLT-040-channel-water.md) |
| [219](game-dev-vocabulary.md?plain=1#L219) | Water Reflections | Core | Establish reliable sky reflection at grazing angles before any scene recapture. | [FLT-040](../tickets/FLT-040-channel-water.md) |
| [220](game-dev-vocabulary.md?plain=1#L220) | Wet Surfaces | Core | Match ramp puddle roughness to the same wetness state as the verge. | [FLT-051](../tickets/FLT-051-living-weather.md) |
| [221](game-dev-vocabulary.md?plain=1#L221) | Ripples | Core | Use directional, phase-stable fine normals, then fade high frequencies by projected size. | [FLT-040](../tickets/FLT-040-channel-water.md) |

## Foliage & Nature

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [225](game-dev-vocabulary.md?plain=1#L225) | Foliage Wind Animation | Core | Use a shared advection direction with slow crown flex and small independent gusts. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [226](game-dev-vocabulary.md?plain=1#L226) | Vertex Wind | Core | Fade sway to zero at the root. Keep simulated ground and trunks in place. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [227](game-dev-vocabulary.md?plain=1#L227) | Pivot Painter | Idea | Store pivot and stiffness weights in original mesh attributes, not a proprietary authoring dependency. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [228](game-dev-vocabulary.md?plain=1#L228) | Grass Instancing | Core | Put small tufts near the verge, not millions of distant transparent blades. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [229](game-dev-vocabulary.md?plain=1#L229) | Grass Interaction | Later | Only try downwash after a near-camera flight makes the effect clearly readable. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [230](game-dev-vocabulary.md?plain=1#L230) | Tree Impostors | Core | Match near crown value, footprint and species variation at the stand transition. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [231](game-dev-vocabulary.md?plain=1#L231) | Foliage Translucency | Core | Limit light transmission to the thin crown edge, preserving a dark interior. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [232](game-dev-vocabulary.md?plain=1#L232) | Leaf Backlighting | Core | Compare the same stand toward and away from the sun. Leaves glow more than branches. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [233](game-dev-vocabulary.md?plain=1#L233) | Alpha-to-Coverage | Test | Check actual multi-sampling and coverage support. Revert to conservative cutouts when unavailable. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [234](game-dev-vocabulary.md?plain=1#L234) | Dithered LOD Transition | Test | Test stable world-locked dithering against hysteretic switches, including temporal and spatial AA. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [235](game-dev-vocabulary.md?plain=1#L235) | Procedural Scattering | Core | Rank candidates by seed, absolute cell, category and ordinal, not buffer order. | [FLT-038](../tickets/FLT-038-stable-origin.md) |
| [236](game-dev-vocabulary.md?plain=1#L236) | Biome Rules | Core | Keep inland soil, exposed coastal rock and fictional mineral shelves distinct from one another. | [FLT-045](../tickets/FLT-045-strata.md) |
| [237](game-dev-vocabulary.md?plain=1#L237) | Ground Cover | Core | Add believable low vegetation only where visible and out of operational surfaces. | [FLT-046](../tickets/FLT-046-living-ground.md) |
| [238](game-dev-vocabulary.md?plain=1#L238) | Rocks & Debris Scattering | Core | Cluster rocks below exposed slopes, mask the strip and keep collision unchanged. | [FLT-045](../tickets/FLT-045-strata.md) |
| [239](game-dev-vocabulary.md?plain=1#L239) | Terrain Blending | Core | Blend terrain, apron shoulders and rooted plants using the same material boundaries. | [FLT-045](../tickets/FLT-045-strata.md) |
| [240](game-dev-vocabulary.md?plain=1#L240) | Landscape Layers | Core | Share broad coverage, local sediment and fine normal data across physical profile levels. | [FLT-045](../tickets/FLT-045-strata.md) |

## Post-Processing & Camera

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [244](game-dev-vocabulary.md?plain=1#L244) | HDR Rendering | Core | Preserve bright linear values before output where supported. This is not a promise of an HDR display or HDR video. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [245](game-dev-vocabulary.md?plain=1#L245) | Tone Mapping | Core | Apply one final scene transform. Test screen, still, film and instrument layers separately. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [246](game-dev-vocabulary.md?plain=1#L246) | ACES | Test | Compare the pinned ACES-filmic approximation, not a claim of an end-to-end ACES mastering pipeline. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [247](game-dev-vocabulary.md?plain=1#L247) | Filmic Tone Curve | Test | Judge the highlight roll-off on a white wing, tyre, sky and emissive strip in the same shot. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [248](game-dev-vocabulary.md?plain=1#L248) | AgX | Test | Compare AgX to a neutral transform at the same incident light; watch saturated accent shifts. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [249](game-dev-vocabulary.md?plain=1#L249) | Color Grading | Core | Apply restrained global balance after fixing materials, never as a substitute for missing relief. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [250](game-dev-vocabulary.md?plain=1#L250) | LUTs | Bake | Use a documented neutral ramp and optional scene look table; test identity and no double conversion. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [251](game-dev-vocabulary.md?plain=1#L251) | Auto-Exposure / Eye Adaptation | Lab | Allow bounded adaptation on an authored shot only if cockpit exits do not pump luminance. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [252](game-dev-vocabulary.md?plain=1#L252) | EV100 Exposure | Idea | Record exposure relative to a calibrated fixture. Do not call a raw renderer scalar an EV100 value. | [FLT-035](../tickets/FLT-035-light-output.md) |
| [253](game-dev-vocabulary.md?plain=1#L253) | Local Exposure | Later | Consider local adaptation only if a single transform cannot preserve cabin and cloud detail without halos. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [254](game-dev-vocabulary.md?plain=1#L254) | Bloom | Lab | Limit spread to bright emitter cores. Contrast, markers and the map stay unaffected. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [255](game-dev-vocabulary.md?plain=1#L255) | Lens Flare | No | A permanent screen flare obscures the approach and does not fix lighting. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [256](game-dev-vocabulary.md?plain=1#L256) | Anamorphic Flare | No | No established lens prescription justifies horizontal streaks across pilot footage. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [257](game-dev-vocabulary.md?plain=1#L257) | Depth of Field (DoF) | Lab | Use only an authored near-subject Director shot; avoid miniaturizing the whole airport. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [258](game-dev-vocabulary.md?plain=1#L258) | Bokeh | Idea | Judge natural defocused highlights in the same lens test. Do not add floating bokeh sprites. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [259](game-dev-vocabulary.md?plain=1#L259) | Motion Blur | Lab | Test a finite shutter against an unblurred reference clip; never blur pilot instruments. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [260](game-dev-vocabulary.md?plain=1#L260) | Per-Object Motion Blur | Test | Prefer speed-weighted rotor coverage over a whole-frame smear. Keep the nacelle sharp. | [FLT-053](../tickets/FLT-053-response.md) |
| [261](game-dev-vocabulary.md?plain=1#L261) | Chromatic Aberration | No | Color fringes erode instrument and wingtip clarity without adding physical depth. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [262](game-dev-vocabulary.md?plain=1#L262) | Vignette | No | Keep UI contrast scrims independent of simulated lens falloff. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [263](game-dev-vocabulary.md?plain=1#L263) | Film Grain | No | Temporal grain undermines edge stability and inflates recorded video without fixing the scene. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [264](game-dev-vocabulary.md?plain=1#L264) | Lens Distortion | Later | Require a specified lens and calibrated distortion reference before warping the horizon. | [FLT-071](../tickets/FLT-071-director-optics-test.md) |
| [265](game-dev-vocabulary.md?plain=1#L265) | Sharpening | Test | Compare restrained reconstruction to a native control. Reject double edges around decals. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [266](game-dev-vocabulary.md?plain=1#L266) | Physical Camera (Aperture, Shutter, ISO) | Idea | Bookkeep focal length, exposure and shutter intent, not fictional sensor accuracy. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [267](game-dev-vocabulary.md?plain=1#L267) | Cine Camera | Core | Preserve repeatable Director framing, smooth interpolation and explicit cuts by tick. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [268](game-dev-vocabulary.md?plain=1#L268) | Focal Length / Sensor Size | Core | Specify reference sensor height when converting to canonical vertical field of view. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [269](game-dev-vocabulary.md?plain=1#L269) | Camera Shake | No | Keep the flight deck stable. No default shake as a stand-in for engine response. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [270](game-dev-vocabulary.md?plain=1#L270) | White Balance | Core | Neutralize the reference card once; let the environment color shaded surfaces. | [FLT-035](../tickets/FLT-035-light-output.md) |

## Anti-Aliasing & Upscaling

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [274](game-dev-vocabulary.md?plain=1#L274) | TAA (Temporal Anti-Aliasing) | Lab | Accumulate only history that matches visible geometry, depth and motion; include a no-history baseline. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [275](game-dev-vocabulary.md?plain=1#L275) | TSR (Temporal Super Resolution) | Idea | Compare a browser-native temporal reconstruction strategy. Unreal TSR is not enabled. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [276](game-dev-vocabulary.md?plain=1#L276) | DLSS | No | No native DLSS integration in this stack. A WebGPU adapter name does not enable it. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [277](game-dev-vocabulary.md?plain=1#L277) | FSR | Idea | Use published reconstruction ideas as comparisons only; the pinned TAAU node is not FSR. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [278](game-dev-vocabulary.md?plain=1#L278) | XeSS | No | A native vendor SDK is outside the current portable pipeline. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [279](game-dev-vocabulary.md?plain=1#L279) | MSAA | Core | Assert actual target samples and resolves instead of assuming the constructor flag covers every pass. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [280](game-dev-vocabulary.md?plain=1#L280) | FXAA | Test | Test a single low-cost spatial edge filter with the documented input color space. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [281](game-dev-vocabulary.md?plain=1#L281) | SMAA | Test | Compare elongated runway markings to the cheaper spatial control before accepting another pass. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [282](game-dev-vocabulary.md?plain=1#L282) | Temporal Reprojection | Lab | Reuse validated history only in continuous shots. Invalidate on origin, view and time discontinuities. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [283](game-dev-vocabulary.md?plain=1#L283) | Jitter | Lab | Offset the scene sample, never the HUD or simulation, using a reproducible pattern. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [284](game-dev-vocabulary.md?plain=1#L284) | Motion Vectors | Lab | Include animated blades and peer motion, or exclude those regions from accumulation. | [FLT-069](../tickets/FLT-069-temporal-test.md) |
| [285](game-dev-vocabulary.md?plain=1#L285) | Dynamic Resolution | Core | Change pixel workload with hysteresis. Leave weather, camera FOV and authority untouched. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [286](game-dev-vocabulary.md?plain=1#L286) | Frame Generation | No | Never present invented frames as simulated input response or measured performance. | [FLT-069](../tickets/FLT-069-temporal-test.md) |

## Animation & Characters

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [290](game-dev-vocabulary.md?plain=1#L290) | Skeletal Animation | Later | Current aircraft need hinged parts, not a character skeleton. | [FLT-053](../tickets/FLT-053-response.md) |
| [291](game-dev-vocabulary.md?plain=1#L291) | Control Rig | Idea | Define a small hierarchy of named wing pivots and limits, not an engine-specific rig editor. | [FLT-053](../tickets/FLT-053-response.md) |
| [292](game-dev-vocabulary.md?plain=1#L292) | IK (Inverse Kinematics) | Idea | Use a bounded contact adjustment for struts against committed ground, without a full solver. | [FLT-037](../tickets/FLT-037-wheel-datum.md) |
| [293](game-dev-vocabulary.md?plain=1#L293) | Full-Body IK | No | There is no animated full-body pilot requirement. | [FLT-054](../tickets/FLT-054-cockpit.md) |
| [294](game-dev-vocabulary.md?plain=1#L294) | Foot IK / Foot Placement | Idea | Translate the contact problem to measured tyres and pavement. Do not add character feet. | [FLT-037](../tickets/FLT-037-wheel-datum.md) |
| [295](game-dev-vocabulary.md?plain=1#L295) | Motion Matching | No | The solver provides controls and forces directly; there is no motion-clip database. | [FLT-053](../tickets/FLT-053-response.md) |
| [296](game-dev-vocabulary.md?plain=1#L296) | Animation Blending | Core | Blend low-speed blade motion into filtered high-speed coverage continuously. | [FLT-053](../tickets/FLT-053-response.md) |
| [297](game-dev-vocabulary.md?plain=1#L297) | Blend Spaces | Idea | Map speed, load and command to small presentation envelopes, not a locomotion graph. | [FLT-053](../tickets/FLT-053-response.md) |
| [298](game-dev-vocabulary.md?plain=1#L298) | State Machines | Core | Derive stable visual states from the existing phase and tick, without extra flight authority. | [FLT-053](../tickets/FLT-053-response.md) |
| [299](game-dev-vocabulary.md?plain=1#L299) | Root Motion | No | Animation must never move the aircraft root away from its authoritative transform. | [FLT-053](../tickets/FLT-053-response.md) |
| [300](game-dev-vocabulary.md?plain=1#L300) | Motion Warping | No | Do not bend the flight path to meet an authored contact pose. | [FLT-053](../tickets/FLT-053-response.md) |
| [301](game-dev-vocabulary.md?plain=1#L301) | Procedural Animation | Core | Drive control surfaces, wheels and fans from measured state at fixed ticks. | [FLT-053](../tickets/FLT-053-response.md) |
| [302](game-dev-vocabulary.md?plain=1#L302) | Additive Animation | Test | Add bounded wing flex to the base pose and remove it if it reads as rubber. | [FLT-053](../tickets/FLT-053-response.md) |
| [303](game-dev-vocabulary.md?plain=1#L303) | Ragdoll | No | Character collapse is outside the civilian flight presentation. | [FLT-053](../tickets/FLT-053-response.md) |
| [304](game-dev-vocabulary.md?plain=1#L304) | Physical Animation | Idea | Derive a small strut response from touchdown speed without adding a physics system. | [FLT-053](../tickets/FLT-053-response.md) |
| [305](game-dev-vocabulary.md?plain=1#L305) | Cloth Simulation | Later | A wind indicator could use a simple pivot chain if needed. No general cloth solver. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [306](game-dev-vocabulary.md?plain=1#L306) | Hair / Groom | No | No visible groomed pilot in the present camera contract. | [FLT-054](../tickets/FLT-054-cockpit.md) |
| [307](game-dev-vocabulary.md?plain=1#L307) | Strand Hair | No | Allocate transparency and fill to glazing and vegetation, not hair strands. | [FLT-054](../tickets/FLT-054-cockpit.md) |
| [308](game-dev-vocabulary.md?plain=1#L308) | Facial Animation | No | The pilot view needs instruments and spatial cues, not a facial performance. | [FLT-054](../tickets/FLT-054-cockpit.md) |
| [309](game-dev-vocabulary.md?plain=1#L309) | Blend Shapes / Morph Targets | Test | Compare a small authored flex target to procedural bending for the long wing. | [FLT-053](../tickets/FLT-053-response.md) |
| [310](game-dev-vocabulary.md?plain=1#L310) | Eye Shading | No | No close-up eyes appear in these views. | [FLT-054](../tickets/FLT-054-cockpit.md) |
| [311](game-dev-vocabulary.md?plain=1#L311) | Skin Shading | No | The current visible subjects are manufactured materials, not human skin. | [FLT-054](../tickets/FLT-054-cockpit.md) |
| [312](game-dev-vocabulary.md?plain=1#L312) | Secondary Motion | Core | Let the strut settle after load changes without changing the recorded path. | [FLT-053](../tickets/FLT-053-response.md) |
| [313](game-dev-vocabulary.md?plain=1#L313) | Retargeting | Idea | Share normalized pivot roles across the fleet, not borrowed human animation clips. | [FLT-052](../tickets/FLT-052-fleet.md) |

## VFX & Physics

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [317](game-dev-vocabulary.md?plain=1#L317) | Particle Systems | Core | Give each effect bounds, an emitter, deterministic lifetime and a cleanup owner. | [FLT-060](../tickets/FLT-060-experimental-effects.md) |
| [318](game-dev-vocabulary.md?plain=1#L318) | GPU Particles | Lab | Test a single dominant particle loop and prove the same low-cost shape without WebGPU. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [319](game-dev-vocabulary.md?plain=1#L319) | Niagara-style VFX | Idea | Adopt composable emitter, update and draw stages in the existing registry, not an engine transplant. | [FLT-060](../tickets/FLT-060-experimental-effects.md) |
| [320](game-dev-vocabulary.md?plain=1#L320) | Flipbook Textures | Bake | Author tiny local splash sequences from original art only where a static mask fails. | [FLT-051](../tickets/FLT-051-living-weather.md) |
| [321](game-dev-vocabulary.md?plain=1#L321) | Soft Particles | Test | Fade intersecting particles against valid scene depth; remove the near layer when depth is absent. | [FLT-060](../tickets/FLT-060-experimental-effects.md) |
| [322](game-dev-vocabulary.md?plain=1#L322) | Fluid Simulation | Idea | Keep the independent dye advection study labeled. It is not a physical ocean solver. | [FLT-060](../tickets/FLT-060-experimental-effects.md) |
| [323](game-dev-vocabulary.md?plain=1#L323) | Smoke / Fire Simulation | No | Replace the cold jet glow with material depth, not a permanent fire emitter. | [FLT-052](../tickets/FLT-052-fleet.md) |
| [324](game-dev-vocabulary.md?plain=1#L324) | Destruction | No | A new damage model is unrelated to credible everyday flight. | [FLT-053](../tickets/FLT-053-response.md) |
| [325](game-dev-vocabulary.md?plain=1#L325) | Fracture | No | Mesh breakup does not solve surface quality or aircraft response. | [FLT-053](../tickets/FLT-053-response.md) |
| [326](game-dev-vocabulary.md?plain=1#L326) | Rigid Body Physics | No | Keep the fixed-step point-mass model; do not introduce a competing rigid-body authority. | [FLT-053](../tickets/FLT-053-response.md) |
| [327](game-dev-vocabulary.md?plain=1#L327) | Vehicle Physics | Core | Read the existing force, control and contact state. Preserve response at every profile. | [FLT-053](../tickets/FLT-053-response.md) |
| [328](game-dev-vocabulary.md?plain=1#L328) | Soft Body | Idea | Use a bounded visual bend rather than mutable soft-body simulation. | [FLT-053](../tickets/FLT-053-response.md) |
| [329](game-dev-vocabulary.md?plain=1#L329) | Debris | Later | Scatter static material only outside the strip; airborne breakup is not required. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [330](game-dev-vocabulary.md?plain=1#L330) | Impact Effects | Lab | A short, localized tyre contact cue is enough. No dramatic crash spectacle. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [331](game-dev-vocabulary.md?plain=1#L331) | Screen-Space Effects | Test | Resolve scene-depth effects before overlay text with a known unsupported path. | [FLT-060](../tickets/FLT-060-experimental-effects.md) |

## Game Feel

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [335](game-dev-vocabulary.md?plain=1#L335) | Hit Stop | No | Freezing time breaks continuous handling, multiplayer authority and replay. | [FLT-053](../tickets/FLT-053-response.md) |
| [336](game-dev-vocabulary.md?plain=1#L336) | Screen Shake | No | Do not lose the horizon or obscure a panel to suggest touchdown. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [337](game-dev-vocabulary.md?plain=1#L337) | Camera Lag / Smoothing | Test | Compare bounded chase damping to the direct view. No input-path smoothing. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [338](game-dev-vocabulary.md?plain=1#L338) | Camera Look-Ahead | Core | Look ahead along the recorded path while keeping the runway and near aircraft readable. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [339](game-dev-vocabulary.md?plain=1#L339) | Coyote Time | No | Do not delay a contact, takeoff or scored landing to create platformer leniency. | [FLT-037](../tickets/FLT-037-wheel-datum.md) |
| [340](game-dev-vocabulary.md?plain=1#L340) | Input Buffering | No | Preserve deterministic command ordering and immediate takeover. No new presentation input queue. | [FLT-053](../tickets/FLT-053-response.md) |
| [341](game-dev-vocabulary.md?plain=1#L341) | Animation Canceling | No | A decorative motion cannot own or suppress an incoming control. | [FLT-053](../tickets/FLT-053-response.md) |
| [342](game-dev-vocabulary.md?plain=1#L342) | Juice | Idea | Make response legible through coherent movement and reflected light instead of screen effects. | [FLT-053](../tickets/FLT-053-response.md) |
| [343](game-dev-vocabulary.md?plain=1#L343) | Haptics / Rumble | Later | Only consider consented, supported physical feedback on a later hardware pass. Keep it optional. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [344](game-dev-vocabulary.md?plain=1#L344) | Responsive Controls | Core | Preserve direct cockpit movement, unaltered control sampling and immediate pilot takeover. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [345](game-dev-vocabulary.md?plain=1#L345) | Easing Curves | Core | Interpolate shot timing smoothly without changing solver time or introducing frame dependence. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [346](game-dev-vocabulary.md?plain=1#L346) | Squash & Stretch | No | A rubber airframe undercuts the material and scale target. | [FLT-053](../tickets/FLT-053-response.md) |
| [347](game-dev-vocabulary.md?plain=1#L347) | Anticipation | Idea | Show the actual surface command as it occurs. Do not predict or delay the pilot input. | [FLT-053](../tickets/FLT-053-response.md) |
| [348](game-dev-vocabulary.md?plain=1#L348) | Follow-Through | Core | Let flex and gear compression settle after load, with a neutral reduced-motion option. | [FLT-053](../tickets/FLT-053-response.md) |

## Audio

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [352](game-dev-vocabulary.md?plain=1#L352) | Spatial Audio | Lab | Compare one exterior peer source in space with a simple panned cue. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [353](game-dev-vocabulary.md?plain=1#L353) | HRTF | Later | A binaural renderer needs a headphone listening test, consent and measurable directional benefit. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [354](game-dev-vocabulary.md?plain=1#L354) | Occlusion / Obstruction | Lab | Compare cabin attenuation with a canopy-open reference without adding expensive world ray tests. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [355](game-dev-vocabulary.md?plain=1#L355) | Reverb Zones | Later | Require a recognizable interior that the pilot can enter and leave before defining zones. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [356](game-dev-vocabulary.md?plain=1#L356) | Convolution Reverb | No | No impulse library, licensing burden or convolution tail is needed for the visual pass. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [357](game-dev-vocabulary.md?plain=1#L357) | Ambisonics | No | No approved surround recording or immersive playback target is required. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [358](game-dev-vocabulary.md?plain=1#L358) | Procedural Audio | Core | Preserve the existing synthesized score, explicit start gesture, mute and teardown. | [FLT-056](../tickets/FLT-056-lucid-reach.md) |
| [359](game-dev-vocabulary.md?plain=1#L359) | Adaptive Music | Core | Preserve bank, altitude and speed modulation; do not swap the music engine for a graphics option. | [FLT-056](../tickets/FLT-056-lucid-reach.md) |
| [360](game-dev-vocabulary.md?plain=1#L360) | Dynamic Mixing | Lab | Bound touchdown and wind gain against the existing score and mute transitions. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [361](game-dev-vocabulary.md?plain=1#L361) | Footstep Surface Detection | Idea | Translate the surface cue to wheel contact on pavement or ground; there is no walking mode. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [362](game-dev-vocabulary.md?plain=1#L362) | Doppler Effect | Lab | Limit relative-speed pitch changes to a moving peer with a defined listener. Never double-count own motion. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |
| [363](game-dev-vocabulary.md?plain=1#L363) | Ambient Soundscapes | Later | Add environment-specific beds only after the optional cue test benefits the experience. | [FLT-072](../tickets/FLT-072-synchronized-cues-test.md) |

## World Building

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [367](game-dev-vocabulary.md?plain=1#L367) | World Partition / Streaming | Core | Stage absolute terrain cells with clear owners and cancellation. No proprietary partition system. | [FLT-044](../tickets/FLT-044-terrain-authority.md) |
| [368](game-dev-vocabulary.md?plain=1#L368) | Open World Streaming | Core | Keep a bounded region loaded while flying through successive origins; respect recorded fallback and tile limits. | [FLT-044](../tickets/FLT-044-terrain-authority.md) |
| [369](game-dev-vocabulary.md?plain=1#L369) | Procedural Content Generation (PCG) | Core | Use stable, category-separated random streams and reproducible candidate order. | [FLT-038](../tickets/FLT-038-stable-origin.md) |
| [370](game-dev-vocabulary.md?plain=1#L370) | Data Layers | Core | Separate measured terrain facts from illustrative roads, settlement and experiment ornaments. | [FLT-049](../tickets/FLT-049-places.md) |
| [371](game-dev-vocabulary.md?plain=1#L371) | Level Instances | Idea | Assemble reusable local lots and airfield groups with stable anchors, not engine-specific sublevels. | [FLT-049](../tickets/FLT-049-places.md) |
| [372](game-dev-vocabulary.md?plain=1#L372) | Landscape Sculpting | Bake | Shape visible strata and drainage in material masks without modifying the accepted height function. | [FLT-045](../tickets/FLT-045-strata.md) |
| [373](game-dev-vocabulary.md?plain=1#L373) | Spline Tools | Bake | Fit paths and service lanes to contour-aware curves with connected endpoints. | [FLT-049](../tickets/FLT-049-places.md) |
| [374](game-dev-vocabulary.md?plain=1#L374) | Road Generation | Core | Use a small plausible service network with grade and shore checks. Do not imply surveyed roads. | [FLT-049](../tickets/FLT-049-places.md) |
| [375](game-dev-vocabulary.md?plain=1#L375) | Set Dressing | Core | Add functional apron detail where it explains distance, access and motion. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [376](game-dev-vocabulary.md?plain=1#L376) | Environmental Storytelling | Core | Give coastal buildings a connection to the harbor and weathering consistent with the sea. | [FLT-049](../tickets/FLT-049-places.md) |
| [377](game-dev-vocabulary.md?plain=1#L377) | Composition | Core | Keep aircraft, flight path and distant anchor distinct in portrait and landscape. | [FLT-058](../tickets/FLT-058-camera-continuity.md) |
| [378](game-dev-vocabulary.md?plain=1#L378) | Leading Lines | Core | Use shoulders, seams and centre markings to lead the eye toward the touchdown zone. | [FLT-048](../tickets/FLT-048-northpoint.md) |
| [379](game-dev-vocabulary.md?plain=1#L379) | Value Hierarchy | Core | Put instruments and the intended route ahead of bright background effects in visual priority. | [FLT-055](../tickets/FLT-055-guidance.md) |
| [380](game-dev-vocabulary.md?plain=1#L380) | Color Scripting | Core | Give each world an authored palette with the same neutral material calibration. | [FLT-034](../tickets/FLT-034-scale-and-reference.md) |
| [381](game-dev-vocabulary.md?plain=1#L381) | Silhouette Readability | Core | Distinguish all four aircraft at projected chase and distant sizes without relying on hue. | [FLT-052](../tickets/FLT-052-fleet.md) |
| [382](game-dev-vocabulary.md?plain=1#L382) | Scale Reference | Core | Anchor macro landscapes to measurable tyres, doors, trees and strip width. | [FLT-034](../tickets/FLT-034-scale-and-reference.md) |
| [383](game-dev-vocabulary.md?plain=1#L383) | Clutter / Props | Core | Cluster small props around functional areas instead of evenly sprinkling the map. | [FLT-049](../tickets/FLT-049-places.md) |

## Performance

| Line | Technique | Decision | How it applies | Ticket |
| ---: | --- | --- | --- | --- |
| [387](game-dev-vocabulary.md?plain=1#L387) | Frame Budget | Core | Use paired cost measurements and fixed budgets. Keep wall time, CPU and actual GPU timings separate. | [FLT-033](../tickets/FLT-033-frame-cost-ledger.md) |
| [388](game-dev-vocabulary.md?plain=1#L388) | GPU Profiling | Core | Query supported timing paths only. Missing or disjoint values stay unavailable. | [FLT-033](../tickets/FLT-033-frame-cost-ledger.md) |
| [389](game-dev-vocabulary.md?plain=1#L389) | Draw Call Batching | Core | Merge static opaque parts by cell and material; leave animated controls independent. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [390](game-dev-vocabulary.md?plain=1#L390) | Async Compute | No | No guaranteed native asynchronous queue control. Record actual overlap only if measured. | [FLT-070](../tickets/FLT-070-visibility-test.md) |
| [391](game-dev-vocabulary.md?plain=1#L391) | Shader Caching | Core | Reuse bounded material variants by semantic key rather than fabricating a persistent driver cache. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [392](game-dev-vocabulary.md?plain=1#L392) | PSO Precaching | Idea | Warm measured common pipeline combinations through supported renderer compilation after first usable flight. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [393](game-dev-vocabulary.md?plain=1#L393) | Variable Rate Shading | No | Use portable render scaling, not a presumption of variable-rate hardware access. | [FLT-062](../tickets/FLT-062-stable-edges.md) |
| [394](game-dev-vocabulary.md?plain=1#L394) | Overdraw Reduction | Core | Budget transparent clouds, foliage, rain and experimental particles by covered pixels. | [FLT-060](../tickets/FLT-060-experimental-effects.md) |
| [395](game-dev-vocabulary.md?plain=1#L395) | Memory Streaming | Core | Count in-flight uploads, old and new targets and disposal overlap, not just live geometry. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [396](game-dev-vocabulary.md?plain=1#L396) | Bindless Rendering | No | Use bounded textures, atlas regions and ordinary bindings instead of assuming arbitrary descriptor indexing. | [FLT-061](../tickets/FLT-061-asset-residency.md) |
| [397](game-dev-vocabulary.md?plain=1#L397) | Render Graph | Core | Record each pass, owner, inputs, output format, lifetime, dependency and fallback before allocating it. | [FLT-033](../tickets/FLT-033-frame-cost-ledger.md) |
