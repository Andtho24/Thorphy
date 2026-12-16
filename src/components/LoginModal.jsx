import { useState } from 'react';
import { LogIn } from 'lucide-react';
import { Modal } from './ui';

/** Admin-innlogging mot Supabase (e-post og passord). */
export default function LoginModal({ onClose, onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onLogin(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Kunne ikke logge inn.');
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="login-title" maxWidth="max-w-md">
      <form onSubmit={submit} className="px-5 py-6 sm:px-7">
        <h2 id="login-title" className="pr-12 font-display text-2xl font-bold text-white">
          Admin-innlogging
        </h2>
        <p className="mt-1 text-[15px] text-slate-400">Logg inn med Supabase-brukeren din for å redigere loggen og spillpoolen.</p>
        <div className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="label">
              E-post
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field"
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="label">
              Passord
            </label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
              required
            />
          </div>
        </div>
        {error && (
          <p className="mt-4 text-sm text-rose-300" role="alert">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="btn-ghost">
            Avbryt
          </button>
          <button type="submit" disabled={busy || !email || !password} className="btn-primary">
            <LogIn size={17} /> {busy ? 'Logger inn …' : 'Logg inn'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
