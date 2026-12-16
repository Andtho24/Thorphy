import { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileUp } from 'lucide-react';
import { Modal } from './ui';
import { exportBackup, importBackup } from '../lib/storage';

function size(str) {
  const bytes = new Blob([str]).size;
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.ceil(bytes / 1024)} kB`;
}

export default function BackupModal({ games, pool = [], shared, storeImage, onClose, onImport }) {
  const [json, setJson] = useState(null);
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const outRef = useRef(null);

  useEffect(() => {
    let alive = true;
    exportBackup(games, pool).then((s) => alive && setJson(s));
    return () => {
      alive = false;
    };
  }, [games, pool]);

  async function copy() {
    setError('');
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
    } catch {
      outRef.current?.focus();
      outRef.current?.select();
      setError('Nettleseren blokkerte kopiering. Teksten er markert, så trykk Ctrl/Cmd + C.');
    }
  }

  async function readFile(file) {
    try {
      setText(await file.text());
      setError('');
    } catch {
      setError('Kunne ikke lese filen.');
    }
  }

  async function doImport() {
    setError('');
    setBusy(true);
    try {
      await onImport(await importBackup(text, storeImage));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} labelledBy="backup-title" maxWidth="max-w-2xl">
      <div className="border-b border-white/[0.06] px-5 py-5 pr-16 sm:px-7">
        <h2 id="backup-title" className="font-display text-2xl font-bold text-white">
          Sikkerhetskopi
        </h2>
        <p className="mt-1 text-[15px] text-slate-400">
          {shared
            ? 'Last ned hele loggen som JSON, for eksempel for å hoste siden selv senere. Coverbildene blir med.'
            : 'Loggen ligger bare i denne nettleseren. Ta en kopi jevnlig, eller bruk den til å flytte loggen til en annen maskin.'}
        </p>
      </div>

      <div className="space-y-8 px-5 py-6 sm:px-7">
        <section>
          <h3 className="font-semibold text-white">Eksporter</h3>
          <p className="mt-0.5 text-sm text-slate-400">
            {games.length} spill og {pool.length} i spillpoolen, med bilder{json ? ` · ${size(json)}` : ''}
          </p>
          <label htmlFor="backup-out" className="sr-only">
            Backup som JSON
          </label>
          <textarea
            id="backup-out"
            ref={outRef}
            readOnly
            value={json ?? 'Forbereder …'}
            rows={4}
            onFocus={(e) => e.target.select()}
            className="field mt-3 h-auto resize-none py-3 font-mono text-[13px] text-slate-300"
          />
          <button type="button" onClick={copy} disabled={!json} className="btn-primary mt-3">
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Kopiert' : 'Kopier backup'}
          </button>
        </section>

        <section>
          <h3 className="font-semibold text-white">Importer</h3>
          <p className="mt-0.5 text-sm text-slate-400">
            Lim inn en backup eller velg en .json-fil. Importen erstatter dagens logg{shared ? ' for alle som ser siden' : ''}, og du kan angre rett etterpå.
          </p>
          <label htmlFor="backup-in" className="sr-only">
            Lim inn backup
          </label>
          <textarea
            id="backup-in"
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder='{"games": [ … ]}'
            className="field mt-3 h-auto resize-y py-3 font-mono text-[13px]"
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <label htmlFor="backup-file" className="btn-ghost cursor-pointer">
              <FileUp size={16} /> Velg fil
              <input
                id="backup-file"
                type="file"
                accept="application/json,.json,.txt"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) readFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            <button type="button" onClick={doImport} disabled={!text.trim() || busy} className="btn-primary">
              {busy ? 'Importerer …' : 'Importer'}
            </button>
          </div>
        </section>

        {error && (
          <p className="text-sm text-rose-300" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
