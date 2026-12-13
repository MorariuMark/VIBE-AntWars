// 20 progressive levels. Bosses start on Level 3 and escalate every level.
export const LEVELS = [
  {
    id: 1, name: 'First Bite', duration: 55, rate: [0.9, 2.1], mix: { ant: 1 },
    theme: 'day', blanket: 'beige', frosting: 'pink', newBug: 'ant',
    tip: 'Aim carefully! Consecutive hits build your Accuracy Streak multiplier.',
  },
  {
    id: 2, name: 'Red Alert', duration: 65, rate: [1.05, 2.5], mix: { ant: 3, fire: 2, sugar: 0.9 },
    theme: 'day', blanket: 'beige', frosting: 'pink', newBug: 'fire', newBugs: ['fire', 'sugar'],
    tip: 'Watch for golden Sugar Ants! Donut damage carries over — check the Shop to heal.',
  },
  {
    id: 3, name: 'Captain\'s March', duration: 75, rate: [1.15, 2.7], mix: { ant: 3, fire: 1.8, sugar: 0.6, soldier: 1.2 },
    theme: 'day', blanket: 'beige', frosting: 'chocolate', newBug: 'soldier', newBugs: ['soldier', 'boss_captain'],
    bosses: [{ type: 'boss_captain', at: 32 }],
    tip: 'Grab spell crystals on the blanket and prepare for the Brood Captain boss!',
  },
  {
    id: 4, name: 'Shell Shock', duration: 80, rate: [1.2, 2.9], mix: { ant: 2.8, fire: 1.6, soldier: 0.9, leafcutter: 1.1, beetle: 0.7 },
    theme: 'day', blanket: 'red', frosting: 'pink', newBug: 'leafcutter', newBugs: ['leafcutter', 'beetle', 'boss_stag'],
    bosses: [{ type: 'boss_stag', at: 36 }],
    tip: 'Place Twig Walls or Pebble Mounds between rounds to slow the Iron Stag Beetle!',
  },
  {
    id: 5, name: "Queen's Court", duration: 90, rate: [1.25, 2.9], mix: { ant: 3.2, fire: 1.8, soldier: 0.9, leafcutter: 0.7, honeypot: 0.7, beetle: 0.5 },
    theme: 'day', blanket: 'red', frosting: 'white', newBug: 'queen', newBugs: ['honeypot', 'queen'],
    bosses: [{ type: 'queen', at: 38 }],
    tip: 'Squash Honeypot Ants to stun nearby bugs while you battle the Queen Ant!',
  },
  {
    id: 6, name: 'Web & Warpath', duration: 95, rate: [1.35, 3.1], mix: { ant: 2.5, fire: 1.5, army: 1.8, sugar: 0.5, soldier: 0.8, spider: 1.1 },
    theme: 'day', blanket: 'blue', frosting: 'pink', newBug: 'army', newBugs: ['army', 'spider', 'boss_widow'],
    bosses: [{ type: 'boss_widow', at: 40 }],
    tip: 'Widow Matriarch dodges thumbs — try Fire, Lemon, or Spinning Blade spells!',
  },
  {
    id: 7, name: 'Acid Drizzle', duration: 95, rate: [1.4, 3.2], mix: { ant: 2.4, fire: 1.5, army: 1.2, leafcutter: 0.7, acid: 1.2, honeypot: 0.5, pillbug: 0.7 },
    theme: 'day', blanket: 'blue', frosting: 'chocolate', newBug: 'acid', newBugs: ['acid', 'pillbug', 'boss_acid'],
    bosses: [{ type: 'boss_acid', at: 42 }],
    tip: 'Pillbugs curl into tough shells when hit; Rain puddles slow and drown them!',
  },
  {
    id: 8, name: 'Buzz Patrol', duration: 100, rate: [1.45, 3.3], mix: { ant: 2.4, fire: 1.5, army: 1.2, wasp: 1.3, hopper: 0.9, stinkbug: 0.6 },
    theme: 'day', blanket: 'green', frosting: 'white', newBug: 'wasp', newBugs: ['wasp', 'hopper', 'boss_wasp'],
    bosses: [{ type: 'boss_wasp', at: 44 }],
    tip: 'Watch ground shadows to squash swooping Wasps and leaping Grasshoppers!',
  },
  {
    id: 9, name: 'Rhino Stampede', duration: 105, rate: [1.55, 3.5], mix: { ant: 2.4, fire: 1.6, army: 1.3, leafcutter: 0.9, beetle: 0.8, stinkbug: 0.8, carpenter: 0.7 },
    theme: 'sunset', blanket: 'green', frosting: 'pink', newBug: 'carpenter', newBugs: ['stinkbug', 'carpenter', 'boss_rhino'],
    bosses: [{ type: 'boss_rhino', at: 45 }],
    tip: 'Stinkbugs enrage nearby bugs on death, and the Rhino Beetle smashes walls!',
  },
  {
    id: 10, name: 'Night Picnic', duration: 110, rate: [1.6, 3.6], mix: { ant: 2.3, fire: 1.5, army: 1.3, roach: 1.2, acid: 0.8, spider: 0.7, pillbug: 0.7 },
    theme: 'night', blanket: 'beige', frosting: 'pink', newBug: 'roach', newBugs: ['roach', 'boss_roach'],
    bosses: [{ type: 'boss_roach', at: 45 }],
    tip: 'The Roach King regenerates HP! Keep the pressure on with Lemon poison or Salt!',
  },
  {
    id: 11, name: 'Ember Swarm', duration: 115, rate: [1.7, 3.8], mix: { ant: 2.0, fire: 2.4, army: 1.4, termite: 1.2, sugar: 0.5, honeypot: 0.6, carpenter: 0.8 },
    theme: 'sunset', blanket: 'red', frosting: 'chocolate', newBug: 'termite', newBugs: ['termite', 'boss_firelord'],
    bosses: [{ type: 'boss_firelord', at: 48 }],
    tip: 'Termites chew walls 2.5x faster, and the Fire Warlord resists Lighter flames!',
  },
  {
    id: 12, name: 'Vaulting Horde', duration: 115, rate: [1.8, 4.0], mix: { ant: 2.0, fire: 1.5, army: 1.5, hopper: 1.4, dragonfly: 0.9, spider: 0.8, wasp: 0.8 },
    theme: 'day', blanket: 'blue', frosting: 'white', newBug: 'dragonfly', newBugs: ['dragonfly', 'boss_hopper'],
    bosses: [{ type: 'boss_hopper', at: 48 }],
    tip: 'Dragonflies zip in fast and Hopper Titan leaps walls — Bug Zapper melts flyers!',
  },
  {
    id: 13, name: 'Creeping Dread', duration: 120, rate: [1.9, 4.2], mix: { ant: 2.0, fire: 1.5, army: 1.4, centipede: 1.3, termite: 0.9, pillbug: 0.9, carpenter: 0.8 },
    theme: 'night', blanket: 'green', frosting: 'pink', newBug: 'centipede', newBugs: ['centipede', 'boss_centipede'],
    bosses: [{ type: 'boss_centipede', at: 50 }],
    tip: 'Centipedes climb walls without slowing! Use Lemon acid traps and Salt lines.',
  },
  {
    id: 14, name: 'Sky Siege', duration: 125, rate: [2.0, 4.4], mix: { ant: 2.0, fire: 1.5, army: 1.5, wasp: 1.1, hornet: 1.2, bumblebee: 0.8, acid: 0.9, centipede: 0.8 },
    theme: 'sunset', blanket: 'beige', frosting: 'chocolate', newBug: 'hornet', newBugs: ['hornet', 'bumblebee', 'boss_hornet'],
    bosses: [{ type: 'boss_hornet', at: 50 }],
    tip: 'Giant Hornets & Bumblebees strike from above — use Bug Zapper or Mini Vacuum!',
  },
  {
    id: 15, name: "Overlord's Feast", duration: 130, rate: [2.05, 4.5],
    mix: { ant: 2.2, fire: 1.7, army: 1.5, soldier: 0.9, leafcutter: 0.8, honeypot: 0.6, acid: 0.8, carpenter: 0.8, hopper: 0.7, centipede: 0.7, hornet: 0.7, roach: 0.7 },
    theme: 'sunset', blanket: 'red', frosting: 'pink', newBug: 'boss_overlord',
    bosses: [{ type: 'queen', at: 32 }, { type: 'boss_overlord', at: 74 }],
    tip: 'A Queen and the Picnic Overlord attack together — save your Glass Dome!',
  },
  {
    id: 16, name: 'Ambush Meadow', duration: 130, rate: [2.1, 4.6],
    mix: { ant: 2.0, fire: 1.6, army: 1.5, mantis: 1.1, hopper: 0.9, spider: 0.8, leafcutter: 0.8, stinkbug: 0.7, dragonfly: 0.7 },
    theme: 'day', blanket: 'green', frosting: 'white', newBug: 'mantis', newBugs: ['mantis', 'boss_mantis'],
    bosses: [{ type: 'boss_mantis', at: 52 }],
    tip: 'Praying Mantises parry your first thumb slam! Break their guard or burn them.',
  },
  {
    id: 17, name: 'Scorpion Sands', duration: 135, rate: [2.2, 4.8],
    mix: { ant: 2.0, fire: 1.8, army: 1.5, termite: 1.1, scorpion: 1.0, carpenter: 0.8, pillbug: 0.8, acid: 0.8 },
    theme: 'sunset', blanket: 'beige', frosting: 'chocolate', newBug: 'scorpion', newBugs: ['scorpion', 'boss_scorpion'],
    bosses: [{ type: 'boss_scorpion', at: 54 }],
    tip: 'Scorpions resist shockwaves and shred barriers — use Heavy Press & Salt!',
  },
  {
    id: 18, name: 'Moonlight Swarm', duration: 135, rate: [2.25, 4.9],
    mix: { ant: 1.9, fire: 1.6, army: 1.5, firefly: 1.1, hornet: 1.0, dragonfly: 0.9, mantis: 0.8, roach: 0.8, centipede: 0.8 },
    theme: 'night', blanket: 'blue', frosting: 'white', newBug: 'firefly', newBugs: ['firefly', 'boss_moth'],
    bosses: [{ type: 'boss_moth', at: 54 }],
    tip: 'Fireflies & the Lunar Moth heal nearby bugs! Zapper & Vacuum clear flyers fast.',
  },
  {
    id: 19, name: "Titan's Picnic", duration: 140, rate: [2.35, 5.1],
    mix: { ant: 2.0, fire: 1.7, army: 1.6, scorpion: 1.0, carpenter: 1.0, beetle: 0.9, bumblebee: 0.9, mantis: 0.9, centipede: 0.8, honeypot: 0.6 },
    theme: 'sunset', blanket: 'red', frosting: 'chocolate', newBug: 'boss_goliath',
    bosses: [{ type: 'boss_rhino', at: 36 }, { type: 'boss_goliath', at: 80 }],
    tip: 'Armored titans march! Stack Heavy Press, Lemon acid, and Spinning Blade!',
  },
  {
    id: 20, name: 'Royal Apocalypse', duration: 155, rate: [2.45, 5.4],
    mix: { ant: 2.1, fire: 1.8, army: 1.7, termite: 0.9, scorpion: 0.8, mantis: 0.8, firefly: 0.8, dragonfly: 0.8, bumblebee: 0.7, centipede: 0.8, acid: 0.8, honeypot: 0.6, roach: 0.7, carpenter: 0.8 },
    theme: 'night', blanket: 'red', frosting: 'pink', newBug: 'boss_emperor',
    bosses: [{ type: 'boss_overlord', at: 35 }, { type: 'boss_emperor', at: 85 }],
    tip: 'Final Level! The Overlord and Picnic Emperor storm the donut — give it everything!',
  },
];

export const ENDLESS = {
  id: 'endless', name: 'Endless Swarm', duration: Infinity, rate: [1.1, 1.1],
  mix: { ant: 4, fire: 2 }, theme: 'sunset', blanket: 'beige', frosting: 'pink',
  tip: 'Survive as long as you can. Stronger bugs and new bosses unlock as time climbs!',
};

export const CHRISTMAS_ENDLESS = {
  id: 'christmas',
  name: 'Winter Cookie Siege',
  duration: Infinity,
  rate: [1.1, 1.1],
  mix: { ant: 4, fire: 2 },
  theme: 'winter',
  blanket: 'christmas',
  frosting: 'cookies',
  isChristmas: true,
  tip: '🎄 Defend Santa\'s Cookies! Smash Gift Boxes for holiday bonuses & watch for Blizzard Gusts!',
};

export const DEMO = {
  id: 'demo', name: 'Demo', duration: Infinity, rate: [1.6, 1.6],
  mix: { ant: 4, fire: 2, sugar: 0.8, soldier: 0.4, leafcutter: 0.3, hopper: 0.2, mantis: 0.15 }, theme: 'day', blanket: 'beige', frosting: 'pink',
};
