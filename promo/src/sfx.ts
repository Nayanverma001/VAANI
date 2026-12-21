// Written by scripts/sfx.mjs get: the sounds in public/sfx (never committed). Credits: node scripts/sfx.mjs credits
export const sfx = {
  'mixkit-3124': { src: 'sfx/mixkit-3124.wav', leadMs: 0 }, // click.soft: Modern technology select
  'mixkit-2997': { src: 'sfx/mixkit-2997.wav', leadMs: 0 }, // click.hard: Clear mouse clicks
  'mixkit-2070': { src: 'sfx/mixkit-2070.wav', leadMs: 1 }, // impact: Light impact on the ground
  'mixkit-1125': { src: 'sfx/mixkit-1125.wav', leadMs: 6 }, // key: Typewriter soft click
  'mixkit-1386': { src: 'sfx/mixkit-1386.wav', leadMs: 193 }, // typing: Keyboard typing
  'kenney-rpg-cloth1': { src: 'sfx/kenney-rpg-cloth1.ogg', leadMs: 131 }, // whoosh.short: RPG Audio: cloth1
} as const;
