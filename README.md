# Deskpet

Browser-first desk pet targeting the [Waveshare ESP32-S3-Touch-AMOLED-1.8](https://waveshare.com) panel (368×448). Core pet logic is written in pure, object-oriented TypeScript behind a hardware abstraction layer (`HardwareHAL`) so a single pet cartridge can be ported cleanly to C++ on the ESP32.

## Run

```bash
npm install
npm run dev
```

Keyboard shortcuts: `P` PWR · `B` BOOT · `S` shake · `N` nudge.
`npm test` runs the unit test suite.

## Architecture

- `src/core/contracts/` — Pure TypeScript interfaces and enums (`Emotion`, `Trigger`, `HardwareHAL`, `PetCartridge`, `EngineSnapshot`)
- `src/core/models/` — Encapsulated domain classes (`StatVector`, `EmotionGraph`, `TriggerCatalog`)
- `src/core/PetEngine.ts` — Main state machine, hardware edge detection, stat smoothing, and ladder transitions
- `src/pets/<pet-name>/` — Self-contained pet cartridges bundling personality tuning, Canvas 2D renderer, and mini-games
- `src/simulator/` — Browser-only `BrowserHal` and debug lab UI (not ported to ESP32)
