// levels-campaign.js — the 8-level treasure campaign table.
// Every later level is bigger, more braided (more loops), and guarded by
// more red guards, so difficulty rises for a visible reason each time.

export const CAMPAIGN_LEVELS = [
  { name: 'Gerbang Pasir',        english: 'Sand Gate',       cols: 13, rows: 9,  seed: 1101, braid: 0.10, guards: 1, coins: 14, gems: 3, chests: 1, traps: 3,  portals: 1, needsKey: false, wall: '#00838f', wallDark: '#005662', floorA: '#ffe9a8', floorB: '#ffd98a' },
  { name: 'Koridor Koin',         english: 'Coin Corridor',   cols: 15, rows: 10, seed: 2202, braid: 0.14, guards: 1, coins: 18, gems: 4, chests: 1, traps: 5,  portals: 1, needsKey: true,  wall: '#6a1b9a', wallDark: '#4a148c', floorA: '#ffe9a8', floorB: '#ffcf87' },
  { name: 'Ruang Permata',        english: 'Gem Chamber',     cols: 17, rows: 12, seed: 3303, braid: 0.16, guards: 2, coins: 22, gems: 6, chests: 2, traps: 7,  portals: 1, needsKey: true,  wall: '#00695c', wallDark: '#004d40', floorA: '#fff3c4', floorB: '#ffe082' },
  { name: 'Jembatan Durian',      english: 'Spike Bridge',    cols: 19, rows: 13, seed: 4404, braid: 0.18, guards: 2, coins: 26, gems: 7, chests: 2, traps: 11, portals: 1, needsKey: true,  wall: '#283593', wallDark: '#1a237e', floorA: '#ffe9a8', floorB: '#ffd98a' },
  { name: 'Portal Ungu',          english: 'Violet Portals',  cols: 21, rows: 14, seed: 5505, braid: 0.20, guards: 3, coins: 30, gems: 8, chests: 2, traps: 12, portals: 2, needsKey: true,  wall: '#7b1fa2', wallDark: '#4a148c', floorA: '#fff3c4', floorB: '#ffcf87' },
  { name: 'Benteng Penjaga',      english: 'Guard Fortress',  cols: 23, rows: 15, seed: 6606, braid: 0.22, guards: 3, coins: 34, gems: 9, chests: 3, traps: 15, portals: 2, needsKey: true,  wall: '#ad1457', wallDark: '#880e4f', floorA: '#ffe9a8', floorB: '#ffd98a' },
  { name: 'Brankas Emas',         english: 'The Gold Vault',  cols: 25, rows: 16, seed: 7707, braid: 0.24, guards: 4, coins: 40, gems: 11, chests: 3, traps: 18, portals: 2, needsKey: true,  wall: '#006064', wallDark: '#00363a', floorA: '#fff3c4', floorB: '#ffe082' },
  { name: 'Mahkota Labirin',      english: 'Maze Crown',      cols: 27, rows: 17, seed: 8808, braid: 0.26, guards: 5, coins: 46, gems: 13, chests: 4, traps: 22, portals: 2, needsKey: true,  wall: '#4527a0', wallDark: '#311b92', floorA: '#ffe9a8', floorB: '#ffcf87' },
];

export function campaignLevelCount() {
  return CAMPAIGN_LEVELS.length;
}

export function levelConfigAt(index) {
  const clamped = Math.max(0, Math.min(CAMPAIGN_LEVELS.length - 1, index));
  return CAMPAIGN_LEVELS[clamped];
}

export function levelTitle(index) {
  const cfg = levelConfigAt(index);
  return `Level ${index + 1} · ${cfg.name} (${cfg.english})`;
}
