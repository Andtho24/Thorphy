/*
 * Setter sammen dist/index.html: én selvstendig fil med CSS, JS og
 * startdata (eksempelspillene) innebygd. Kjøres etter `vite build`.
 *
 *   SEED_FILE=backup.json npm run build   → bruk en backup som startdata
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pageHtml } from '../src/lib/template.js';
import { SAMPLE_GAMES } from '../src/lib/sampleGames.js';

const dir = 'dist/assets';
const files = readdirSync(dir);
const jsFile = files.find((f) => f.endsWith('.js'));
const cssFile = files.find((f) => f.endsWith('.css'));
if (!jsFile || !cssFile) throw new Error('Fant ikke bygget JS/CSS i dist/assets');

// Gjør koden trygg å legge direkte i en <script>-blokk.
const js = readFileSync(`${dir}/${jsFile}`, 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = readFileSync(`${dir}/${cssFile}`, 'utf8');
const seed = process.env.SEED_FILE ? JSON.parse(readFileSync(process.env.SEED_FILE, 'utf8')) : null;
const games = seed ? seed.games : SAMPLE_GAMES;
const pool = seed?.pool ?? [];

writeFileSync('dist/index.html', pageHtml({ css, js, games, pool }));
console.log(`dist/index.html skrevet (${games.length} spill, ${pool.length} i spillpoolen, ${Math.round((js.length + css.length) / 1024)} kB kode)`);
