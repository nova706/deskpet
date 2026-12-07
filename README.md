# Deskpet

Browser-first desk pet that emulates a [Waveshare ESP32-S3-Touch-AMOLED-1.8](https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.8) panel (368×448). Pet logic is TypeScript behind a hardware HAL so a later ESP32/LVGL port can swap the display and sensors without rewriting mood or animation.

## Run

```bash
npm install
npm run dev
```

Open the Vite URL, then tap the screen, use PWR/BOOT, or the lab panel. Keyboard: `P` PWR, `B` BOOT, `S` shake, `N` nudge (look).

`npm test` runs the unit tests.

In the lab, edit stats, fire user-available triggers, and choose a personality's base state independently from temporary emotes. Anime maps game emotions to SVG expressions; base-state controls can override that mapping for preview.

## Layout

- `src/hardware` — normalized `HardwareHAL` inputs (browser emulator now, ESP32 later)
- `src/core` — hardware-independent game rules: bounded stats, time drift, trigger gating, and emotion transitions through the ladder
- `src/animation` — builds `FacePose` (idle life + emotes)
- `src/render` — draws `FacePose` (Canvas 2D now)
- `src/personality` — Dasai and anime personality packs, including anime SVG states
- `src/games` — register a `MiniGame` to add another game
- `src/emulator` — bezel, battery, IMU, debug lab

The runtime flow is `HardwareHAL` inputs → `PetEvent`/domain triggers → `EmotionMachine` stats and emotion → `PersonalityPack` expression and emote mapping → animation/rendering. The emotion machine owns its time-based drift and trigger cooldowns; personality packs only decide how a resulting emotion or trigger is shown. Add new board-specific input sampling in the HAL and translate it to the existing event/trigger contract at the app boundary.

Iterate the Mochi face in `src/personality/dasai/style.ts`. Lab-lock pauses simulation drift and automatic emotes while allowing direct stat and emotion preview.
