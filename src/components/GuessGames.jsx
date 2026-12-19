import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronRight,
  CircleCheck,
  CircleX,
  Eye,
  Flame,
  ImageUp,
  MessageSquareText,
  RotateCcw,
  Shuffle,
  Smile,
  Trophy,
  ZoomOut,
  ScanSearch,
  Plus,
} from 'lucide-react';
import Cover from './Cover';
import { EMOJI } from '../lib/minigames';
import { allTitles, buildCoverPool, titleKey } from '../lib/pool';
import { hashStr } from '../lib/covers';
import { Chip, Confetti, LETTERS, Panel, ShareButton, dayIndex, isTyping, rng, shuffle, take, todayKey, todayLabel } from './miniShared';

/** Fire svaralternativer: riktig svar og tre andre titler. */
function withOptions(answer, titles, rnd) {
  const others = shuffle(
    titles.filter((t) => titleKey(t) !== titleKey(answer)),
    rnd,
  ).slice(0, 3);
  const options = shuffle([answer, ...others], rnd);
  return { options, answerIndex: options.indexOf(answer) };
}

const square = (points, max) => (points == null || points === 0 ? '🟥' : points >= max * 0.8 ? '🟩' : points >= max * 0.5 ? '🟨' : '🟧');

const resultLabel = (score, max) => {
  const r = score / max;
  if (r >= 0.9) return 'Mesterlig!';
  if (r >= 0.65) return 'Sterkt levert!';
  if (r >= 0.35) return 'Godkjent!';
  return 'Bedre lykke neste gang!';
};

/**
 * Felles motor: et hint blir tydeligere steg for steg, og jo tidligere svaret
 * kommer, jo flere poeng. Med alternativer svarer man A–D. Med fritt gjett
 * skriver chatten svaret, og du trykker «Chatten har svaret» når noen treffer.
 */
function GuessGame({ id, name, icon: Icon, build, steps, nextLabel, stepLabel, freeHint, renderClue }) {
  const modeKey = `thorphy.${id}.fritt`;
  const [round, setRound] = useState(() => ({ kind: 'daily', seed: todayKey() }));
  const set = useMemo(() => build(round), [build, round]);
  const [free, setFree] = useState(() => {
    try {
      return localStorage.getItem(modeKey) === '1';
    } catch {
      return false;
    }
  });
  const [i, setI] = useState(0);
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState('ask'); // ask | right | wrong | shown
  const [picked, setPicked] = useState(null);
  const [results, setResults] = useState([]);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);

  const r = set[i];
  const points = steps - step;
  const score = results.reduce((a, p) => a + (p || 0), 0);
  const max = steps * set.length;
  const revealed = phase !== 'ask';

  const setMode = (v) => {
    setFree(v);
    try {
      localStorage.setItem(modeKey, v ? '1' : '0');
    } catch {
      /* ikke kritisk */
    }
  };
  const reset = (next) => {
    setRound(next);
    setI(0);
    setStep(0);
    setPhase('ask');
    setPicked(null);
    setResults([]);
    setStreak(0);
    setDone(false);
  };
  const more = () => {
    if (phase === 'ask' && step < steps - 1) setStep(step + 1);
  };
  const finish = (ok, k = null) => {
    if (phase !== 'ask') return;
    setPicked(k);
    setPhase(ok ? 'right' : k == null ? 'shown' : 'wrong');
    setResults((x) => [...x, ok ? points : 0]);
    setStreak((s) => (ok ? s + 1 : 0));
  };
  const answer = (k) => finish(k === r.answerIndex, k);
  const next = () => {
    if (i < set.length - 1) {
      setI(i + 1);
      setStep(0);
      setPhase('ask');
      setPicked(null);
    } else setDone(true);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey || done) return;
      const k = LETTERS.indexOf(e.key.toUpperCase());
      if (!free && k >= 0 && phase === 'ask') {
        e.preventDefault();
        answer(k);
      } else if (phase === 'ask' && (e.key === 'ArrowRight' || (e.key === ' ' && e.target.tagName !== 'BUTTON'))) {
        e.preventDefault();
        more();
      } else if (e.key === 'Enter' && revealed && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        next();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const squares = results.map((p) => square(p, steps)).join('');
  const shareText = `Thorsno · ${name}${round.kind === 'daily' ? ` (${todayLabel()})` : ''}\n${score}/${max} poeng ${squares}`;

  if (done) {
    return (
      <Panel className="text-center">
        {score >= max * 0.8 && <Confetti />}
        <p className="font-semibold text-cyan-300">{round.kind === 'daily' ? 'Dagens resultat' : 'Resultat'}</p>
        <p className="rise mt-2 font-display text-8xl font-extrabold tabular-nums text-white">
          {score}
          <span className="text-4xl text-slate-500"> / {max}</span>
        </p>
        <p className="mt-2 text-xl text-slate-200">{resultLabel(score, max)}</p>
        <div className="mt-5 flex justify-center gap-1.5" aria-label={`${score} av ${max} poeng`}>
          {results.map((p, k) => (
            <span
              key={k}
              className={`rise grid h-9 w-9 place-items-center rounded-lg font-display text-sm font-bold ${
                p ? (p >= steps * 0.5 ? 'bg-cyan-400 text-ink-950' : 'bg-cyan-400/40 text-white') : 'bg-rose-400/80 text-ink-950'
              }`}
              style={{ animationDelay: `${0.1 + k * 0.06}s` }}
            >
              {p || 0}
            </span>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-center gap-3">
          <ShareButton text={shareText} />
          <div className="flex flex-wrap justify-center gap-3">
            <button type="button" onClick={() => reset({ kind: 'random', seed: String(Date.now()) })} className="btn-ghost h-11">
              <Shuffle size={17} /> Ny tilfeldig runde
            </button>
            <button type="button" onClick={() => reset({ kind: 'daily', seed: todayKey() })} className="btn-ghost h-11">
              <RotateCcw size={17} /> Dagens runde igjen
            </button>
          </div>
        </div>
      </Panel>
    );
  }

  const tone = phase === 'right' ? 'right' : phase === 'wrong' ? 'wrong' : null;

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-cyan-300">
          {round.kind === 'daily' ? <CalendarDays size={16} /> : <Icon size={16} />}
          {round.kind === 'daily' ? 'Dagens runde' : 'Tilfeldig runde'} · {i + 1} av {set.length}
        </span>
        <span className="flex flex-wrap gap-2">
          <Chip icon={Trophy} label="Poeng" value={score} accent />
          <Chip icon={Flame} label="Rekke" value={streak} />
        </span>
      </div>

      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {set.map((_, k) => (
          <span
            key={k}
            className={`h-2 flex-1 rounded-full transition-colors ${
              k < results.length ? (results[k] ? 'bg-cyan-400' : 'bg-rose-400/80') : k === i ? 'bg-cyan-400/40' : 'bg-white/10'
            }`}
          />
        ))}
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start md:gap-8">
        <div key={`${round.seed}-${i}`} className="rise">
          {renderClue({ round: r, step, revealed, tone })}
        </div>

        <div className="min-w-0">
          {revealed ? (
            <div className="rise" aria-live="polite">
              <p className={`flex items-center gap-2 font-semibold ${phase === 'right' ? 'text-cyan-300' : phase === 'wrong' ? 'text-rose-300' : 'text-slate-300'}`}>
                {phase === 'right' ? <CircleCheck size={20} /> : phase === 'wrong' ? <CircleX size={20} /> : <Eye size={20} />}
                {phase === 'right' ? `Riktig! +${results[results.length - 1]} poeng` : phase === 'wrong' ? 'Feil svar' : 'Ingen fikk det denne gangen'}
              </p>
              <p className="mt-2 font-display text-[clamp(1.8rem,4vw,2.6rem)] font-extrabold leading-tight text-white">{r.answer}</p>
              {phase === 'wrong' && picked != null && <p className="mt-2 text-[15px] text-slate-400">Du valgte «{r.options[picked]}».</p>}
              {r.why && <p className="mt-3 text-[16px] leading-relaxed text-slate-300">{r.why}</p>}
              <button type="button" onClick={next} className="btn-primary mt-6 h-12 px-5">
                {i < set.length - 1 ? 'Neste' : 'Se resultatet'} <ChevronRight size={18} />
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-slate-400">
                  {stepLabel} {step + 1} av {steps}
                </p>
                <p className="font-display text-lg font-bold text-cyan-300">
                  <span key={points} className="pop inline-block tabular-nums">
                    {points}
                  </span>{' '}
                  <span className="text-sm font-semibold text-slate-400">poeng nå</span>
                </p>
              </div>
              <div className="mt-2 flex gap-1" aria-hidden="true">
                {Array.from({ length: steps }, (_, k) => (
                  <span key={k} className={`h-1.5 flex-1 rounded-full ${k <= step ? 'bg-cyan-400' : 'bg-white/10'}`} />
                ))}
              </div>

              {!free ? (
                <div className="mt-5 grid gap-2.5">
                  {r.options.map((opt, k) => (
                    <button
                      key={`${i}-${opt}`}
                      type="button"
                      onClick={() => answer(k)}
                      className="group flex min-h-[56px] items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2 text-left text-[16px] font-medium text-slate-100 ring-1 ring-inset ring-white/10 transition hover:-translate-y-0.5 hover:bg-white/[0.07] hover:ring-cyan-400/50"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.07] font-display font-bold text-slate-200 group-hover:bg-cyan-400/20 group-hover:text-cyan-200">
                        {LETTERS[k]}
                      </span>
                      <span className="min-w-0">{opt}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl bg-ink-950/50 p-4 ring-1 ring-inset ring-white/[0.06]">
                  <p className="flex items-start gap-2.5 text-[16px] text-slate-300">
                    <MessageSquareText size={20} className="mt-0.5 shrink-0 text-cyan-300" /> {freeHint}
                  </p>
                  <button type="button" onClick={() => finish(true)} className="btn-primary mt-4 h-12 w-full">
                    <Check size={18} /> Chatten har svaret (+{points})
                  </button>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2.5">
                <button type="button" onClick={more} disabled={step >= steps - 1} className="btn-ghost h-11 disabled:opacity-40">
                  {nextLabel}
                </button>
                <button type="button" onClick={() => finish(false)} className="btn-ghost h-11">
                  <Eye size={17} /> Avslør svaret
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-5">
        <div className="inline-flex rounded-xl bg-white/[0.04] p-1 ring-1 ring-inset ring-white/[0.08]" role="radiogroup" aria-label="Svarmåte">
          {[
            [false, 'Med alternativer'],
            [true, 'Fritt gjett i chatten'],
          ].map(([v, label]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={free === v}
              onClick={() => setMode(v)}
              className={`rounded-lg px-3 py-1.5 text-[14px] font-semibold transition ${free === v ? 'bg-cyan-400 text-ink-950' : 'text-slate-300 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-slate-500">
          {free ? 'Pil høyre gir neste hint.' : 'Tastene A–D svarer, og pil høyre gir neste hint.'}
        </p>
      </div>
    </Panel>
  );
}

/* ---------- Gjett coveret ---------- */
const ZOOM = [6, 4, 2.7, 1.8, 1.25];
const MIN_COVERS = 4;

function ZoomClue({ round, step, revealed, tone }) {
  return (
    <div
      className={`relative mx-auto aspect-square w-full max-w-[400px] overflow-hidden rounded-3xl bg-ink-900 shadow-[0_30px_70px_-30px_rgba(0,0,0,.95)] ring-2 transition ${
        tone === 'right' ? 'flash-right ring-cyan-400' : tone === 'wrong' ? 'shake ring-rose-400' : 'ring-white/10'
      }`}
    >
      <div
        className="h-full w-full transition-transform duration-700 ease-out motion-reduce:transition-none"
        style={{ transform: `scale(${revealed ? 1 : ZOOM[step]})`, transformOrigin: `${round.fx}% ${round.fy}%` }}
      >
        <Cover cover={round.cover} title={round.answer} eager className="h-full w-full" />
      </div>
      {!revealed && (
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-ink-950/80 px-2.5 py-1 text-[13px] font-semibold text-cyan-200 ring-1 ring-inset ring-cyan-400/30 backdrop-blur">
          <ScanSearch size={14} /> {ZOOM[step].toLocaleString('nb-NO')}×
        </span>
      )}
    </div>
  );
}

export function CoverGuess({ games, pool, editMode, onManagePool }) {
  const covers = useMemo(() => buildCoverPool(games, pool), [games, pool]);
  const titles = useMemo(() => allTitles(games, pool), [games, pool]);

  const build = useMemo(
    () => (round) => {
      const rnd = rng(hashStr(`cover-${round.kind}-${round.seed}`));
      const picked = shuffle(covers, rnd).slice(0, Math.min(5, covers.length));
      return picked.map((c) => ({
        key: c.id,
        answer: c.title,
        cover: c.cover,
        fx: 25 + Math.floor(rnd() * 51),
        fy: 25 + Math.floor(rnd() * 51),
        ...withOptions(c.title, titles, rnd),
      }));
    },
    [covers, titles],
  );

  if (covers.length < MIN_COVERS) {
    return (
      <Panel className="text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-cyan-400/10 text-cyan-300 ring-1 ring-inset ring-cyan-400/30">
          <ImageUp size={28} />
        </span>
        <h2 className="mt-5 font-display text-3xl font-bold text-white">Gjett coveret trenger flere bilder</h2>
        <p className="mx-auto mt-3 max-w-lg text-[17px] text-slate-300">
          Spillet bruker ekte coverbilder fra loggen og spillpoolen. Nå har {covers.length} spill bilde, og det trengs
          minst {MIN_COVERS}.
        </p>
        {editMode ? (
          <button type="button" onClick={onManagePool} className="btn-primary mx-auto mt-6 h-12 px-5">
            <ImageUp size={18} /> Last opp cover i spillpoolen
          </button>
        ) : (
          <p className="mt-6 text-[15px] text-slate-500">Thorsno legger snart inn flere cover.</p>
        )}
      </Panel>
    );
  }

  return (
    <GuessGame
      key={covers.map((c) => c.id).join('|')}
      id="gjettCoveret"
      name="Gjett coveret"
      icon={ZoomOut}
      build={build}
      steps={ZOOM.length}
      stepLabel="Zoomnivå"
      nextLabel={
        <>
          <ZoomOut size={17} /> Zoom ut
        </>
      }
      freeHint="Chatten skriver navnet på spillet. Zoom ut hvis ingen treffer."
      renderClue={(p) => <ZoomClue {...p} />}
    />
  );
}

/* ---------- Emoji-gåten ---------- */
const EMOJI_ORDER = shuffle(EMOJI, rng(hashStr('emoji-v1')));
const EMOJI_TITLES = EMOJI.map((x) => x.a);
const emojiFont = { fontFamily: '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' };

function EmojiClue({ round, step, revealed, tone }) {
  return (
    <div
      className={`rounded-3xl bg-gradient-to-br from-cyan-400/15 via-ink-800 to-ink-850 p-4 ring-2 transition sm:p-6 ${
        tone === 'right' ? 'flash-right ring-cyan-400' : tone === 'wrong' ? 'shake ring-rose-400' : 'ring-white/10'
      }`}
    >
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {round.e.map((em, k) => {
          const shown = revealed || k <= step;
          return shown ? (
            <span
              key={`${k}-on`}
              className="pop grid aspect-square place-items-center rounded-2xl bg-white/[0.06] text-[clamp(3rem,10vw,5rem)] leading-none ring-1 ring-inset ring-white/10"
              style={emojiFont}
            >
              {em}
            </span>
          ) : (
            <span
              key={`${k}-off`}
              className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-white/10 font-display text-4xl font-bold text-slate-600"
            >
              ?
            </span>
          );
        })}
      </div>
    </div>
  );
}

export function EmojiRiddle() {
  const build = useMemo(
    () => (round) => {
      const rnd = rng(hashStr(`emoji-${round.kind}-${round.seed}`));
      const list = round.kind === 'daily' ? take(EMOJI_ORDER, (((dayIndex() * 5) % EMOJI_ORDER.length) + EMOJI_ORDER.length) % EMOJI_ORDER.length, 5) : shuffle(EMOJI, rnd).slice(0, 5);
      return list.map((x) => ({ key: x.a, answer: x.a, why: x.why, e: x.e, ...withOptions(x.a, EMOJI_TITLES, rnd) }));
    },
    [],
  );
  return (
    <GuessGame
      id="emojiGaten"
      name="Emoji-gåten"
      icon={Smile}
      build={build}
      steps={4}
      stepLabel="Emoji"
      nextLabel={
        <>
          <Plus size={17} /> Vis neste emoji
        </>
      }
      freeHint="Chatten skriver navnet på spillet. Vis en emoji til hvis ingen treffer."
      renderClue={(p) => <EmojiClue {...p} />}
    />
  );
}
