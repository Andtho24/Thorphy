import { BookOpen, Gamepad2, Palette, Music, Sparkles } from 'lucide-react';

/* Navn og Twitch-kanal: sjekk at lenken peker til riktig konto */
export const BRAND = 'Thorphy';
export const CHANNEL = {
  name: 'Thorsno',
  twitch: 'https://www.twitch.tv/thorsno',
  twitchLabel: 'twitch.tv/thorsno',
};

export const STATUS_ORDER = ['playing', 'completed', 'planned', 'backlog'];
export const STATUS = {
  playing: { label: 'Spiller nå' },
  completed: { label: 'Fullført' },
  planned: { label: 'Kommende' },
  backlog: { label: 'Ønskeliste' },
};

export const PLATFORMS = [
  { id: 'PS5', short: 'PS5', family: 'ps' },
  { id: 'PS4', short: 'PS4', family: 'ps' },
  { id: 'PC', short: 'PC', family: 'pc' },
  { id: 'Steam Deck', short: 'Deck', family: 'pc' },
  { id: 'Xbox Series X|S', short: 'Xbox', family: 'xbox' },
  { id: 'Switch 2', short: 'Switch 2', family: 'nintendo' },
  { id: 'Switch', short: 'Switch', family: 'nintendo' },
];
export const FAMILY_COLOR = {
  ps: '#5b8cff',
  xbox: '#3ccf6e',
  nintendo: '#ff5c5c',
  pc: '#cbd5e1',
  other: '#94a3b8',
};
export const platformInfo = (id) =>
  PLATFORMS.find((p) => p.id === id) ?? { id, short: id, family: 'other' };

export const GENRES = [
  'Action-Adventure',
  'Action-RPG',
  'RPG',
  'JRPG',
  'Survival Horror',
  'Horror',
  'Sci-Fi',
  'Open World',
  'Soulslike',
  'Stealth',
  'Plattform',
  'Metroidvania',
  'Narrativt eventyr',
  'Interaktivt drama',
  'Puzzle',
  'Strategi',
];

export const STATUS_NOTES = [
  'Jakten på Platinum',
  'Første gjennomspilling',
  'Blind gjennomspilling',
  'New Game+',
  'Rydder opp troféer',
  'DLC-gjennomspilling',
];

/* De fem faste anmeldelseskriteriene */
export const CRITERIA = [
  { key: 'story', label: 'Historie & Karakterer', icon: BookOpen },
  { key: 'gameplay', label: 'Gameplay & Mekanikker', icon: Gamepad2 },
  { key: 'visuals', label: 'Grafikk & Visuell stil', icon: Palette },
  { key: 'audio', label: 'Lyd & Musikk', icon: Music },
  { key: 'immersion', label: 'Innlevelse & Helhetsinntrykk', icon: Sparkles },
];

export const SORTS = [
  { id: 'recent', label: 'Nyeste først' },
  { id: 'score', label: 'Høyest karakter' },
  { id: 'hours', label: 'Flest timer' },
  { id: 'release', label: 'Utgivelsesår' },
  { id: 'title', label: 'Tittel A–Å' },
];
