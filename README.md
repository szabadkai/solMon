# Sunbyte: Monster Trails

An original, compact monster-catching RPG rendered at the Game Boy Advance's 240×160 resolution.

## Project Goal

This project is an experiment in end-to-end game development with GPT-5.6-Sol. Its goal is to test how effectively the model can design, implement, critique, and iteratively improve a small but complete browser game—including its game loop, progression, pixel art, animation, interface, music, sound effects, and overall player experience.

Rather than serving as a direct recreation of an existing game, **Sunbyte: Monster Trails** uses an original setting and creatures while taking inspiration from the compact scope and readability of handheld monster-catching RPGs. The project evaluates GPT-5.6-Sol across several connected disciplines:

- Game and progression design
- JavaScript gameplay systems and state management
- GBA-scale pixel-art direction and animation
- User-interface clarity at a 240×160 internal resolution
- Procedural chiptune composition and synthesized sound effects
- Iterative playtesting, debugging, and polish

The intended result is a playable vertical slice that demonstrates how well one model can coordinate the many creative and technical decisions involved in game design.

The visual scale follows Generation III-era conventions: a 15×10 view of 16×16 map units, 16×32 overworld characters, and 64×64 battle-sprite compositions.

Movement is animated on native pixel steps with directional gait frames, buffered inputs, smooth camera tracking, footstep effects, swaying grass, moving water, and subtle idle animation.

## Play

Play the latest version at **[szabadkai.github.io/solMon](https://szabadkai.github.io/solMon/)**.

To run it locally, open `index.html` in a browser or serve the folder:

```bash
python3 -m http.server 4173
```

Then visit `http://localhost:4173`.

## Controls

- WASD / arrow keys — move or navigate
- Z / Enter / Space — confirm and interact
- X / Escape — back and open the Trail Journal
- M — mute music and sound

Your adventure saves in the browser. Use **Reset Save** below the game to start again.

The Web Audio soundtrack uses layered square-wave leads, counter-melodies, arpeggios, triangle bass, and synthesized percussion. Its multi-section overworld arrangement evolves across long cycles, while battles switch to a separate faster composition.

## Progression

Choose a partner, explore two encounter regions, weaken and capture wildlings, log three species to earn the Sun Crest, then cross the northern gate and face the Sunspire guardian.
