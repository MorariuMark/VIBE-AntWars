# Portal Submission Checklist — Ant Wars: Donut Defense

## 1. Build Targets
Run commands inside `publish/`:
- **CrazyGames (default):** `npm run build` (outputs to `dist/` with CrazyGames SDK v3 script)
- **Poki:** `npm run build:poki` (outputs to `dist-poki/` with Poki SDK v2 script)
- **Standalone / itch.io / GameDistribution:** `npm run build:standalone` (outputs to `dist-standalone/` with zero external scripts)

Ready-to-upload CrazyGames archive: `publish/ant-wars-crazygames.zip` (`index.html`, `app.js`, `app.css` at zip root).

## 2. Implemented Portal Compliance & Polish
- **Multi-portal SDK adapter** (`src/core/Platform.js`): auto-detects `CrazyGames.SDK` v3, `PokiSDK` v2, or standalone fallback.
- **Lifecycle events:** `loadingStart()`, `loadingStop()`, `gameplayStart()`, `gameplayStop()`, and milestone-only `happytime()` (Lv.5, Lv.10, Lv.15, Lv.20, and high-score/endless records).
- **Cloud Save:** `Save.js` routes reads/writes through `CrazyGames.SDK.data` with automatic `localStorage` fallback.
- **Opt-in Ads:** Midgame breaks gated by a 90s cooldown on level transitions/retries; rewarded ads offered on Win (`2× Crumbs`), Shop (`Free +50% Heal`), and final-life Game Over (`Revive +1 Life`). All ads pause gameplay, mute audio on start, and recover cleanly on `adError` / adblock.
- **Audio & Focus:** Procedural Web Audio background music (menu, gameplay, boss, Christmas) + SFX; separate Sound & Music toggles; syncs with CrazyGames `muteAudio` setting; auto-pauses and suspends `AudioContext` on tab hide / window blur.
- **Input & Iframe Safety:** Debug globals and URL cheat params removed; right-click context menu disabled; `Space` and arrow keys prevent page scroll.
- **Performance & Mobile:** Graphics quality selector (`Auto`, `High`, `Med`, `Low`) + automatic FPS watchdog that steps down quality if FPS dips below ~31 FPS on integrated GPUs/Chromebooks; exact touch aiming and `maxTouchPoints` detection hiding desktop hotkeys only on touch-only devices; responsive layouts down to `907×510` and narrow mobile viewports (portrait & landscape).

## 3. Portal Dashboard Settings
### CrazyGames Developer Portal
1. Upload `publish/ant-wars-crazygames.zip` (`index.html` must be at archive root).
2. Enable **Progress Save** (Data module) in the submission settings so `SDK.data` persists across devices.
3. Orientation: **Landscape** (also responsive in portrait mobile).
4. Test with CrazyGames QA tool (`?sdk_debug=true` / CrazyGames Inspector) to verify `loadingStop`, `gameplayStart`, `gameplayStop`, `muteAudio`, and ad breaks.

### Poki / itch.io / Other Portals
- Zip the **contents** of `dist-poki/` (Poki) or `dist-standalone/` (itch.io / other web portals) so `index.html` sits at the root of the `.zip`.
