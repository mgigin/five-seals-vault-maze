// The eighteen vault mazes of the Five Seals Vault.
// Every maze hides five brass keys behind five sealed doors on the way
// to its Dawn Door. Seeds are fixed so every run of a maze is the same
// maze; par times and par steps are the marks a clean run is timed
// and counted against.
export const MAZES = [
  { name: 'Gate of First Light', seed: 1103, cols: 21, rows: 13, parTime: 95, parSteps: 150, hue: 0 },
  { name: 'Parchment Court', seed: 2207, cols: 21, rows: 13, parTime: 100, parSteps: 160, hue: 1 },
  { name: 'The Sunken Stair', seed: 3311, cols: 23, rows: 13, parTime: 110, parSteps: 175, hue: 2 },
  { name: 'Vault of Sparrows', seed: 4417, cols: 23, rows: 15, parTime: 120, parSteps: 190, hue: 3 },
  { name: 'Cistern of Bells', seed: 5521, cols: 23, rows: 15, parTime: 125, parSteps: 200, hue: 0 },
  { name: 'The Gilded Hedge', seed: 6637, cols: 25, rows: 15, parTime: 135, parSteps: 215, hue: 1 },
  { name: 'Sealwright Gallery', seed: 7741, cols: 25, rows: 15, parTime: 150, parSteps: 230, hue: 2 },
  { name: 'The Amber Arcade', seed: 8849, cols: 25, rows: 15, parTime: 155, parSteps: 240, hue: 3 },
  { name: 'Roost of the Dawn', seed: 9953, cols: 25, rows: 17, parTime: 165, parSteps: 255, hue: 0 },
  { name: 'The Coral Ledger', seed: 10657, cols: 25, rows: 17, parTime: 170, parSteps: 265, hue: 1 },
  { name: 'Vault of Quiet Rivers', seed: 11761, cols: 27, rows: 17, parTime: 180, parSteps: 280, hue: 2 },
  { name: 'The Ninth Archway', seed: 12863, cols: 27, rows: 17, parTime: 185, parSteps: 290, hue: 3 },
  { name: 'Garden of Seals', seed: 13967, cols: 27, rows: 17, parTime: 195, parSteps: 305, hue: 0 },
  { name: 'The Ivory Switchback', seed: 14071, cols: 27, rows: 17, parTime: 200, parSteps: 315, hue: 1 },
  { name: 'Chamber of Five Suns', seed: 15173, cols: 29, rows: 17, parTime: 210, parSteps: 330, hue: 2 },
  { name: 'The Verdigris Deep', seed: 16279, cols: 29, rows: 17, parTime: 220, parSteps: 345, hue: 3 },
  { name: 'Vault of the Last Key', seed: 17383, cols: 29, rows: 19, parTime: 235, parSteps: 365, hue: 0 },
  { name: 'The Dawn Door Itself', seed: 18487, cols: 31, rows: 19, parTime: 255, parSteps: 395, hue: 1 },
];

export const SEAL_NAMES = ['Seal I', 'Seal II', 'Seal III', 'Seal IV', 'Seal V'];
export const KEY_NAMES = ['Brass Key', 'Coral Key', 'Ivory Key', 'Verdigris Key', 'Sun Key'];
export const KEY_COLORS = ['#d99a26', '#e4572e', '#f4ead5', '#2a9d8f', '#ffb703'];
