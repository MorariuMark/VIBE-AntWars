export const UPGRADES = [
  { id: 'radius', name: 'Big Thumb', icon: '👍', desc: '+8% crush area per level (smaller base thumb)', costs: [30, 50, 75, 110, 150, 200, 260, 330, 420, 540] },
  { id: 'speed', name: 'Quick Thumb', icon: '⚡', desc: 'Faster slam recovery per level', costs: [35, 55, 85, 120, 165, 220, 285, 360, 450, 580] },
  { id: 'power', name: 'Heavy Press', icon: '💪', desc: '+0.22 slam damage per level', costs: [45, 75, 115, 165, 225, 300, 390, 500, 630, 780] },
  { id: 'shock', name: 'Shockwave', icon: '💥', desc: 'Stun & push nearby bugs on slam', costs: [40, 65, 95, 135, 185, 245, 320, 410, 520, 650] },
  { id: 'sticky', name: 'Sticky Frosting', icon: '🍯', desc: 'Bugs eat the donut 4% slower per level', costs: [35, 60, 90, 130, 180, 240, 310, 395, 500, 620] },
  { id: 'donut', name: 'Fresh Donut', icon: '🍩', desc: '+8 max donut HP per level', costs: [30, 50, 80, 115, 160, 215, 280, 360, 460, 580] },
  { id: 'magnet', name: 'Crumb Magnet', icon: '🧲', desc: '+6% crumbs earned per level', costs: [35, 60, 95, 140, 195, 260, 340, 435, 550, 690] },
  { id: 'donut_tap', name: 'Donut Tap', icon: '🪙', desc: '+1 coin per donut tap per level', costs: [40, 75, 120, 180, 255, 345, 450, 575, 720, 890] },
];

export const SPELL_UPGRADES = [
  { id: 'sp_mega', name: 'Mega Slam+', icon: '⭐', desc: '+Radius & damage for Mega Slam', costs: [45, 80, 125, 180, 250, 335, 440, 560] },
  { id: 'sp_freeze', name: 'Deep Freeze', icon: '🧊', desc: '+0.5s Freeze duration per level', costs: [45, 80, 125, 180, 250, 335, 440, 560] },
  { id: 'sp_decoy', name: 'Sweet Lure', icon: '🍬', desc: '+1.0s Sugar Decoy duration & wider lure', costs: [40, 70, 110, 160, 225, 305, 400, 520] },
  { id: 'sp_rapid', name: 'Turbo Tap', icon: '⚡', desc: '+0.7s Rapid Fire duration per level', costs: [45, 80, 125, 180, 250, 335, 440, 560] },
  { id: 'sp_fire', name: 'Napalm Lighter', icon: '🔥', desc: 'Wider flame splash, longer spray & higher burn DPS', costs: [55, 95, 145, 210, 290, 385, 500, 640] },
  { id: 'sp_lemon', name: 'Sour Squeeze', icon: '🍋', desc: 'Stronger poison DPS, slower bugs & longer acid pools', costs: [55, 95, 145, 210, 290, 385, 500, 640] },
  { id: 'sp_blade', name: 'Razor Fan', icon: '🌀', desc: 'Wider spinning blade, longer spin & more shred DPS', costs: [60, 105, 160, 230, 315, 420, 540, 680] },
  { id: 'sp_rain', name: 'Monsoon Cloud', icon: '🌧️', desc: 'More puddles, longer storm & faster drowning', costs: [50, 90, 140, 200, 275, 365, 475, 610] },
  { id: 'sp_zap', name: 'Tesla Zapper', icon: '🔌', desc: '+Zapper range, duration & lightning damage', costs: [55, 95, 145, 210, 290, 385, 500, 640] },
  { id: 'sp_salt', name: 'Coarse Salt', icon: '🧂', desc: 'Wider salt barrier trail & higher dehydration DPS', costs: [50, 90, 140, 200, 275, 365, 475, 610] },
  { id: 'sp_vacuum', name: 'Turbo Vacuum', icon: '🌪️', desc: 'Stronger suction pull, wider cone & faster shred', costs: [60, 105, 160, 230, 315, 420, 540, 680] },
  { id: 'sp_dome', name: 'Reinforced Dome', icon: '🛡️', desc: '+1.0s protective Glass Dome duration per level', costs: [55, 95, 145, 210, 290, 385, 500, 640] },
];

export const POWERUPS = {
  mega: { name: 'Mega Slam', short: 'Mega', icon: '⭐', key: '1', color: '#ffb300', desc: 'Next slam is a giant area smash' },
  freeze: { name: 'Freeze', short: 'Freeze', icon: '🧊', key: '2', color: '#5bd6ff', desc: 'Freeze all bugs solid' },
  decoy: { name: 'Sugar Decoy', short: 'Sugar', icon: '🍬', key: '3', color: '#ff77bb', desc: 'Lure bugs away to a sugar cube' },
  rapid: { name: 'Rapid Fire', short: 'Rapid', icon: '⚡', key: '4', color: '#ff9233', desc: 'Ultra-fast slam cooldown' },
  fire: { name: 'Lighter Spray', short: 'Lighter', icon: '🔥', key: '5', color: '#ff5226', desc: 'Spray continuous fire, charring bugs to ash' },
  lemon: { name: 'Lemon Squeeze', short: 'Lemon', icon: '🍋', key: '6', color: '#b7eb34', desc: 'Pour slowing acid trails & poison direct targets' },
  blade: { name: 'Spin Blade', short: 'Blade', icon: '🌀', key: '7', color: '#b8d4e8', desc: 'Ground-level spinning fan shreds & knocks bugs' },
  rain: { name: 'Picnic Rain', short: 'Rain', icon: '🌧️', key: '8', color: '#47a8ff', desc: 'Rain forms puddles that trap & drown slow bugs' },
  zap: { name: 'Bug Zapper', short: 'Zapper', icon: '🔌', key: '9', color: '#40d4ff', desc: 'Places a coil that zaps nearby & flying bugs' },
  salt: { name: 'Salt Shaker', short: 'Salt', icon: '🧂', key: '0', color: '#eef5ff', desc: 'Shakes salt trails that burn & repel crawlers' },
  vacuum: { name: 'Mini Vacuum', short: 'Vacuum', icon: '🌪️', key: 'Q', color: '#a882ff', desc: 'Pulls bugs inward & sucks up weak insects' },
  dome: { name: 'Glass Dome', short: 'Dome', icon: '🛡️', key: 'E', color: '#9ef0ff', desc: 'Shields the donut completely & bounces bugs back' },
};
export const POWERUP_TYPES = Object.keys(POWERUPS);

export const DEFENSES = {
  stick: {
    name: 'Twig Wall', icon: '🚧', cost: 25, hp: 28, decay: 0.22, radius: 0.72,
    desc: 'Blocks ground bugs until chewed through.',
  },
  rock: {
    name: 'Pebble Mound', icon: '⛰️', cost: 35, hp: 36, decay: 0.16, radius: 0.78,
    desc: 'Forces bugs to climb slowly over it, stretching their walk.',
  },
  sugar_trap: {
    name: 'Sugar Bait', icon: '🧁', cost: 30, hp: 22, decay: 0.28, radius: 0.65,
    desc: 'Lures nearby bugs away from the donut while they chew it.',
  },
  acid_trap: {
    name: 'Lemon Puddle', icon: '🧪', cost: 40, hp: 26, decay: 0.32, radius: 0.95,
    desc: 'Slows & poisons bugs, or forces them to detour around it.',
  },
  honey_trap: {
    name: 'Honey Jar', icon: '🍯', cost: 48, hp: 24, decay: 0.22, radius: 0.68,
    desc: 'Blocks bugs & bursts on break, stunning everyone nearby.',
  },
};
export const DEFENSE_TYPES = Object.keys(DEFENSES);

export function healCost(level = 1) {
  const lv = typeof level === 'number' ? level : 6;
  return Math.round(35 + lv * 22);
}

// Derive gameplay stats from upgrade levels (10 incremental levels, ~20% tamer cap & smaller base thumb)
export function computeStats(up = {}) {
  const l = (id) => up[id] || 0;
  return {
    radius: 0.72 + 0.056 * l('radius'),
    cooldown: Math.max(0.22, 0.48 - 0.026 * l('speed')),
    damage: 1 + 0.22 * l('power'),
    shockRange: l('shock') > 0 ? 0.65 + 0.11 * l('shock') : 0,
    shockStun: 0.3 + 0.095 * l('shock'),
    eatMult: 1 - 0.04 * l('sticky'),
    donutHP: 100 + 8 * l('donut'),
    crumbMult: 1 + 0.06 * l('magnet'),
    donutTapCoins: 1 + l('donut_tap'),
    spells: {
      megaRadiusMul: 2.35 + 0.1 * l('sp_mega'),
      megaDmgMul: 4.5 + 0.45 * l('sp_mega'),
      freezeDur: 3.4 + 0.45 * l('sp_freeze'),
      decoyDur: 6.0 + 0.9 * l('sp_decoy'),
      decoyRange: 6.5 + 0.85 * l('sp_decoy'),
      rapidDur: 5.0 + 0.65 * l('sp_rapid'),
      fireDur: 4.2 + 0.45 * l('sp_fire'),
      fireRadius: 1.35 + 0.12 * l('sp_fire'),
      fireDps: 3.4 + 0.5 * l('sp_fire'),
      lemonDur: 4.5 + 0.45 * l('sp_lemon'),
      lemonRadius: 0.52 + 0.08 * l('sp_lemon'),
      lemonPoolLife: 6.5 + 0.75 * l('sp_lemon'),
      lemonDps: 1.15 + 0.22 * l('sp_lemon'),
      lemonSlow: Math.max(0.32, 0.56 - 0.03 * l('sp_lemon')),
      bladeDur: 4.6 + 0.45 * l('sp_blade'),
      bladeRadius: 1.45 + 0.12 * l('sp_blade'),
      bladeDps: 4.0 + 0.55 * l('sp_blade'),
      rainDur: 4.2 + 0.4 * l('sp_rain'),
      rainPuddles: 5 + Math.floor(l('sp_rain') * 0.75),
      rainPuddleLife: 7.5 + 0.75 * l('sp_rain'),
      rainDrownTime: Math.max(1.5, 3.0 - 0.18 * l('sp_rain')),
      zapDur: 8.5 + 1.0 * l('sp_zap'),
      zapRange: 3.8 + 0.35 * l('sp_zap'),
      zapDmg: 1.45 + 0.28 * l('sp_zap'),
      saltDur: 4.4 + 0.45 * l('sp_salt'),
      saltRadius: 0.6 + 0.07 * l('sp_salt'),
      saltLife: 8.0 + 0.8 * l('sp_salt'),
      saltDps: 1.5 + 0.28 * l('sp_salt'),
      vacuumDur: 4.2 + 0.45 * l('sp_vacuum'),
      vacuumRadius: 1.9 + 0.14 * l('sp_vacuum'),
      vacuumDps: 2.6 + 0.42 * l('sp_vacuum'),
      vacuumPull: 4.8 + 0.55 * l('sp_vacuum'),
      domeDur: 5.5 + 0.9 * l('sp_dome'),
    },
  };
}
