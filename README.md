# Case Garage

A phone-sized car case opener and idle clicker. Tap for cash, play minigames, open themed cases for real cars with rarity, paint and condition, and fill a collection book of sets for permanent bonuses.

**Play:** https://kritmortrbl.github.io/case-garage/

## Install on iPhone

1. Open the link above in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.
3. Open it from the home screen icon. It runs full screen, works offline, and keeps your save.

The game doesn't run while closed. When you reopen it, it pays out the time you were away, up to the limits set by the Garage security and Night shift upgrades.

To move progress from another copy of the game, use **Save code** at the bottom of the Earn tab.

## Files

| File | What it is |
|---|---|
| `index.html`, `style.css` | Page and styles |
| `cars.js` | Car list, cases and collection sets |
| `engine.js` | Game rules: rarity, condition, value, drops |
| `art.js` | Car drawings |
| `ui.js` | Everything on screen |
| `sw.js`, `manifest.json`, `icon-*.png` | Home-screen app: offline cache, name and icons |
| `sim.js` | Run `node sim.js` to check case prices against expected value |

After changing game files, bump `VERSION` in `sw.js` so installed copies pick up a clean cache.
