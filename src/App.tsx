import React, { useState, useEffect, useRef } from 'react';
import { Lobby, ChatMessage, Snake, Food, GameTheme } from './types';
import AuthScreen from './components/AuthScreen';
import LobbyScreen from './components/LobbyScreen';
import OfflineGame from './components/OfflineGame';
import GameBoard from './components/GameBoard';
import SkinScreen from './components/SkinScreen';
import { 
  Gamepad2, 
  Wifi, 
  WifiOff, 
  ShieldAlert, 
  User, 
  Users,
  LogOut, 
  ChevronRight, 
  Sparkles, 
  Activity,
  Award,
  Play,
  Palette
} from 'lucide-react';
import { motion } from 'motion/react';

const MULTIPLAYER_ARENA_WIDTH = 2500;
const MULTIPLAYER_ARENA_HEIGHT = 2500;

export default function App() {
  // Navigation Modes: 'menu' | 'auth' | 'lobbies' | 'offline' | 'multiplayer_game' | 'skins'
  const [mode, setMode] = useState<'menu' | 'auth' | 'lobbies' | 'offline' | 'multiplayer_game' | 'skins'>('menu');
  const [isMobile, setIsMobile] = useState(false);
  
  // Detect mobile device
  useEffect(() => {
    const checkMobile = () => {
      const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera;
      const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
      setIsMobile(isMobileUA || window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);
  
  // Player Auth State
  const [playerName, setPlayerName] = useState(() => {
    return localStorage.getItem('snake_io_player_name') || `Spieler_${Math.floor(100 + Math.random() * 900)}`;
  });
  const [authToken, setAuthToken] = useState(() => {
    return localStorage.getItem('snake_io_auth_token') || '';
  });
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return !!localStorage.getItem('snake_io_auth_token');
  });

  // WebSocket / Multiplayer State
  const [wsConnected, setWsConnected] = useState(false);
  const [clientId, setClientId] = useState('');
  const [lobbies, setLobbies] = useState<Lobby[]>([]);
  const [currentLobby, setCurrentLobby] = useState<Lobby | null>(null);
  const [lobbyChat, setLobbyChat] = useState<ChatMessage[]>([]);
  const [serverSnakes, setServerSnakes] = useState<Snake[]>([]);
  const [serverFood, setServerFood] = useState<Food[]>([]);
  const [gameStatus, setGameStatus] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [currentTheme, setCurrentTheme] = useState<GameTheme>('classic');
  const [errorMessage, setErrorMessage] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Sync player name changes to localStorage
  useEffect(() => {
    localStorage.setItem('snake_io_player_name', playerName);
  }, [playerName]);

  // Connect WebSockets when authenticated and in lobbies / multiplayer mode
  useEffect(() => {
    if (isAuthenticated) {
      connectWebSocket();
    } else {
      disconnectWebSocket();
    }

    return () => disconnectWebSocket();
  }, [isAuthenticated]);

  const connectWebSocket = () => {
    if (wsRef.current) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    console.log('Connecting to WebSocket:', wsUrl);
    const socket = new WebSocket(wsUrl);
    wsRef.current = socket;

    socket.onopen = () => {
      console.log('WebSocket connected successfully');
      setWsConnected(true);
      setErrorMessage('');
      
      // Sync our name with the server immediately
      socket.send(JSON.stringify({
        type: 'set_name',
        name: playerName
      }));
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        console.log('WS Message received:', msg.type);

        switch (msg.type) {
          case 'init':
            setClientId(msg.clientId);
            break;
          
          case 'lobbies_list':
            setLobbies(msg.lobbies);
            break;
          
          case 'lobby_created':
            setCurrentLobby(msg.lobby);
            setLobbyChat([]);
            setMode('lobbies');
            break;

          case 'lobby_update':
            setCurrentLobby(msg.lobby);
            if (msg.chat) setLobbyChat(msg.chat);
            break;

          case 'chat_message':
            setLobbyChat(msg.chat);
            break;

          case 'left_lobby':
            setCurrentLobby(null);
            setLobbyChat([]);
            setGameStatus('ready');
            setMode('lobbies');
            break;

          case 'game_started':
            setCurrentLobby(msg.lobby);
            setGameStatus('playing');
            setMode('multiplayer_game');
            break;

          case 'game_update':
            setServerSnakes(Object.values(msg.snakes));
            setServerFood(msg.food);
            break;

          case 'player_death':
            setGameStatus('gameover');
            break;

          case 'revive_success':
            setGameStatus('playing');
            break;

          case 'game_reset':
            setCurrentLobby(msg.lobby);
            setGameStatus('ready');
            setMode('lobbies');
            break;

          case 'error':
            setErrorMessage(msg.message);
            setTimeout(() => setErrorMessage(''), 4000);
            break;
        }
      } catch (err) {
        console.error('Error parsing WS packet:', err);
      }
    };

    socket.onclose = () => {
      console.log('WebSocket connection closed');
      setWsConnected(false);
      wsRef.current = null;

      // Auto-reconnect if authenticated
      if (isAuthenticated) {
        reconnectTimeoutRef.current = setTimeout(() => {
          connectWebSocket();
        }, 3000);
      }
    };

    socket.onerror = (err) => {
      console.error('WebSocket error:', err);
      socket.close();
    };
  };

  const disconnectWebSocket = () => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsConnected(false);
  };

  // --- AUTH HANDLERS ---
  const handleAuthSuccess = (username: string, token: string) => {
    setPlayerName(username);
    setAuthToken(token);
    setIsAuthenticated(true);
    localStorage.setItem('snake_io_player_name', username);
    localStorage.setItem('snake_io_auth_token', token);
    setMode('lobbies');
  };

  const handleLogout = () => {
    disconnectWebSocket();
    setAuthToken('');
    setIsAuthenticated(false);
    localStorage.removeItem('snake_io_auth_token');
    setCurrentLobby(null);
    setLobbies([]);
    setMode('menu');
  };

  // --- MULTIPLAYER ROOM ACTIONS (FORWARD TO WS) ---
  const handleCreateLobby = (name: string, isPrivate: boolean) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'create_lobby',
        name,
        isPrivate
      }));
    }
  };

  const handleJoinLobby = (lobbyId: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'join_lobby',
        lobbyId
      }));
    }
  };

  const handleLeaveLobby = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'leave_lobby'
      }));
    }
  };

  const handleToggleReady = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'toggle_ready'
      }));
    }
  };

  const handleStartGame = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'start_game'
      }));
    }
  };

  const handleSendChat = (text: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'send_chat',
        text
      }));
    }
  };

  const handleJoinByCode = (code: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'join_lobby',
        lobbyId: code
      }));
    }
  };

  const handleAngleChange = (angle: number) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'angle_change',
        angle
      }));
    }
  };

  const handleBoostChange = (isBoosting: boolean) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'boost_change',
        isBoosting
      }));
    }
  };

  const handleRestartMultiplayer = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'restart_game'
      }));
    }
  };

  const handleGameModeChange = (mode: 'private' | 'public') => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'update_lobby_settings',
        isPrivate: mode === 'private'
      }));
    }
  };

  const handleReviveMultiplayer = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      const mySnake = serverSnakes.find(s => s.id === clientId);
      wsRef.current.send(JSON.stringify({
        type: 'revive_player',
        lastScore: mySnake?.score || 10
      }));
    }
  };

  const handleBackToMenuMultiplayer = () => {
    handleLeaveLobby();
    setMode('menu');
  };

  return (
    <div className="min-h-screen mesh-bg text-slate-100 flex flex-col justify-between" id="app-root-container">
      
      {/* Top Header Panel */}
      <header className="mx-2 sm:mx-4 mt-2 sm:mt-4 glass rounded-2xl sticky top-2 sm:top-4 z-50 transition-all shadow-lg">
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-1.5 sm:gap-3 cursor-pointer" onClick={() => setMode('menu')}>
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-cyan-500/20 flex items-center justify-center shadow-lg neon-border border border-cyan-400/50">
              <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400 animate-pulse" />
            </div>
            <div className="flex flex-col">
              <span className="text-sm sm:text-lg font-black tracking-tighter text-white neon-text uppercase leading-none">
                NEON<span className="text-cyan-400">SLITHER</span>.IO
              </span>
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5 hidden md:block">Echtzeit Arena • v2.0</span>
            </div>
          </div>

          {/* Connection and Auth status indicator */}
          <div className="flex items-center gap-2 sm:gap-4 text-xs font-mono">
            {isAuthenticated ? (
              <div className="flex items-center gap-1.5 sm:gap-3">
                <div className="flex items-center gap-1 sm:gap-1.5 glass text-cyan-400 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-white/10 font-bold max-w-[100px] sm:max-w-none">
                  <User className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-semibold truncate text-[10px] sm:text-xs">{playerName}</span>
                </div>

                {wsConnected ? (
                  <span className="flex items-center gap-1 bg-cyan-500/15 text-cyan-400 px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-cyan-500/25 font-bold uppercase tracking-wider text-[10px]">
                    <Wifi className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-400 shrink-0" />
                    <span className="hidden sm:inline">Online</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 bg-pink-500/15 text-pink-400 px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-pink-500/25 animate-pulse font-bold uppercase tracking-wider text-[10px]">
                    <WifiOff className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-pink-400 shrink-0" />
                    <span className="hidden sm:inline">Verbinden...</span>
                  </span>
                )}

                <button
                  onClick={handleLogout}
                  className="p-1 sm:p-1.5 rounded-lg glass text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer border border-white/10"
                  title="Ausloggen"
                >
                  <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            ) : (
              <span className="text-slate-400 flex items-center gap-1 sm:gap-1.5 glass px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-white/5">
                <WifiOff className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500 shrink-0" />
                Gast-Modus
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Global Error Banner */}
      {errorMessage && (
        <div className="bg-red-500/95 text-white py-2 px-4 text-center text-xs font-bold font-mono tracking-wide z-50 flex items-center justify-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>Fehler: {errorMessage}</span>
        </div>
      )}

      {/* Main Content View Switcher */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-2 sm:px-6 lg:px-8 py-2 sm:py-8 flex items-center justify-center">
        
        {/* VIEW 1: Main Menu Landing (Modern Slider Style) */}
        {mode === 'menu' && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col items-center justify-center space-y-12 w-full relative min-h-[85vh]" 
            id="main-menu-view"
          >
            
            {/* Background glowing orb for depth */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[120px] -z-10 pointer-events-none" />

            {/* Top Navigation for Actions - Moved Up as requested */}
            <div className="flex items-center justify-center gap-6 sm:gap-12 mb-2">
              <motion.button 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                onClick={() => setMode('skins')}
                className="flex flex-col items-center group cursor-pointer transition-all"
              >
                <div className="w-12 h-12 flex items-center justify-center bg-white/5 hover:bg-indigo-500/20 border border-white/10 rounded-2xl transition-all group-hover:scale-110 shadow-lg group-hover:border-indigo-400/30">
                  <Palette className="w-5 h-5 text-indigo-400" />
                </div>
                <span className="mt-2 text-[9px] font-black text-slate-500 group-hover:text-indigo-400 uppercase tracking-[0.2em] transition-colors">Skins</span>
              </motion.button>

              <motion.button 
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                onClick={() => setMode('lobbies')}
                className="flex flex-col items-center group cursor-pointer transition-all"
              >
                <div className="w-12 h-12 flex items-center justify-center bg-white/5 hover:bg-emerald-500/20 border border-white/10 rounded-2xl transition-all group-hover:scale-110 shadow-lg group-hover:border-emerald-400/30">
                  <Gamepad2 className="w-5 h-5 text-emerald-400" />
                </div>
                <span className="mt-2 text-[9px] font-black text-slate-500 group-hover:text-emerald-400 uppercase tracking-[0.2em] transition-colors">Servers</span>
              </motion.button>
            </div>
            
            {/* Logo Section - Rebranded as slider.io and refined size */}
            <motion.div 
              initial={{ opacity: 0, filter: 'blur(10px)' }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              transition={{ duration: 1, delay: 0.2 }}
              className="text-center group cursor-default z-10"
            >
               <div className="relative inline-block">
                 <h1 className="text-[56px] sm:text-[96px] font-black tracking-tighter select-none drop-shadow-[0_8px_8px_rgba(0,0,0,0.4)] transition-all group-hover:scale-105 duration-500 font-sans italic flex items-center">
                   <span className="text-[#86efac]">slider</span>
                   <span className="text-white">.</span>
                   <span className="text-[#a78bfa]">io</span>
                 </h1>
                 <motion.div 
                   animate={{ 
                     x: [0, 5, 0],
                     opacity: [0.5, 1, 0.5]
                   }}
                   transition={{ duration: 4, repeat: Infinity }}
                   className="absolute -right-8 -top-2"
                 >
                   <Sparkles className="w-6 h-6 text-emerald-400 opacity-50" />
                 </motion.div>
               </div>
            </motion.div>

            {/* Central Control Card - Sleek dark glass */}
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="w-full max-w-[340px] space-y-6 z-10 bg-[#0f172a]/60 backdrop-blur-xl p-8 rounded-[3rem] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            >
              <div className="relative group/input">
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="NICKNAME"
                  className="block w-full px-6 py-4 bg-black/40 border border-white/10 rounded-2xl text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition-all font-black text-center text-lg uppercase tracking-[0.1em] shadow-inner"
                />
              </div>

              <div className="flex flex-col gap-4">
                <button 
                  onClick={() => setMode('offline')}
                  className="w-full bg-[#10b981] hover:bg-[#059669] text-white font-black py-4 rounded-2xl shadow-[0_4px_0_rgb(5,150,105)] transition-all transform active:translate-y-[2px] active:shadow-none cursor-pointer text-lg flex items-center justify-center gap-3 uppercase tracking-wider"
                >
                  <Play className="w-5 h-5 fill-white" />
                  Play Solo
                </button>

                <button 
                  onClick={() => {
                    if (isAuthenticated) setMode('lobbies');
                    else setMode('auth');
                  }}
                  className="w-full bg-white/5 hover:bg-white/10 text-white font-bold py-3.5 rounded-2xl border border-white/10 transition-all cursor-pointer text-[11px] flex items-center justify-center gap-2 uppercase tracking-[0.2em] text-slate-400 hover:text-white"
                >
                  <Wifi className="w-4 h-4" />
                  Multiplayer
                </button>
              </div>
            </motion.div>

            {/* Privacy Links Footer */}
            <div className="fixed bottom-6 left-0 right-0 text-center opacity-30 hover:opacity-100 transition-opacity">
              <div className="flex items-center justify-center gap-4 text-[9px] font-bold text-indigo-200 uppercase tracking-widest">
                <a href="#" className="hover:underline">privacy</a>
                <span className="w-1 h-1 bg-white/20 rounded-full" />
                <a href="#" className="hover:underline">terms</a>
                <span className="w-1 h-1 bg-white/20 rounded-full" />
                <a href="#" className="hover:underline">contact</a>
              </div>
            </div>
          </motion.div>
        )}

        {/* VIEW 6: Skin Selection */}
        {mode === 'skins' && (
          <SkinScreen 
            currentTheme={currentTheme}
            onSelectTheme={(t) => {
              setCurrentTheme(t);
              // setMode('menu'); // Optionally stay on the skin screen
            }}
            onBack={() => setMode('menu')}
          />
        )}

        {/* VIEW 2: Auth Screen (Login/Register) */}
        {mode === 'auth' && (
          <AuthScreen 
            onAuthSuccess={handleAuthSuccess}
            playerName={playerName}
            setPlayerName={setPlayerName}
          />
        )}

        {/* VIEW 3: Lobbies Browser & Private Lobby management */}
        {mode === 'lobbies' && (
          <LobbyScreen
            lobbies={lobbies}
            currentLobby={currentLobby}
            lobbyChat={lobbyChat}
            myId={clientId}
            onCreateLobby={handleCreateLobby}
            onJoinLobby={handleJoinLobby}
            onLeaveLobby={handleLeaveLobby}
            onToggleReady={handleToggleReady}
            onStartGame={handleStartGame}
            onSendChat={handleSendChat}
            onJoinByCode={handleJoinByCode}
            onGameModeChange={handleGameModeChange}
          />
        )}

        {/* VIEW 4: Offline Bot game (Full Screen Immersive) */}
        {mode === 'offline' && (
          <div className="fixed inset-0 z-[100] bg-[#05080f] flex flex-col overflow-hidden">
            <OfflineGame 
              onBack={() => setMode('menu')}
              playerName={playerName}
              theme={currentTheme}
            />
          </div>
        )}

        {/* VIEW 5: Active Multiplayer Gameplay Arena */}
        {mode === 'multiplayer_game' && currentLobby && (
          <div className="fixed inset-0 z-[100] bg-[#05080f] flex flex-col overflow-hidden" id="multiplayer-game-container">
            {/* Header game-state HUD */}
            <div className="flex items-center justify-between p-4 glass border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleLeaveLobby}
                  className="flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white glass hover:bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Zur Lobby zurück
                </button>
              </div>

              <div className="flex items-center gap-4 text-xs font-mono">
                <span className="flex items-center gap-1.5 text-cyan-400 bg-cyan-500/15 px-2.5 py-1.5 rounded-lg border border-cyan-500/20 font-bold uppercase tracking-wider text-[10px]">
                  <Wifi className="w-3.5 h-3.5 text-cyan-400" />
                  Live Sync (25Hz)
                </span>
                <span className="hidden sm:inline text-slate-400 glass px-2 py-1 rounded border border-white/5">
                  Lobby: **{currentLobby.id}**
                </span>
              </div>
            </div>

            <div className="flex-1 relative bg-transparent flex items-center justify-center w-full h-full touch-none overflow-hidden">
              <div className="absolute inset-0 w-full h-full">
                <GameBoard
                  snakes={serverSnakes}
                  food={serverFood}
                  mySnakeId={clientId}
                  arenaWidth={MULTIPLAYER_ARENA_WIDTH}
                  arenaHeight={MULTIPLAYER_ARENA_HEIGHT}
                  onAngleChange={handleAngleChange}
                  onBoostChange={handleBoostChange}
                  isMultiplayer={true}
                  gameStatus={gameStatus}
                  onRestart={currentLobby.ownerId === clientId ? handleRestartMultiplayer : undefined}
                  onRevive={handleReviveMultiplayer}
                  onBackToMenu={handleBackToMenuMultiplayer}
                  theme={currentTheme}
                  isMobile={isMobile}
                />
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Footer copyright */}
      <footer className="mx-4 mb-4 mt-8 glass rounded-2xl py-4 text-center text-xs text-slate-400 border border-white/5">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2 font-mono">
          <span>&copy; 2026 NeonSlither.io Multiplayer. Alle Rechte vorbehalten.</span>
          <span>Hergestellt für Google AI Studio • Version 2.0</span>
        </div>
      </footer>
    </div>
  );
}
