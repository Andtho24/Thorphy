import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bot, ChevronDown, ChevronUp, FlaskConical, MessageSquarePlus, UserPlus } from 'lucide-react';
import { seedChat, simulate } from '../lib/chatSim';

/*
 * Testsiden: en bryter øverst som bytter mellom tilstander i testdataene.
 * Finnes bare i bygget med VITE_TESTLAB=1. Testdataene har faste id-er:
 *   ferdig-01 … ferdig-22  fullførte spill (de nyeste får Platinum først)
 *   akt-*                   kandidater til «Spiller nå»
 *   plan-1                  neste i køen
 */

export const TESTLAB = import.meta.env.VITE_TESTLAB === '1';

const ACTIVE = [
  ['akt-gul', 'Gult cover'],
  ['akt-rod', 'Rødt cover'],
  ['akt-svart', 'Nesten svart cover'],
  ['akt-gronn', 'Grønt cover'],
  ['', 'Ingen'],
];
const PLATS = [0, 1, 20];
const NEW_NOW = 'Stoppe spam-botter i Chatten (×-knapper og Spam-bot-knappen)';
const CHATS = ['Tom', 'Noen', 'Full'];
const LINKS = [
  ['#forside', 'Forside'],
  ['#alle-spill', 'Alle spill'],
  ['#topplista', 'Topplista'],
  ['#trofehylla', 'Troféhylla'],
  ['#minispill', 'Minispill'],
];

const KEY = 'thorphy.testlab';
const readOpts = () => {
  try {
    return { plats: 20, active: 'akt-gul', open: true, chat: 'Noen', ...JSON.parse(sessionStorage.getItem(KEY) || '{}') };
  } catch {
    return { plats: 20, active: 'akt-gul', open: true, chat: 'Noen' };
  }
};

export function buildScenario(base, { plats, active }) {
  const done = base
    .filter((g) => g.id.startsWith('ferdig-'))
    .sort((a, b) => (b.completedDate || '').localeCompare(a.completedDate || ''));
  const platIds = new Set(done.slice(0, plats).map((g) => g.id));
  return base.map((g) => {
    if (g.id.startsWith('ferdig-')) {
      const on = platIds.has(g.id);
      return { ...g, platinum: on, trophiesEarned: on ? g.trophiesTotal : g.trophiesEarned };
    }
    if (g.id.startsWith('akt-')) return { ...g, status: g.id === active ? 'playing' : 'backlog', upNext: false };
    if (g.id === 'plan-1') return { ...g, upNext: true };
    return g;
  });
}

function Seg({ value, options, onChange, label }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-amber-200/80">{label}</span>
      <span className="inline-flex rounded-lg bg-black/30 p-0.5 ring-1 ring-inset ring-amber-300/25" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={value === o}
            onClick={() => onChange(o)}
            className={`rounded-md px-2.5 py-1 font-bold tabular-nums transition ${value === o ? 'bg-amber-300 text-black' : 'text-amber-100 hover:bg-white/10'}`}
          >
            {o}
          </button>
        ))}
      </span>
    </span>
  );
}

export default function TestLab({ base, onApply }) {
  const [opts, setOpts] = useState(readOpts);
  const bar = useRef(null);

  useEffect(() => {
    onApply(buildScenario(base, opts));
    try {
      sessionStorage.setItem(KEY, JSON.stringify(opts));
    } catch {
      /* ikke kritisk */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.plats, opts.active]);

  useEffect(() => seedChat(opts.chat), [opts.chat]);

  // Menylinja legger seg rett under bryteren.
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return undefined;
    const set = () => document.documentElement.style.setProperty('--lab-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--lab-h');
    };
  }, []);

  const set = (patch) => setOpts((o) => ({ ...o, ...patch }));

  return (
    <div ref={bar} className="sticky top-0 z-40 border-b border-dashed border-amber-300/40 bg-[#17120a]/95 text-[13px] text-amber-50 backdrop-blur">
      <div className="wrap flex flex-wrap items-center gap-x-4 gap-y-2 py-2 sm:gap-x-5">
        <span className="inline-flex items-center gap-1.5 rounded-md bg-amber-300 px-2 py-1 font-bold uppercase tracking-wider text-black">
          <FlaskConical size={14} /> <span className="hidden sm:inline">Testside</span>
        </span>
        {opts.open && (
          <>
            <Seg label="Platinum" value={opts.plats} options={PLATS} onChange={(plats) => set({ plats })} />
            <label className="inline-flex items-center gap-2">
              <span className="hidden text-amber-200/80 sm:inline">Spiller nå</span>
              <select
                value={opts.active}
                onChange={(e) => set({ active: e.target.value })}
                className="h-8 rounded-lg bg-black/30 px-2 font-semibold text-amber-50 ring-1 ring-inset ring-amber-300/25"
              >
                {ACTIVE.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <Seg label="Chatten" value={opts.chat} options={CHATS} onChange={(chat) => set({ chat })} />
            <span className="inline-flex gap-1.5">
              <button type="button" onClick={() => simulate()} className="inline-flex items-center gap-1 rounded-md bg-black/30 px-2 py-1 font-semibold ring-1 ring-inset ring-amber-300/25 hover:bg-white/10" title="Simuler en melding i chatten">
                <MessageSquarePlus size={14} /> <span className="hidden sm:inline">Melding</span>
              </button>
              <button type="button" onClick={() => simulate({ fresh: true })} className="inline-flex items-center gap-1 rounded-md bg-black/30 px-2 py-1 font-semibold ring-1 ring-inset ring-amber-300/25 hover:bg-white/10" title="Simuler en ny chatter">
                <UserPlus size={14} /> <span className="hidden sm:inline">Ny chatter</span>
              </button>
              <button type="button" onClick={() => simulate({ spam: true })} className="inline-flex items-center gap-1 rounded-md bg-black/30 px-2 py-1 font-semibold ring-1 ring-inset ring-amber-300/25 hover:bg-white/10" title="Simuler en spam-bot">
                <Bot size={14} /> <span className="hidden sm:inline">Spam-bot</span>
              </button>
            </span>
            <span className="hidden flex-wrap items-center gap-x-3 gap-y-1 lg:inline-flex">
              <span className="text-amber-200/80">Gå til</span>
              {LINKS.map(([href, label]) => (
                <a key={href} href={href} className="font-semibold underline-offset-2 hover:underline">
                  {label}
                </a>
              ))}
            </span>
            <span className="hidden text-amber-200/80 md:inline">
              Nytt nå: <b className="text-amber-100">{NEW_NOW}</b>
            </span>
          </>
        )}
        <button
          type="button"
          onClick={() => set({ open: !opts.open })}
          aria-expanded={opts.open}
          aria-label={opts.open ? 'Skjul bryteren' : 'Vis bryteren'}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-amber-200 hover:bg-white/10"
        >
          {opts.open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          <span className="hidden sm:inline">{opts.open ? 'Skjul' : 'Vis bryteren'}</span>
        </button>
      </div>
    </div>
  );
}
