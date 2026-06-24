import React, { useState } from 'react';
import { Gamepad2, User, AlertCircle, Sparkles } from 'lucide-react';

interface AuthScreenProps {
  onAuthSuccess: (username: string, token: string) => void;
  playerName: string;
  setPlayerName: (name: string) => void;
}

export default function AuthScreen({ onAuthSuccess, playerName, setPlayerName }: AuthScreenProps) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setError('Bitte gib einen Spielernamen ein.');
      return;
    }
    if (playerName.length < 3) {
      setError('Der Name muss mindestens 3 Zeichen lang sein.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: playerName.trim() }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        onAuthSuccess(data.username, data.token);
      } else {
        setError(data.error || 'Etwas ist schiefgelaufen.');
      }
    } catch (err) {
      setError('Verbindung zum Server fehlgeschlagen. Versuche es später erneut.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md w-full glass p-8 rounded-2xl shadow-2xl space-y-6" id="auth-screen">
      <div className="text-center space-y-2">
        <div className="inline-flex items-center justify-center w-14 h-14 bg-cyan-500/10 text-cyan-400 rounded-2xl border border-cyan-500/20">
          <Gamepad2 className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-extrabold text-white tracking-tight neon-text">
          Name wählen
        </h2>
        <p className="text-slate-400 text-xs">
          Wähle einen Nicknamen, um die Online-Multiplayer-Arena zu betreten und Lobbies zu erstellen.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs p-3 rounded-xl flex items-start gap-2 animate-shake">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Username Field */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-300 font-mono uppercase tracking-wider">Spielername / Nickname</label>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500 pointer-events-none">
              <User className="w-4 h-4" />
            </span>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full bg-black/40 border border-white/10 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 text-white placeholder-slate-600 text-sm rounded-xl pl-10 pr-4 py-2.5 outline-none transition-colors font-semibold"
              placeholder="z.B. SlitherMeister"
              disabled={loading}
              maxLength={15}
            />
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-900 font-black py-3 px-4 rounded-xl shadow-lg transition-all transform active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 uppercase tracking-widest text-xs"
        >
          {loading ? (
            <span className="w-5 h-5 border-2 border-slate-400 border-t-slate-900 rounded-full animate-spin" />
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-slate-900" />
              <span>In die Arena eintreten</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}
