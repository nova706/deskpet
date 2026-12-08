
1. The 3D "Glass Box" Habitat & Physics Layer

Treat the screen not as a 2D canvas, but as the front glass wall (Z = 1.0) of a virtual 3D terrarium (\(Z \in [0.0, 1.0]\)).
• Minimalist Habitat Visuals (Preserving Simplicity):
	• Depth Fog / Dimming: As the orb moves toward the back wall (Z → 0.0), slightly reduce its scale, dim its outer glow, and lower its opacity. This creates instant 3D depth without adding background clutter.
	• Glass Reflection / Tap Ripples: When the user taps the screen, draw a subtle, fading ripple on the glass plane (Z = 1.0). If the orb is near the glass (Z > 0.8), its glow can cast a soft, colored light bloom onto the "glass" surface.
	• Subtle Floor Shadow: A soft, dark ellipse at the bottom of the screen that scales and shifts horizontally based on the orb's (X, Z) position gives the brain a clear spatial anchor.
• Orientation-Agnostic Accelerometer (Delta-Gravity):
	• Instead of mapping raw (x, y, z) accelerometer vectors directly to screen gravity (which breaks when the device is lying flat on a table vs. held upright), track a baseline gravity vector using a low-pass filter.
	• Compute the jerk / delta vector (\(\vec{a}_{\text{current}} - \vec{a}_{\text{baseline}}\)).
	• Apply this delta as an impulse force to the orb’s velocity. If the user tilts, shakes, or picks up the device, the orb gets jostled inside its 3D box regardless of how the device was resting.
• Single Responsibility (HabitatPhysics):
	• Owns position {x, y, z}, velocity {vx, vy, vz}, targetPosition, and spring-damper steering forces.
	• Clamps boundaries (bouncing off the back wall, floor, or glass).
	• Exposes applyImpulse(vec3) for accelerometer bumps and setTarget(vec3, speed) for activities.

2. Decoupled Architecture (Breaking Up Large Classes)

Split your monolithic update() and render() methods into small, composable modules that any future pet cartridge can reuse:

Module	Responsibility	Reusable Across Pets?
HabitatPhysics	3D box coordinates, spring-damper movement, wall collisions, and delta-accelerometer impulses.	Yes (Core Engine)
ActivityDirector	Manages timers, independence rolls, emotion-weighted activity selection, and active behavior state.	Yes (Core Engine)
EmotionEngine	Tracks stats over time, processes triggers (taps, rubs, shakes), and outputs current emotional state.	Yes (Core Engine)
PetCartridge (OrbBot)	Translates (PhysicsState, EmotionState, ActivityState) into visual parameters (eye look-at, squish, glow).	No (Pet-Specific)
OrbBotRenderer	Pure stateless drawing function. Takes a RenderSnapshot object and draws to Canvas.	No (Pet-Specific)


3. The ActivityDirector & "Independence" Tuning

Move "Asking to Play" and "Coming to the Glass" into a unified activity system driven by randomized intervals rather than fixed timers.
• The independence Stat (0.0 to 1.0):
	• Low Independence (0.1 - 0.3): Frequently approaches the glass (Z ≈ 0.9), tracks the user's face/finger, and initiates "Ask to Play" prompts.
	• High Independence (0.7 - 1.0): Spends most of its time exploring the back/sides of the box, napping, or doing solo activities. Harder to call to the glass.
• Randomized Scheduling (Poisson / Min-Max Roll):
	• When an activity ends (or the bot enters Idle), roll a random cooldown: nextActivityTimer = randomRange(minIdleTime, maxIdleTime) * (1 + independence).
	• During Idle, the bot gently drifts near its preferred depth zone.
• Emotion-Weighted Activity Pool:
	• Each activity defines weight(emotionState, stats, independence) and canInterrupt.

New Zoo-Style Activities

1. Inspecting the Glass (ComeToGlass):
	• Behavior: Moves to Z = 0.92, hovers slightly off-center, tilts body, and widens eyes as if peering out at the room.
	• Trigger: Weighted higher when curious or lonely, or forced when the user triple-taps the glass (knocking on the tank).
2. Ask to Play (RequestGame):
	• Behavior: Comes to the glass, does a quick double-bounce, and pulses its eyes/glow rhythmically while waiting for a tap to start a mini-game.
	• Trigger: High energy + low independence + playful/happy.
3. Patrolling / Exploring (ExploreBox):
	• Behavior: Picks 3–4 random waypoints deep in the 3D box (\(Z \in [0.1, 0.6]\)), looking toward each waypoint before gliding to it.
	• Trigger: Neutral/Curious states; boosted by high independence.
4. Corner Sulk / Hiding (RetreatToCorner):
	• Behavior: Drifts to a bottom-back corner (Z = 0.15, Y = floor), faces slightly away from the glass, and dims its glow.
	• Trigger: sad, scared, or overstimulated (e.g., shaken too hard).
5. Deep Sleep / Nesting (SleepInBack):
	• Behavior: Settles onto the "floor" in the back half of the box (Z = 0.25), closes eyes, and slows its breathing pulse.
	• Trigger: Low vitality/energy. Accelerometer jolts or triple-taps can wake it up groggily.
6. Zoomies / Glass Surfing (Zoomies):
	• Behavior: Rapidly darts between left, right, and front glass walls with exaggerated squash-and-stretch velocity alignment.
	• Trigger: Very high energy + excited.

4. Handling Glass Knocking (Triple-Tap) & Interruptions

• Tap Counter Buffer: Track taps within a sliding 800ms window.
	• 1 Tap: Plays a subtle glass ripple; the bot glances toward the tap coordinates (x, y, 1.0) for 1 second without stopping its current activity.
	• 3+ Taps ("Knocking"): Fires a GLASS_KNOCK trigger.
		• If the bot is sleeping or deep in the box, it interrupts the current activity (unless sulking with high independence, where it might stubbornly ignore you or only glance back).
		• Triggers ComeToGlass targeting the (x, y) coordinates where you knocked.
• Physics Blending During Activities:
	• Because ActivityDirector only sets physics.setTarget(pos) and OrbBotRenderer reads physics.velocity for tilt/squish, accelerometer bumps naturally layer on top of any activity. If the bot is peacefully sleeping in the back corner and you shake the device, HabitatPhysics launches it upward while ActivityDirector transitions it from Sleep to Startled.

5. Step-by-Step Refactoring Order

To avoid breaking your working prototype while refactoring:
1. Extract HabitatPhysics: Move x, y position, velocity, and accelerometer math out of OrbBotCartridge/Renderer into a standalone 3D box class with z depth scaling.
2. Create RenderSnapshot: Define a plain data interface (position, scale, squish, lookTarget, eyeState, glowIntensity, glassRipples). Refactor OrbBotRenderer so it only accepts this snapshot and has zero game logic.
3. Extract ActivityDirector: Move existing activities + AskToPlay into a state machine that outputs a targetPosition and activityEmoteHint.
4. Wire Up Delta-Accelerometer & Knocking: Replace raw tilt gravity with delta-impulse forces in HabitatPhysics and add the 3-tap knock detector to your input handler.
