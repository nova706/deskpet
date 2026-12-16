Architectural Refactoring Plan: Pure 3D Simulation, Camera-Aware Input Mapping, & Clean Layers


1. Target Layer Architecture & Strict Dependency Rules

Enforce a one-way dependency graph (Platform → Content → Scene → Engine → Contracts). Lower layers never import from higher layers.

Layer 1: src/contracts/ (Pure DTOs & Interfaces — Zero Logic)

• Purpose: Single source of truth for data structures crossing layer boundaries.
• Contents:
	• HardwareHAL.ts (DISPLAY_WIDTH, DISPLAY_HEIGHT, TouchState, ImuState, HardwareHAL)
	• SimulationTypes.ts (Emotion, ActivityId, CoreActivity, StatKey, Trigger, TriggerPayload, EngineSnapshot)
	• WorldTypes.ts (Perspective-independent 3D coordinates & forces: Vec3 { x, y, z }, AABB3D, PropCollider, PropStance { position: Vec3, facingYaw, facingPitch, backIn })
	• SceneTypes.ts (ScreenPoint, AtmosphereLightSource, FloorLightShaft, PropRenderContext)
	• Cartridge.ts (PetCartridge, PetRenderer, HabitatDefinition, HabitatProp, MiniGame)
• Rule: Pure TypeScript types/interfaces/constants only. Zero CanvasRenderingContext2D, zero DOM, zero concrete class imports.

Layer 2: src/engine/ (Pure 3D Simulation — WASM3 / ESP32 Target)

• Purpose: Simulates the pet's brain, stats, needs, activity state machine, gesture recognition, and perspective-independent 3D room physics in 3D space (x, y, z).
• Contents:
	• PetEngine.ts (orchestrates stats, emotion resolver, activity scheduler, mini-game lifecycle, and outputs immutable EngineSnapshot)
	• WorldPhysics3D.ts (3D spring-damper movement in [0..roomW] × [0..roomD] × [0..roomH], accepts 3D world forces/impulses (fx, fy, fz), resolves 3D AABB prop colliders, smooth dock enter/exit exemption, and room wall/front-plane bounds)
	• WorldSpatialIndex.ts (perspective-independent spatial queries: prop colliders, open waypoints, inspect vs. use stances)
	• StatModel.ts & EmotionResolver.ts (stat drift, decay, and emotion transitions)
	• GestureRecognizer.ts (pure math touch/tap/swipe/pinch/knock state machine)
• Rule: 100% platform- and perspective-agnostic. Contains zero isometric constants (TILE_HALF_W) and zero camera math. Compiles standalone to WASM3 / C++ on ESP32.

Layer 3: src/scene/ (Reusable 2.5D Isometric Camera, Input Projection, & Canvas Toolkit)

• Purpose: Bridges 2D screen/device space and 3D world space, manages camera pan/follow, and runs the multi-pass 2D Canvas renderer.
• Contents:
	• IsoProjection.ts (Single source of truth for 2.5D projection: worldToScreen, screenToWorld, screenTapToFloor, computeDepth, withWallShear(ctx, "LEFT" | "RIGHT"))
	• CameraInputMapper.ts (Bridges 2D/device space → 3D world forces: transforms raw device accelerometer (ax, ay, az), screen swipe impulses (dirX, dirY), and screen taps (x, y) into 3D world vectors (fx, fy, fz) aligned to the current camera angle)
	• IsoPrimitives.ts (Single source of truth for 2.5D shapes: drawIsoBox, drawIsoDiamond, drawIsoCylinder, drawIsoFaceInset)
	• HabitatCamera.ts (smooth follow + touch pan clamping)
	• HabitatStage.ts (orchestrates the 5-pass render pipeline: Shell → FloorLights & Shafts → BehindPetProps & Shadow → [Pet Render Callback] → InFrontProps & Overlays & Ripples & HUD)
	• AtmosphereRenderer.ts (floor bounce pools, volumetric window light shafts, ambient dust motes, glass tap ripples)
• Rule: Pure Canvas 2D (no SVG Path2D parser needed). Knows nothing about concrete pets or props—uses declarative flags on HabitatProp (overlayVisibility, depthBias).

Layer 4: src/content/ (Pet-Specific & Habitat-Specific Implementations)

• Purpose: All concrete pet locomotion, visuals, routines, mini-games, props, and room themes live here.
• Contents:
	• src/content/props/ (ArcadeProp, BedProp, ChargerProp, HoloTerminalProp, SpeakersProp, WindowProp, CyberDecorProps, CyberCityExteriorPainter)
	• src/content/habitats/cyber-loft/ (CyberLoftHabitat.ts, CyberLoftShell.ts, CyberLoftTheme.ts)
	• src/content/pets/orb-bot/
		• OrbBotCartridge.ts & OrbBotRenderer.ts
		• OrbLocomotion.ts (Pet-specific: emotion-driven hop/bounce/float gait, banking roll, velocity-vs-target heading, 3D ball rolling matrix for mini-games, and reusable PropDockingSequencer for APPROACH → TURN_OUT → DOCK)
		• OrbSphereProjector.ts (Single shared 3D sphere projection for visor, chassis seam, and eyes)
		• OrbBodyPainter.ts, OrbEyePainter.ts, OrbPoseCatalog.ts, OrbEmoteDirector.ts
		• activities/ & games/

Layer 5: src/platform/ (Browser, iOS PWA, DevPanel, & ESP32 Adapters)

• Purpose: Thin I/O wrappers around the canvas, sensors, and debug UI.
• Contents: main.ts, BrowserHal.ts, MobileDeviceHal.ts, DevLabPanel.ts, WakeLockManager.ts, device.css.

2. Key Duplications & Bandaids This Refactor Eliminates


Current Pain Point / Duplication	Unified Clean Solution
Isometric accelerometer & swipe projection hardcoded inside HabitatPhysics.ts	Extract CameraInputMapper.ts in src/scene/ to convert device IMU/touch vectors into 3D world forces (fx, fy, fz), keeping WorldPhysics3D pure 3D.
TILE_HALF_W * zoom, (gx - gy) * hw, and ctx.transform(1, ±0.5, 0, 1, ...) copy-pasted across 8+ prop files	Centralize in IsoProjection.ts (worldToScreen, withWallShear) and IsoPrimitives.ts (drawIsoCylinder, drawIsoBox, drawIsoFaceInset).
Legacy SvgPathRenderer.ts used only by WindowProp	Replace WindowProp's 5 frame rects with pure Canvas 2D drawing and delete SvgPathRenderer.ts completely.
HabitatPropPainter importing concrete props (ChargerProp, HoloTerminalProp) with instanceof checks	Add declarative properties to HabitatProp: `overlayVisibility: "WHEN_DOCKED"
Every activity routine manually managing setDockProp, clearLookTarget, isAtTarget, and 3-step APPROACH → TURN_OUT → DOCK	Encapsulate inside PropDockingSequencer in orb-bot/ and drive hop/gait purely from Emotion inside OrbLocomotion.
OrbBodyPainter & OrbEyePainter duplicating spherical rotation math	Extract a single OrbSphereProjector utility shared by both painters so visor, seam, and eyes never diverge.


3. Step-by-Step Execution Plan (For the Next Thread)

Execute in 5 incremental, compiling steps so the app stays runnable after every step:

Step 1: Pure Contracts, Declarative Prop Metadata, & Pure Canvas WindowProp

• Goal: Decouple HabitatPropPainter from concrete prop classes and delete SvgPathRenderer.ts.
• Actions:
	• Consolidate pure interfaces into src/contracts/ using perspective-independent Vec3 { x, y, z } and AABB3D.
	• Add declarative overlayVisibility and depthBias to HabitatProp; remove instanceof checks from HabitatPropPainter.
	• Convert WindowProp frame/clipping to pure Canvas 2D and delete SvgPathRenderer.ts.
• Files to Review:
	• src/core/contracts/HabitatProp.ts, EngineSnapshot.ts, PetRenderer.ts
	• src/core/habitat/HabitatPropPainter.ts
	• src/core/habitat/SvgPathRenderer.ts (delete)
	• src/props/WindowProp.ts

Step 2: Consolidate 2.5D Isometric Math & Canvas Primitives

• Goal: Eliminate all duplicated isometric projection math, wall-shearing transforms, and cylinder/box drawing across props.
• Actions:
	• Merge IsoProjection.ts and IsoCanvasHelper.ts into src/scene/IsoProjection.ts and src/scene/IsoPrimitives.ts (adding drawIsoCylinder and withWallShear).
	• Refactor all props in src/props/ to use these shared primitives.
• Files to Review:
	• src/core/habitat/IsoProjection.ts & src/core/habitat/IsoCanvasHelper.ts
	• src/props/ChargerProp.ts, BedProp.ts, ArcadeProp.ts, HoloTerminalProp.ts, SpeakersProp.ts, CyberDecorProps.ts

Step 3: Separate Pure 3D Physics, Camera Input Projection, & Pet Locomotion

• Goal: Make WorldPhysics3D pure 3D simulation (x, y, z), extract CameraInputMapper for camera-relative IMU/touch forces, and move all pet-specific gait/hop/docking sequencing into orb-bot/.
• Actions:
	• Refactor HabitatPhysics.ts → WorldPhysics3D.ts (accepts 3D world forces (fx, fy, fz); zero isometric constants).
	• Extract CameraInputMapper.ts in src/scene/ (maps accelerometer tilt, crash impulses, and screen taps through camera perspective into 3D world vectors).
	• Refactor OrbNavigator3D.ts → OrbLocomotion.ts (emotion-driven hop/float gait, heading lock, and PropDockingSequencer for APPROACH → TURN_OUT → DOCK).
	• Simplify SleepingRoutine, PropInteractRoutine, JammingRoutine, and InvestigatingRoutine.
• Files to Review:
	• src/core/habitat/HabitatPhysics.ts, HabitatViewport.ts, HabitatLayout.ts
	• src/pets/orb-bot/render/OrbNavigator3D.ts & OrbActivityChoreographer.ts
	• src/pets/orb-bot/activities/routines/SleepingRoutine.ts, PropInteractRoutine.ts, InvestigatingRoutine.ts, JammingRoutine.ts

Step 4: Unify Orb Bot 3D Sphere Projection

• Goal: Share one 3D sphere projection function between OrbBodyPainter and OrbEyePainter.
• Actions:
	• Extract OrbSphereProjector.ts and update OrbBodyPainter.ts and OrbEyePainter.ts to call it.
• Files to Review:
	• src/pets/orb-bot/render/OrbBodyPainter.ts, OrbEyePainter.ts, OrbBotRenderer.ts

Step 5: Directory Re-Organization & WASM / ESP32 Boundary Audit

• Goal: Move files into the clean 5-layer directory tree (contracts/, engine/, scene/, content/, platform/) and verify contracts/ + engine/ compile with zero browser/DOM/Canvas types.
• Actions:
	• Reorganize directories and configure TypeScript path aliases (@contracts/*, @engine/*, @scene/*, @content/*, @platform/*).
	• Verify standalone compilation of src/contracts + src/engine without lib: ["DOM"].
• Files to Review:
	• tsconfig.json, vite.config.ts, src/main.ts, and imports across src/
