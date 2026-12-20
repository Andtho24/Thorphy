/*
 * Sjekker et skrevet svar mot riktig spilltittel, med litt slingringsmonn:
 * store/små bokstaver, ™/®, tegnsetting, «The», romertall (II = 2), «&»/«og»,
 * utgaveord (Remastered, Definitive Edition …), og en liten skrivefeil eller to.
 * Undertittel etter «:» eller « - » kan sløyfes («Uncharted 4» godtas for
 * «Uncharted 4: A Thief's End»), men bare serienavnet («Uncharted») godtas ikke.
 */
const ROMAN = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10', xi: '11', xii: '12', xiii: '13', xiv: '14', xv: '15', xvi: '16' };
const DROP = new Set(['the', 'a', 'an']);
const EDITION = /\b(remastered|remaster|remake|definitive|deluxe|complete|ultimate|legendary|special|anniversary|enhanced|director'?s|directors|cut|game of the year|goty|edition|hd|collection)\b/g;

export function normGuess(s) {
  const t = String(s ?? '')
    .toLowerCase()
    .replace(/[™®©]/g, '')
    .replace(/&/g, ' and ')
    .replace(/\bog\b/g, ' and ')
    .replace(EDITION, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return t
    .split(/\s+/)
    .filter((w) => w && !DROP.has(w))
    .map((w) => ROMAN[w] ?? w)
    .join(' ');
}

function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

const allowed = (len) => (len <= 4 ? 0 : len <= 9 ? 1 : 2);
const nums = (s) => (s.match(/\d+/g) || []).join(' ');
// Tall må stemme helt (Red Dead Redemption ≠ Red Dead Redemption 2); ellers tåles små skrivefeil.
const close = (g, t) => Boolean(t) && nums(g) === nums(t) && lev(g, t) <= allowed(t.length);

/** Varianter av tittelen som godtas: hele tittelen og hoveddelen før undertittelen. */
export function acceptedForms(title) {
  const forms = new Set([normGuess(title)]);
  const main = String(title).split(/\s*[:–—]\s*|\s+-\s+/)[0];
  const m = normGuess(main);
  // Hoveddelen godtas bare hvis den skiller seg ut (har tall eller er minst to ord / 6 tegn).
  if (m && (/\d/.test(m) || m.split(' ').length >= 2 || m.length >= 6)) forms.add(m);
  forms.delete('');
  return [...forms];
}

/** true hvis gjetningen er riktig svar. */
export function isRightGuess(guess, title) {
  const g = normGuess(guess);
  if (g.length < 2) return false;
  return acceptedForms(title).some((f) => close(g, f));
}
