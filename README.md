# Romel Wiki

Everything in the game at a glance: classes and skill trees, skills, monsters, items, maps, quests, cards, crafting, pets, mounts, EXP and refining.

- **Open it:** **ROMEL/Open Wiki** in Unity (updates it first if the game data changed), or `index.html` as a bookmark. It needs no server.
- **Update it:** **ROMEL/Export Wiki** in Unity, or just Open Wiki. That writes `data.js` (the game's `GameData` files) and `img/` (icons, idle animations, maps). Don't edit those two by hand.
- **Build planner** (`#/planner`): class, levels, stats, weapon, skills and skill choices. The link holds the whole build (`packPlan`), made of short hashes of the ids, so a new skill or item breaks no old link; renaming an id does. Its formulas are copies of `DerivedStats`, `StatPointRules` and `CharacterProgression` in the game's Core: change them together. So are the Stats page's.
- **The site:** `index.html`, `style.css`, `app.js`. No build step, no libraries.

This repo must sit beside the game's repo, as `romel-wiki`. It is published with GitHub Pages, https://celojevic.github.io/romel-wiki/ (the game's chat command /wiki opens it), so nothing private goes in here.

The pictures come from paid asset packs (Minifantasy by Krishna Palacio and others) and are here only to show the game: they may not be taken or reused.
