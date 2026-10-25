# Deskpet

Browser-first desk pet that emulates a [Waveshare ESP32-S3-Touch-AMOLED-1.8](https://docs.waveshare.com/ESP32-S3-Touch-AMOLED-1.8) panel (368×448). Pet logic is TypeScript behind a hardware HAL so a later ESP32/LVGL port can swap the display and sensors without rewriting mood or animation.

## Run

```bash
npm install
npm run dev
```

Open the Vite URL, then tap the screen, use PWR/BOOT, or the lab panel. Keyboard: `P` PWR, `B` BOOT, `S` shake, `N` nudge (look).

`npm test` runs the unit tests.

In the lab, choose a personality's base state independently from temporary emotes. Anime maps moods to SVG base states, while its base-state controls can override that mapping for preview; emotes can be triggered manually or by configured mood, event, and need-drop triggers.

## Layout

- `src/hardware` — `HardwareHAL` (browser emulator now, ESP32 later)
- `src/core` — needs, `MoodProvider` (`RulesMoodProvider` now; `LlmMoodProvider` stub for LMStudio)
- `src/animation` — builds `FacePose` (idle life + emotes)
- `src/render` — draws `FacePose` (Canvas 2D now)
- `src/personality` — Dasai and anime personality packs, including anime SVG states
- `src/games` — register a `MiniGame` to add another game
- `src/emulator` — bezel, battery, IMU, debug lab

Iterate the Mochi face in `src/personality/dasai/style.ts`. Lab-lock needs to change blink/gaze without firing emotes.
