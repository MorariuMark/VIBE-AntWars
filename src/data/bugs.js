// Bug type definitions. speed = world units / second, bite = donut HP per bite (1 bite / biteInterval seconds)
export const BUGS = {
  ant: {
    name: 'Black Ant', hp: 1, speed: 1.45, bite: 0.8, biteInterval: 1.0, crumbs: 1,
    scale: 0.55, radius: 0.24, splat: '#3b2f22', cap: 420, trail: true,
    desc: 'The classic picnic thief. Marches in long lines.',
  },
  fire: {
    name: 'Fire Ant', hp: 1, speed: 2.2, bite: 1.2, biteInterval: 0.9, crumbs: 2,
    scale: 0.55, radius: 0.24, splat: '#7a2e17', cap: 420, trail: true,
    desc: 'Fast and hungry. Takes bigger bites.',
  },
  sugar: {
    name: 'Sugar Ant', hp: 1, speed: 1.35, bite: 0.5, biteInterval: 1.1, crumbs: 5,
    scale: 0.52, radius: 0.23, splat: '#c98a1c', cap: 240, trail: true,
    desc: 'Golden sweet tooth. Low bite, drops 5 bonus crumbs!',
  },
  soldier: {
    name: 'Soldier Ant', hp: 2, speed: 1.1, bite: 1.8, biteInterval: 1.0, crumbs: 4,
    scale: 0.78, radius: 0.34, splat: '#2c2219', cap: 200,
    desc: 'Big head, tough shell. Takes 2 hits.',
  },
  leafcutter: {
    name: 'Leafcutter Ant', hp: 2, speed: 1.5, bite: 1.6, biteInterval: 1.0, crumbs: 5,
    scale: 0.68, radius: 0.32, splat: '#3d6b26', cap: 180, shielded: true, leafShield: 1.5,
    desc: 'Carries a leaf shield that absorbs initial hits & spells before dropping off.',
  },
  beetle: {
    name: 'Beetle', hp: 3, speed: 0.75, bite: 3.0, biteInterval: 1.2, crumbs: 6,
    scale: 0.85, radius: 0.42, splat: '#3d5a2a', cap: 140,
    desc: 'Heavily armored. Slow, but takes 3 hits and huge bites.',
  },
  honeypot: {
    name: 'Honeypot Ant', hp: 2, speed: 0.95, bite: 1.0, biteInterval: 1.1, crumbs: 12,
    scale: 0.72, radius: 0.35, splat: '#d99b1e', cap: 120, honeyBurst: true,
    desc: 'Swollen with honey! Bursts on death, stunning nearby bugs.',
  },
  army: {
    name: 'Army Ant', hp: 1, speed: 2.45, bite: 1.4, biteInterval: 0.85, crumbs: 3,
    scale: 0.6, radius: 0.26, splat: '#591616', cap: 300, trail: true,
    desc: 'Fast raider that marches in tight columns. Great for combos!',
  },
  spider: {
    name: 'Spider', hp: 1, speed: 1.9, bite: 1.6, biteInterval: 1.0, crumbs: 5,
    scale: 0.8, radius: 0.38, splat: '#4a2a4a', cap: 140, dodge: 0.55,
    desc: 'Twitchy and clever. Often dodges your thumb!',
  },
  acid: {
    name: 'Acid Ant', hp: 1, speed: 1.75, bite: 1.3, biteInterval: 0.65, crumbs: 6,
    scale: 0.58, radius: 0.26, splat: '#4ca622', cap: 180,
    desc: 'Rapidly melts the donut if left alone. Squash it fast!',
  },
  wasp: {
    name: 'Wasp', hp: 1, speed: 2.4, bite: 1.6, biteInterval: 0.9, crumbs: 6,
    scale: 0.75, radius: 0.34, splat: '#8a7420', cap: 140, flying: true,
    desc: 'Flies! You can only hit it when it swoops low (watch its shadow).',
  },
  carpenter: {
    name: 'Carpenter Ant', hp: 4, speed: 0.85, bite: 3.2, biteInterval: 1.15, crumbs: 10,
    scale: 0.95, radius: 0.44, splat: '#3d1e12', cap: 100,
    desc: 'Giant heavy ant. Takes 4 hits and deals massive bites.',
  },
  roach: {
    name: 'Cockroach', hp: 2, speed: 3.6, bite: 2.0, biteInterval: 1.0, crumbs: 8,
    scale: 0.8, radius: 0.36, splat: '#5a3a1a', cap: 140,
    desc: 'Sprints in bursts. Hard to catch, takes 2 hits.',
  },
  hopper: {
    name: 'Grasshopper', hp: 1.5, speed: 1.7, bite: 1.5, biteInterval: 1.0, crumbs: 6,
    scale: 0.78, radius: 0.34, splat: '#4e8a26', cap: 140, leaper: true,
    desc: 'Leaps forward over walls! Untargetable mid-jump.',
  },
  pillbug: {
    name: 'Pillbug', hp: 3, speed: 1.0, bite: 1.8, biteInterval: 1.05, crumbs: 7,
    scale: 0.78, radius: 0.38, splat: '#4a5566', cap: 140, curlArmor: true,
    desc: 'Curls into a tough rolling ball when hit, taking half damage!',
  },
  stinkbug: {
    name: 'Stinkbug', hp: 2, speed: 1.25, bite: 1.6, biteInterval: 1.0, crumbs: 7,
    scale: 0.82, radius: 0.4, splat: '#5a732a', cap: 120, stinkCloud: true,
    desc: 'Releases a stink cloud on death that enrages nearby bugs!',
  },
  centipede: {
    name: 'Centipede', hp: 3.5, speed: 1.9, bite: 2.2, biteInterval: 0.95, crumbs: 11,
    scale: 0.9, radius: 0.4, splat: '#7a2717', cap: 100, climbImmune: true,
    desc: 'Fast crawler that climbs right over walls and rocks.',
  },
  hornet: {
    name: 'Giant Hornet', hp: 2, speed: 2.8, bite: 2.2, biteInterval: 0.85, crumbs: 9,
    scale: 0.9, radius: 0.38, splat: '#9e5311', cap: 100, flying: true,
    desc: 'Fast, heavy flying insect! Wait for its shadow to drop low.',
  },
  termite: {
    name: 'Termite', hp: 1, speed: 1.85, bite: 1.5, biteInterval: 0.9, crumbs: 3,
    scale: 0.56, radius: 0.25, splat: '#c7a473', cap: 260, trail: true, wallBuster: true,
    desc: 'Wood-hungry raider that chews through field defenses 2.5x faster!',
  },
  mantis: {
    name: 'Praying Mantis', hp: 2.5, speed: 1.75, bite: 2.4, biteInterval: 0.95, crumbs: 11,
    scale: 0.92, radius: 0.4, splat: '#56a336', cap: 100, parry: 1,
    desc: 'Deadly ambusher that parries your first thumb slam!',
  },
  scorpion: {
    name: 'Scorpion', hp: 4, speed: 1.2, bite: 3.0, biteInterval: 1.05, crumbs: 13,
    scale: 0.96, radius: 0.44, splat: '#5e351c', cap: 90, shielded: true, wallBuster: true,
    desc: 'Armored tail-striker that resists shockwaves & tears down walls.',
  },
  dragonfly: {
    name: 'Dragonfly', hp: 1.5, speed: 3.2, bite: 1.8, biteInterval: 0.85, crumbs: 10,
    scale: 0.85, radius: 0.36, splat: '#248ea6', cap: 100, flying: true,
    desc: 'Lightning-fast aerial flyer. Bug Zapper deals double damage to it!',
  },
  firefly: {
    name: 'Firefly', hp: 1.5, speed: 2.0, bite: 1.0, biteInterval: 1.0, crumbs: 11,
    scale: 0.72, radius: 0.32, splat: '#a3c924', cap: 90, flying: true, healer: true,
    desc: 'Glowing flyer that pulses to heal nearby insects!',
  },
  bumblebee: {
    name: 'Bumblebee', hp: 3, speed: 1.8, bite: 2.6, biteInterval: 0.9, crumbs: 12,
    scale: 0.9, radius: 0.4, splat: '#d99e16', cap: 90, flying: true,
    desc: 'Tough fuzzy flyer with heavy armor & big donut bites.',
  },

  // --- BOSSES (Lv.3 through Lv.20) ---
  boss_captain: {
    name: 'Brood Captain', hp: 18, speed: 0.72, bite: 3.5, biteInterval: 1.0, crumbs: 70,
    scale: 1.38, radius: 0.72, splat: '#3d1c12', cap: 6, boss: true, bossAbility: 'rally',
    desc: 'Boss (Lv.3): Rallies nearby ants with a speed-boost aura!',
  },
  boss_stag: {
    name: 'Iron Stag Beetle', hp: 25, speed: 0.62, bite: 4.5, biteInterval: 1.1, crumbs: 90,
    scale: 1.5, radius: 0.85, splat: '#233b2e', cap: 6, boss: true, shielded: true, bossAbility: 'dash',
    desc: 'Boss (Lv.4): Armored horns! Resists shockwaves and charges forward.',
  },
  queen: {
    name: 'Queen Ant', hp: 32, speed: 0.5, bite: 5.5, biteInterval: 1.0, crumbs: 120,
    scale: 1.7, radius: 0.95, splat: '#5a1f12', cap: 6, boss: true, bossAbility: 'spawn',
    desc: 'Boss (Lv.5): The royal matriarch! Spawns worker ants around her.',
  },
  boss_widow: {
    name: 'Widow Matriarch', hp: 30, speed: 0.85, bite: 4.5, biteInterval: 0.95, crumbs: 125,
    scale: 1.55, radius: 0.86, splat: '#3b1c47', cap: 6, boss: true, dodge: 0.35, bossAbility: 'spawn_spiders',
    desc: 'Boss (Lv.6): Agile spider boss that dodges & hatches spiderlings!',
  },
  boss_acid: {
    name: 'Acid Broodmother', hp: 38, speed: 0.6, bite: 5.0, biteInterval: 0.85, crumbs: 140,
    scale: 1.65, radius: 0.9, splat: '#3d9918', cap: 6, boss: true, bossAbility: 'acid_trail',
    desc: 'Boss (Lv.7): Sprays corrosive slime that eats away player defenses!',
  },
  boss_wasp: {
    name: 'Wasp Commander', hp: 34, speed: 1.05, bite: 4.8, biteInterval: 0.9, crumbs: 145,
    scale: 1.55, radius: 0.82, splat: '#8f6c11', cap: 6, boss: true, flying: true, bossAbility: 'spawn_wasps',
    desc: 'Boss (Lv.8): Swoops from the sky and calls wasp escorts!',
  },
  boss_rhino: {
    name: 'Rhino Beetle', hp: 50, speed: 0.56, bite: 6.0, biteInterval: 1.05, crumbs: 165,
    scale: 1.78, radius: 1.0, splat: '#2b2436', cap: 6, boss: true, shielded: true, bossAbility: 'smash',
    desc: 'Boss (Lv.9): Heavy juggernaut that smashes field defenses flat!',
  },
  boss_roach: {
    name: 'Roach King', hp: 45, speed: 1.25, bite: 5.0, biteInterval: 0.9, crumbs: 175,
    scale: 1.62, radius: 0.88, splat: '#542c11', cap: 6, boss: true, bossAbility: 'sprint_regen',
    desc: 'Boss (Lv.10): Sprints in sudden bursts and slowly regenerates HP!',
  },
  boss_firelord: {
    name: 'Fire Warlord', hp: 55, speed: 0.78, bite: 5.8, biteInterval: 0.9, crumbs: 195,
    scale: 1.7, radius: 0.92, splat: '#99220e', cap: 6, boss: true, fireImmune: true, bossAbility: 'spawn_fire',
    desc: 'Boss (Lv.11): Immune to lighter flames and summons Fire Ants!',
  },
  boss_hopper: {
    name: 'Hopper Titan', hp: 58, speed: 0.85, bite: 6.0, biteInterval: 0.95, crumbs: 210,
    scale: 1.72, radius: 0.94, splat: '#4b7a1d', cap: 6, boss: true, leaper: true, bossAbility: 'leap_smash',
    desc: 'Boss (Lv.12): Giant locust that leaps straight over walls and traps!',
  },
  boss_centipede: {
    name: 'Dread Centipede', hp: 68, speed: 0.92, bite: 6.5, biteInterval: 0.9, crumbs: 230,
    scale: 1.75, radius: 0.96, splat: '#6e1911', cap: 6, boss: true, climbImmune: true, bossAbility: 'relentless',
    desc: 'Boss (Lv.13): Climbs over all obstacles and resists slows!',
  },
  boss_hornet: {
    name: 'Hornet Empress', hp: 66, speed: 1.15, bite: 6.2, biteInterval: 0.85, crumbs: 250,
    scale: 1.75, radius: 0.94, splat: '#a64d0a', cap: 6, boss: true, flying: true, bossAbility: 'spawn_hornets',
    desc: 'Boss (Lv.14): Aerial terror that commands Giant Hornets!',
  },
  boss_overlord: {
    name: 'Picnic Overlord', hp: 90, speed: 0.65, bite: 7.5, biteInterval: 0.9, crumbs: 340,
    scale: 1.98, radius: 1.1, splat: '#4a0f26', cap: 4, boss: true, shielded: true, bossAbility: 'overlord',
    desc: 'Boss (Lv.15): Summons elite ants, rallies the swarm & crushes defenses!',
  },
  boss_mantis: {
    name: 'Mantis Blade', hp: 76, speed: 1.05, bite: 6.8, biteInterval: 0.9, crumbs: 280,
    scale: 1.78, radius: 0.95, splat: '#458a29', cap: 4, boss: true, parry: 2, bossAbility: 'dash',
    desc: 'Boss (Lv.16): Parries 2 normal slams and dashes through defenses!',
  },
  boss_scorpion: {
    name: 'Dune Scorpion', hp: 88, speed: 0.72, bite: 7.4, biteInterval: 0.95, crumbs: 310,
    scale: 1.88, radius: 1.02, splat: '#6b3614', cap: 4, boss: true, shielded: true, wallBuster: true, bossAbility: 'spawn_scorpions',
    desc: 'Boss (Lv.17): Armored titan that shreds walls & summons Scorpions!',
  },
  boss_moth: {
    name: 'Lunar Moth', hp: 82, speed: 0.98, bite: 6.5, biteInterval: 0.95, crumbs: 320,
    scale: 1.85, radius: 0.98, splat: '#708fa6', cap: 4, boss: true, flying: true, bossAbility: 'heal_swarm',
    desc: 'Boss (Lv.18): Mystic night flyer that heals all nearby bugs!',
  },
  boss_goliath: {
    name: 'Goliath Titan', hp: 108, speed: 0.58, bite: 8.2, biteInterval: 1.0, crumbs: 370,
    scale: 2.05, radius: 1.15, splat: '#2b1b21', cap: 4, boss: true, shielded: true, bossAbility: 'smash',
    desc: 'Boss (Lv.19): Colossal armored beetle that flattens every wall!',
  },
  boss_emperor: {
    name: 'Picnic Emperor', hp: 135, speed: 0.7, bite: 9.0, biteInterval: 0.85, crumbs: 550,
    scale: 2.15, radius: 1.2, splat: '#660e32', cap: 4, boss: true, shielded: true, bossAbility: 'emperor',
    desc: 'Final Boss (Lv.20): Summons elite raiders, heals & rallies the whole swarm!',
  },
};

export const BUG_TYPES = Object.keys(BUGS);
