import { Database, Download, LogIn, LogOut, Radio, RotateCcw } from 'lucide-react';
import { BrandMark, NAV } from './Header';
import { CHANNEL } from '../lib/constants';

export default function Footer({ mode, editMode, canEdit, email, storageOk, onBackup, onReset, onDownload, onLeaveAdmin, onLogin, onLogout }) {
  let note = null;
  if (editMode && mode === 'claude') {
    note =
      'Loggen er delt: alle som åpner siden ser den samme, og bare du kan redigere. Hver lagring publiseres som en ny versjon av siden.';
  } else if (mode === 'supabase' && editMode) {
    note = `Logget inn som admin${email ? ` (${email})` : ''}. Endringene lagres i Supabase, og alle ser dem med en gang.`;
  } else if (mode === 'static' && editMode) {
    note =
      'Admin-modus: endringene dine lagres i denne nettleseren til du laster ned games.json og laster den opp i GitHub-repoet. Seerne ser bare det som ligger i repoet.';
  } else if (mode === 'local') {
    note = storageOk
      ? 'Spillene lagres i denne nettleseren (localStorage, og IndexedDB for opplastede cover).'
      : 'Nettleseren tillater ikke lagring her, så endringer forsvinner når siden lastes på nytt. Bruk Sikkerhetskopi for å ta vare på dem.';
  }

  return (
    <footer className="border-t border-white/[0.06] bg-ink-950">
      <div className="wrap grid gap-8 py-10 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div>
          <BrandMark />
          <p className="mt-3 max-w-md text-[15px] text-slate-400">
            {CHANNEL.name} spiller historiedrevne spill fra start til slutt, ofte helt til Platinum.
          </p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            <a href={CHANNEL.twitch} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-slate-300 hover:text-cyan-300">
              <Radio size={16} /> {CHANNEL.twitchLabel}
            </a>
            {NAV.map((n) => (
              <a key={n.id} href={n.href} className="text-slate-400 hover:text-white">
                {n.label}
              </a>
            ))}
          </div>
        </div>

        {editMode && (
          <div className="flex flex-wrap gap-2 md:justify-end">
            {(mode === 'static' || mode === 'local') && (
              <button type="button" onClick={onDownload} className="btn-ghost">
                <Download size={16} /> Last ned games.json
              </button>
            )}
            <button type="button" onClick={onBackup} className="btn-ghost">
              <Database size={16} /> Sikkerhetskopi
            </button>
            {mode === 'static' && (
              <button type="button" onClick={onLeaveAdmin} className="btn-ghost">
                <LogOut size={16} /> Avslutt admin-modus
              </button>
            )}
            {mode === 'supabase' && (
              <button type="button" onClick={onLogout} className="btn-ghost">
                <LogOut size={16} /> Logg ut
              </button>
            )}
            {mode === 'local' && (
              <button type="button" onClick={onReset} className="btn-ghost">
                <RotateCcw size={16} /> Tilbakestill eksempeldata
              </button>
            )}
          </div>
        )}

        {mode === 'supabase' && !canEdit && (
          <div className="md:justify-self-end">
            <button type="button" onClick={onLogin} className="inline-flex h-10 items-center gap-2 rounded-lg px-2 text-sm text-slate-500 hover:text-slate-300">
              <LogIn size={15} /> Admin-innlogging
            </button>
          </div>
        )}

        {note && <p className="text-[13px] text-slate-500 md:col-span-2">{note}</p>}
      </div>
    </footer>
  );
}
