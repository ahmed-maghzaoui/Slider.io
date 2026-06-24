import React, { useState } from 'react';
import { Lobby, ChatMessage } from '../types';
import { Plus, Users, Hash, Shield, Send, Check, Play, LogOut, MessageSquare, Copy, Wifi } from 'lucide-react';

interface LobbyScreenProps {
  lobbies: Lobby[];
  currentLobby: Lobby | null;
  lobbyChat: ChatMessage[];
  myId: string;
  onCreateLobby: (name: string, isPrivate: boolean) => void;
  onJoinLobby: (lobbyId: string) => void;
  onLeaveLobby: () => void;
  onToggleReady: () => void;
  onStartGame: () => void;
  onSendChat: (text: string) => void;
  onJoinByCode: (code: string) => void;
  onGameModeChange?: (mode: 'private' | 'public') => void;
}

export default function LobbyScreen({
  lobbies,
  currentLobby,
  lobbyChat,
  myId,
  onCreateLobby,
  onJoinLobby,
  onLeaveLobby,
  onToggleReady,
  onStartGame,
  onSendChat,
  onJoinByCode,
  onGameModeChange
}: LobbyScreenProps) {
  const [newLobbyName, setNewLobbyName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [codeToJoin, setCodeToJoin] = useState('');
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLobbyName.trim()) return;
    onCreateLobby(newLobbyName.trim(), isPrivate);
    setNewLobbyName('');
    setIsPrivate(false);
  };

  const handleJoinByCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeToJoin.trim()) return;
    onJoinByCode(codeToJoin.trim().toUpperCase());
    setCodeToJoin('');
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText.trim());
    setChatText('');
  };

  const copyCode = () => {
    if (!currentLobby) return;
    navigator.clipboard.writeText(currentLobby.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 1. Inside a Lobby
  if (currentLobby) {
    const isOwner = currentLobby.ownerId === myId;
    const myLobbyPlayer = currentLobby.players.find((p) => p.id === myId);
    const allReady = currentLobby.players.every((p) => p.isReady || p.id === currentLobby.ownerId);

    return (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full max-w-5xl" id="lobby-active-view">
        {/* Left column: Lobby Status and Players */}
        <div className="lg:col-span-2 glass rounded-2xl p-6 flex flex-col justify-between shadow-xl space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono tracking-widest text-cyan-400 font-bold">Spiel-Lobby</span>
                <h3 className="text-xl font-bold text-white neon-text">{currentLobby.name}</h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={onLeaveLobby}
                  className="flex items-center gap-2 text-xs font-semibold text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-600 border border-rose-500/20 px-3 py-2 rounded-xl transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Verlassen
                </button>
              </div>
            </div>

            {/* Invitation Code */}
            <div className="bg-black/40 rounded-xl p-4 border border-white/10 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-xs text-slate-400">Freund einladen: Teile diesen Lobby-Code</p>
                <p className="text-lg font-bold font-mono text-cyan-400 tracking-widest">{currentLobby.id}</p>
              </div>
              <button
                onClick={copyCode}
                className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-white glass hover:bg-white/10 border border-white/10 px-3 py-2 rounded-lg transition cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-cyan-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Kopiert!' : 'Kopieren'}
              </button>
            </div>

            {/* Game Mode Selection (For Host) */}
            {isOwner && (
              <div className="space-y-2">
                <p className="text-[10px] uppercase font-mono tracking-widest text-slate-500 font-bold">Spiel-Modus wählen</p>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => onGameModeChange?.('private')}
                    className={`flex flex-col items-center gap-1 p-3 rounded-xl border transition-all cursor-pointer ${
                      currentLobby.isPrivate 
                        ? 'bg-indigo-500/20 border-indigo-500/50 text-white' 
                        : 'bg-black/20 border-white/5 text-slate-500'
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Freunde Runde (Private)</span>
                  </button>
                  <button
                    onClick={() => onGameModeChange?.('public')}
                    className={`flex flex-col items-center gap-1 p-3 rounded-xl border transition-all cursor-pointer ${
                      !currentLobby.isPrivate 
                        ? 'bg-cyan-500/20 border-cyan-500/50 text-white' 
                        : 'bg-black/20 border-white/5 text-slate-500'
                    }`}
                  >
                    <Wifi className="w-4 h-4" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">Öffentliche Runde</span>
                  </button>
                </div>
              </div>
            )}

            {/* Players List */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 font-mono flex items-center gap-1.5 uppercase tracking-wider">
                <Users className="w-4 h-4 text-cyan-400 animate-pulse" />
                Mitglieder ({currentLobby.players.length}/{currentLobby.maxPlayers})
              </p>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {currentLobby.players.map((p) => {
                  const isPlayerOwner = p.id === currentLobby.ownerId;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between bg-black/20 border border-white/5 px-4 py-3 rounded-xl"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-cyan-450 shadow-sm shadow-cyan-400" />
                        <span className="text-sm font-semibold text-white">
                          {p.name} {p.id === myId && ' (Du)'}
                        </span>
                        {isPlayerOwner && (
                          <span className="bg-cyan-400/20 text-cyan-400 text-[10px] font-bold font-mono px-2 py-0.5 rounded-md border border-cyan-400/30 flex items-center gap-1">
                            <Shield className="w-3 h-3" />
                            Host
                          </span>
                        )}
                      </div>

                      <div>
                        {isPlayerOwner ? (
                          <span className="text-xs text-cyan-400 font-mono font-bold uppercase tracking-wider">Verwalter</span>
                        ) : p.isReady ? (
                          <span className="bg-cyan-500/10 text-cyan-400 text-xs font-mono font-bold px-2.5 py-1 rounded-lg border border-cyan-500/20 flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            Bereit
                          </span>
                        ) : (
                          <span className="bg-black/35 text-slate-500 text-xs font-mono px-2.5 py-1 rounded-lg border border-white/5">
                            Wartet
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Start and Ready controls */}
          <div className="pt-4 border-t border-white/10 flex gap-4">
            {!isOwner && (
              <button
                onClick={onToggleReady}
                className={`flex-1 py-3 px-5 rounded-xl font-bold font-mono transition-all transform active:scale-95 cursor-pointer border text-center uppercase tracking-widest text-xs ${
                  myLobbyPlayer?.isReady
                    ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                    : 'bg-cyan-500 text-slate-900 border-cyan-400 hover:bg-cyan-400 neon-border'
                }`}
              >
                {myLobbyPlayer?.isReady ? 'Bereit aufheben' : 'Als Bereit markieren'}
              </button>
            )}

            {isOwner && (
              <button
                onClick={onStartGame}
                disabled={!allReady || currentLobby.players.length < 2}
                className="flex-1 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-900 font-black py-3 px-5 rounded-xl transition-all transform active:scale-95 cursor-pointer shadow-lg neon-border flex items-center justify-center gap-2 uppercase tracking-widest text-xs"
              >
                <Play className="w-4 h-4 fill-slate-900 text-slate-900" />
                <span>Spiel starten</span>
              </button>
            )}
          </div>
          {isOwner && currentLobby.players.length < 2 && (
            <p className="text-[10px] text-center text-slate-500 italic mt-1 font-mono uppercase tracking-wider">
              Warte auf mindestens einen weiteren Spieler, um das Spiel zu starten.
            </p>
          )}
        </div>

        {/* Right column: Real-time Lobby Chat */}
        <div className="glass rounded-2xl p-4 h-[420px] flex flex-col justify-between shadow-xl">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
            <MessageSquare className="w-4 h-4 text-cyan-400" />
            <h4 className="text-sm font-bold text-slate-200">Lobby Chat</h4>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 font-sans text-xs">
            {lobbyChat.map((msg) => (
              <div key={msg.id} className="space-y-0.5">
                {msg.isSystem ? (
                  <div className="text-center text-slate-400 italic py-1 border-y border-white/5 bg-black/20 text-[10px] font-mono rounded">
                    {msg.text}
                  </div>
                ) : (
                  <div className="flex flex-col bg-black/20 p-2 rounded-xl border border-white/5">
                    <span className="font-bold text-cyan-400 font-mono text-[10px]">{msg.senderName}</span>
                    <span className="text-slate-200 leading-relaxed break-words mt-0.5">{msg.text}</span>
                  </div>
                )}
              </div>
            ))}
            {lobbyChat.length === 0 && (
              <div className="text-center text-slate-500 italic py-10 font-mono">Keine Nachrichten. Schreib etwas!</div>
            )}
          </div>

          <form onSubmit={handleSendChatSubmit} className="flex gap-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              className="flex-1 bg-black/40 border border-white/10 text-xs text-white placeholder-slate-600 rounded-lg px-3 py-2 outline-none focus:border-cyan-400 transition-colors"
              placeholder="Schreibe eine Nachricht..."
            />
            <button
              type="submit"
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-900 p-2 rounded-lg transition active:scale-95 cursor-pointer font-bold"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. Out of a Lobby: Lobby Selection List / Creation
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-5xl" id="lobby-browsing-view">
      {/* List of Active Lobbies */}
      <div className="glass rounded-2xl p-6 flex flex-col justify-between shadow-xl space-y-4">
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-cyan-400" />
              <h3 className="text-lg font-bold text-white uppercase tracking-wider">Öffentliche Lobbies</h3>
            </div>
            <span className="bg-cyan-500/15 text-cyan-400 text-xs px-2.5 py-1 rounded-lg border border-cyan-500/20 font-bold font-mono uppercase tracking-wider">
              {lobbies.filter((l) => !l.isPrivate).length} Aktiv
            </span>
          </div>

          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {lobbies
              .filter((l) => !l.isPrivate && l.status === 'waiting')
              .map((lobby) => (
                <div
                  key={lobby.id}
                  className="flex items-center justify-between bg-black/30 border border-white/10 hover:border-cyan-500/50 p-4 rounded-xl transition shadow-sm"
                >
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-white leading-tight">{lobby.name}</p>
                    <p className="text-[11px] text-slate-400 font-mono">
                      Host: {lobby.ownerName} • {lobby.players.length}/{lobby.maxPlayers} Spieler
                    </p>
                  </div>
                  <button
                    onClick={() => onJoinLobby(lobby.id)}
                    className="bg-cyan-500 hover:bg-cyan-400 text-slate-900 text-xs font-black py-2 px-4 rounded-lg transition active:scale-95 cursor-pointer uppercase tracking-wider"
                  >
                    Beitreten
                  </button>
                </div>
              ))}

            {lobbies.filter((l) => !l.isPrivate && l.status === 'waiting').length === 0 && (
              <div className="text-center py-12 text-slate-500 italic space-y-2">
                <p className="text-sm font-mono">Aktuell keine öffentlichen Lobbies verfügbar.</p>
                <p className="text-xs">Gründe eine eigene oder lade einen Freund mit einem Code ein!</p>
              </div>
            )}
          </div>
        </div>

        {/* Join by custom Room code (Invitation code) */}
        <div className="pt-4 border-t border-white/10">
          <form onSubmit={handleJoinByCodeSubmit} className="space-y-2">
            <label className="text-xs font-bold text-slate-300 font-mono flex items-center gap-1.5 uppercase tracking-wider">
              <Hash className="w-4 h-4 text-cyan-400" />
              Lobby-Code eingeben (z.B. XJ2K9)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={codeToJoin}
                onChange={(e) => setCodeToJoin(e.target.value)}
                className="flex-1 bg-black/40 border border-white/10 text-sm text-white placeholder-slate-600 rounded-xl px-4 py-2.5 outline-none focus:border-cyan-400 tracking-wider font-bold font-mono uppercase"
                placeholder="CODE HIER"
              />
              <button
                type="submit"
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-black px-5 py-2.5 rounded-xl transition shadow-md active:scale-95 cursor-pointer font-mono text-sm uppercase tracking-wider"
              >
                Beitreten
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Create Lobby Form */}
      <div className="glass rounded-2xl p-6 shadow-xl flex flex-col justify-between">
        <form onSubmit={handleCreate} className="space-y-6">
          <div className="border-b border-white/10 pb-3 flex items-center gap-2">
            <Plus className="w-5 h-5 text-cyan-400" />
            <h3 className="text-lg font-bold text-white uppercase tracking-wider">Neue Lobby gründen</h3>
          </div>

          {/* Lobby Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 font-mono uppercase tracking-wider">Lobby Name</label>
            <input
              type="text"
              value={newLobbyName}
              onChange={(e) => setNewLobbyName(e.target.value)}
              className="w-full bg-black/40 border border-white/10 focus:border-cyan-400 text-white placeholder-slate-600 text-sm rounded-xl px-4 py-3 outline-none transition"
              placeholder="z.B. Die Schlangengrube"
              maxLength={20}
              required
            />
          </div>

          {/* Lobby Visibility */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-slate-300 font-mono block uppercase tracking-wider">Sichtbarkeit</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`py-3 px-4 rounded-xl border text-xs font-bold font-mono transition flex flex-col items-center gap-1 cursor-pointer uppercase tracking-wider ${
                  !isPrivate
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-white shadow-[0_0_15px_rgba(34,211,238,0.15)]'
                    : 'bg-black/30 border-white/5 text-slate-400 hover:border-white/10'
                }`}
              >
                <Users className="w-4 h-4" />
                Öffentlich
              </button>

              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`py-3 px-4 rounded-xl border text-xs font-bold font-mono transition flex flex-col items-center gap-1 cursor-pointer uppercase tracking-wider ${
                  isPrivate
                    ? 'bg-cyan-500/20 border-cyan-500/50 text-white shadow-[0_0_15px_rgba(34,211,238,0.15)]'
                    : 'bg-black/30 border-white/5 text-slate-400 hover:border-white/10'
                }`}
              >
                <Shield className="w-4 h-4" />
                Privat (Nur mit Code)
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-normal font-mono">
              {isPrivate
                ? '→ Private Lobbies erscheinen nicht in der öffentlichen Liste. Freunde benötigen deinen Einladungscode zum Beitritt.'
                : '→ Öffentliche Lobbies sind für jeden sichtbar und können direkt beigetreten werden.'}
            </p>
          </div>

          <button
            type="submit"
            className="w-full bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-black py-3.5 px-4 rounded-xl shadow-lg transition-all transform active:scale-95 cursor-pointer flex items-center justify-center gap-2 uppercase tracking-widest text-xs neon-border"
          >
            <Plus className="w-4 h-4" />
            <span>Lobby erstellen</span>
          </button>
        </form>
      </div>
    </div>
  );
}
