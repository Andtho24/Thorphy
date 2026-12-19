/*
 * Malen for den publiserte siden. Brukes både av byggeskriptet
 * (scripts/assemble.mjs) og av siden selv når den lagrer en ny versjon:
 * spillene og spillpoolen ligger som JSON i <script id="thorsno-data">, og koden ligger
 * i <style id="app-css"> og <script id="app-js">.
 */
export const HEAD = `<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Thorsno</title>
<meta name="claude:search" content="Thorsno er spilloggen til Twitch-streameren Thorsno, som spiller historiedrevne spill fra start til slutt og ofte til Platinum. Forsiden viser spillet som spilles nå, et statistikk-dashboard og de siste fullførte og kommende spillene; siden Alle spill har en filtrerbar og sorterbar oversikt med karakterer fra 1 til 10 i fem kategorier, og Topplista rangerer spillene etter totalscore. Troféhylla samler alle Platinum-troféene, og Thorsno Wrapped oppsummerer året i spill. Minispill-siden har en daglig spillquiz med norsk spillhistorie, Gjett coveret, Emoji-gåten, Tidsmaskinen (kom spillet ut før eller etter?) med cover side om side og Blind rangering. Alle ser samme logg, og bare eieren redigerer. Mørkt design med cyan aksenter, som en spilldagbok eller backlog-tracker." />
<meta name="theme-color" content="#0b0f14" />
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='6 24 188 170' width='188' height='170'%3E%3Cpolygon points='16.0,34.0 184.0,34.0 158.0,60.0 42.0,60.0' fill='#c1f6fc'/%3E%3Cpolygon points='184.0,34.0 184.0,86.0 158.0,60.0' fill='#085369'/%3E%3Cpolygon points='184.0,86.0 126.0,86.0 100.0,60.0 158.0,60.0' fill='#072c3a'/%3E%3Cpolygon points='126.0,86.0 126.0,158.0 100.0,158.0 100.0,60.0' fill='#085369'/%3E%3Cpolygon points='126.0,158.0 100.0,184.0 100.0,158.0' fill='#072b38'/%3E%3Cpolygon points='100.0,184.0 74.0,158.0 100.0,158.0' fill='#085b72'/%3E%3Cpolygon points='74.0,158.0 74.0,86.0 100.0,60.0 100.0,158.0' fill='#1ecae6'/%3E%3Cpolygon points='74.0,86.0 16.0,86.0 42.0,60.0 100.0,60.0' fill='#072c3a'/%3E%3Cpolygon points='16.0,86.0 16.0,34.0 42.0,60.0' fill='#1ecae6'/%3E%3Cpolyline points='42,60 100,60 158,60' fill='none' stroke='#e0fdff' stroke-width='1.2' opacity='.55'/%3E%3Cline x1='100' y1='60' x2='100' y2='158' stroke='#e0fdff' stroke-width='1.2' opacity='.35'/%3E%3C/svg%3E" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Russo+One&family=Sora:wght@600;700;800&display=swap" rel="stylesheet" />`;

const LOADING =
  '<p style="margin:0;padding:24px;font:16px/1.5 system-ui,sans-serif;color:#94a3b8;background:#0b0f14;min-height:100vh">Laster Thorsno …</p>';

const SCRIPT_END = '</' + 'script>';

export const dataJson = (games, pool = []) => JSON.stringify({ version: 2, games, pool }).replace(/</g, '\\u003c');

export function pageHtml({ css, js, games, pool = [] }) {
  return `<!DOCTYPE html>
<html lang="nb">
<head>
${HEAD}
<style id="app-css">${css}</style>
</head>
<body>
<div id="root">${LOADING}</div>
<script type="application/json" id="thorsno-data">${dataJson(games, pool)}${SCRIPT_END}
<script type="module" id="app-js">${js}${SCRIPT_END}
</body>
</html>
`;
}
