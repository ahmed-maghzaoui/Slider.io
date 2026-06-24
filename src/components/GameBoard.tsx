import React, { useRef, useEffect, useState } from 'react';
import { Snake, Food, Point, GameTheme } from '../types';
import { Shield, Flame, Award, Navigation, Users, Palette } from 'lucide-react';

interface GameBoardProps {
  snakes: Snake[];
  food: Food[];
  mySnakeId: string;
  arenaWidth: number;
  arenaHeight: number;
  onAngleChange: (angle: number) => void;
  onBoostChange: (isBoosting: boolean) => void;
  isMultiplayer?: boolean;
  gameStatus: 'ready' | 'playing' | 'gameover';
  onRestart?: () => void;
  onRevive?: () => void;
  onBackToMenu?: () => void;
  theme?: GameTheme;
  isMobile?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
}

export default function GameBoard({
  snakes,
  food,
  mySnakeId,
  arenaWidth,
  arenaHeight,
  onAngleChange,
  onBoostChange,
  isMultiplayer = false,
  gameStatus,
  onRestart,
  onRevive,
  onBackToMenu,
  theme = 'classic',
  isMobile = false
}: GameBoardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [particles, setParticles] = useState<Particle[]>([]);
  const lastSnakeStatesRef = useRef<{ [id: string]: boolean }>({});
  
  // Joystick state for mobile
  const [joystick, setJoystick] = useState<{ active: boolean; startX: number; startY: number; curX: number; curY: number } | null>(null);

  // Track client mouse angle
  const mousePos = useRef({ x: 0, y: 0 });
  const lastAngle = useRef<number | null>(null);

  // Responsive canvas resizing
  useEffect(() => {
    if (!containerRef.current) return;
    
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({
          width: width || 800,
          height: height || 600,
        });
      }
    });
    
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  // Track keyboard state for WASD/Arrow controls
  useEffect(() => {
    const keysPressed: { [key: string]: boolean } = {};

    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        onBoostChange(true);
      }
      updateAngleFromKeys();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed[e.key.toLowerCase()] = false;
      if (e.key === ' ' || e.key === 'Spacebar') {
        onBoostChange(false);
      }
      updateAngleFromKeys();
    };

    const updateAngleFromKeys = () => {
      let dx = 0;
      let dy = 0;

      if (keysPressed['w'] || keysPressed['arrowup']) dy -= 1;
      if (keysPressed['s'] || keysPressed['arrowdown']) dy += 1;
      if (keysPressed['a'] || keysPressed['arrowleft']) dx -= 1;
      if (keysPressed['d'] || keysPressed['arrowright']) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const angle = Math.atan2(dy, dx);
        if (angle !== lastAngle.current) {
          lastAngle.current = angle;
          onAngleChange(angle);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [onAngleChange, onBoostChange]);

  // Handle Mouse angle inputs relative to screen center
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (gameStatus !== 'playing') return;
    
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    // Position relative to canvas center (player snake head is centered in follow-cam)
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    
    const x = e.clientX - rect.left - centerX;
    const y = e.clientY - rect.top - centerY;
    
    mousePos.current = { x, y };
    
    const angle = Math.atan2(y, x);
    if (lastAngle.current !== angle) {
      lastAngle.current = angle;
      onAngleChange(angle);
    }
  };

  // Touch controls for mobile
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (gameStatus !== 'playing') return;
    const touch = e.touches[0];
    setJoystick({
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      curX: touch.clientX,
      curY: touch.clientY
    });
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (gameStatus !== 'playing' || !joystick) return;
    if (e.touches.length === 0) return;
    
    if (e.cancelable) e.preventDefault();
    
    const touch = e.touches[0];
    const dx = touch.clientX - joystick.startX;
    const dy = touch.clientY - joystick.startY;
    
    setJoystick(prev => prev ? { ...prev, curX: touch.clientX, curY: touch.clientY } : null);
    
    const angle = Math.atan2(dy, dx);
    if (lastAngle.current !== angle) {
      lastAngle.current = angle;
      onAngleChange(angle);
    }
  };

  const handleTouchEnd = () => {
    setJoystick(null);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    // Right click or left click activates boost
    if (gameStatus === 'playing') {
      onBoostChange(true);
    }
  };

  const handleMouseUp = () => {
    if (gameStatus === 'playing') {
      onBoostChange(false);
    }
  };

  // Generate death explosion particles when a snake dies
  useEffect(() => {
    const deadSnakes: Snake[] = [];
    snakes.forEach((snake) => {
      const wasAlive = lastSnakeStatesRef.current[snake.id] !== false;
      if (wasAlive && !snake.isAlive && snake.segments.length > 0) {
        deadSnakes.push(snake);
      }
    });

    if (deadSnakes.length > 0) {
      const newParticles: Particle[] = [];
      deadSnakes.forEach((snake) => {
        // Spawn 15-20 glowing particles at segment locations
        const steps = Math.min(15, snake.segments.length);
        for (let i = 0; i < snake.segments.length; i += Math.max(1, Math.floor(snake.segments.length / steps))) {
          const pt = snake.segments[i];
          for (let p = 0; p < 3; p++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 1 + Math.random() * 3;
            newParticles.push({
              x: pt.x,
              y: pt.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              color: snake.color,
              size: 4 + Math.random() * 6,
              alpha: 1.0,
              life: 0,
              maxLife: 30 + Math.random() * 20,
            });
          }
        }
      });

      setParticles((prev) => [...prev, ...newParticles]);
    }

    // Record new state in ref
    const nextStates: { [id: string]: boolean } = {};
    snakes.forEach((s) => {
      nextStates[s.id] = s.isAlive;
    });
    lastSnakeStatesRef.current = nextStates;
  }, [snakes]);

  // Update particles loop
  useEffect(() => {
    let animationFrame: number;
    
    const updateParticles = () => {
      setParticles((prev) => 
        prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            alpha: Math.max(0, 1 - p.life / p.maxLife),
            life: p.life + 1,
          }))
          .filter((p) => p.life < p.maxLife)
      );
      animationFrame = requestAnimationFrame(updateParticles);
    };

    animationFrame = requestAnimationFrame(updateParticles);
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  // Core Canvas Drawing Effects
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Find the player's snake
    const mySnake = snakes.find((s) => s.id === mySnakeId);
    
    // Set viewport center
    let camX = arenaWidth / 2;
    let camY = arenaHeight / 2;
    let myScore = 0;
    
    if (mySnake && mySnake.isAlive && mySnake.segments.length > 0) {
      camX = mySnake.segments[0].x;
      camY = mySnake.segments[0].y;
      myScore = mySnake.score;
    }

    // Dynamic Camera Zoom: zoom out as snake grows, adjusted for mobile visibility
    const isMobile = dimensions.width < 768;
    const mobileScale = isMobile ? 1.2 : 1.0;
    const targetZoom = Math.max(0.45, (1 - Math.log10(1 + myScore / 400) * 0.18) * mobileScale);
    const zoom = targetZoom;

    // Clear Canvas
    ctx.fillStyle = theme === 'midnight' ? '#020617' : theme === 'organic' ? '#064e3b' : theme === 'cyber' ? '#0f172a' : '#090d16';
    ctx.fillRect(0, 0, dimensions.width, dimensions.height);

    ctx.save();
    // Center camera on screen
    ctx.translate(dimensions.width / 2, dimensions.height / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    // 1. Draw Hexagonal Grid Background (Classic Slither.io style)
    const hexSize = 55;
    const hexWidth = Math.sqrt(3) * hexSize;
    const hexHeight = 2 * hexSize;
    
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.15)';
    ctx.lineWidth = 1;
    
    const startX = Math.max(-hexWidth, camX - (dimensions.width / 2) / zoom - hexWidth);
    const endX = Math.min(arenaWidth + hexWidth, camX + (dimensions.width / 2) / zoom + hexWidth);
    const startY = Math.max(-hexHeight, camY - (dimensions.height / 2) / zoom - hexHeight);
    const endY = Math.min(arenaHeight + hexHeight, camY + (dimensions.height / 2) / zoom + hexHeight);

    const drawHex = (x: number, y: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i + Math.PI / 6;
        const px = x + hexSize * Math.cos(angle);
        const py = y + hexSize * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      
      // Draw a small dot in center for slither.io style
      ctx.beginPath();
      ctx.arc(x, y, 1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(71, 85, 105, 0.2)';
      ctx.fill();
    };

    for (let y = Math.floor(startY / (hexHeight * 0.75)) * (hexHeight * 0.75); y < endY; y += hexHeight * 0.75) {
      const isOffset = Math.round(y / (hexHeight * 0.75)) % 2 !== 0;
      const xStart = Math.floor(startX / hexWidth) * hexWidth + (isOffset ? hexWidth / 2 : 0);
      for (let x = xStart; x < endX; x += hexWidth) {
        drawHex(x, y);
      }
    }

    // 2. Draw Arena Boundaries
    ctx.strokeStyle = theme === 'cyber' ? '#38bdf8' : theme === 'organic' ? '#10b981' : '#334155'; // Dark slate border default
    ctx.lineWidth = 15;
    ctx.strokeRect(-10, -10, arenaWidth + 20, arenaHeight + 20);
    
    ctx.strokeStyle = '#22d3ee'; // Cyan glow border
    ctx.lineWidth = 4;
    ctx.shadowBlur = 15;
    ctx.shadowColor = '#22d3ee';
    ctx.strokeRect(0, 0, arenaWidth, arenaHeight);
    ctx.shadowBlur = 0;

    // 3. Draw Food Dots with glowing gradient (Slither style)
    food.forEach((f) => {
      const dist = Math.hypot(f.x - camX, f.y - camY);
      if (dist > (Math.max(dimensions.width, dimensions.height) / zoom)) return;

      const pulse = 1 + Math.sin(Date.now() / 250 + f.x) * 0.1;
      const size = f.size * pulse;

      // Inner core
      ctx.fillStyle = f.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, size, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Glow aura
      const auraGrad = ctx.createRadialGradient(f.x, f.y, size, f.x, f.y, size * 3);
      auraGrad.addColorStop(0, f.color + '66');
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, size * 3, 0, Math.PI * 2);
      ctx.fill();

      // Highlights
      ctx.fillStyle = '#ffffff99';
      ctx.beginPath();
      ctx.arc(f.x - size * 0.3, f.y - size * 0.3, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
    });

    // 4. Draw Particles (exploding snakes or boost sparks)
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 8;
      ctx.shadowColor = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // 5. Draw Snakes
    snakes.forEach((snake) => {
      if (!snake.isAlive || snake.segments.length === 0) return;

      // Check visibility bounds
      const head = snake.segments[0];
      const distToHead = Math.hypot(head.x - camX, head.y - camY);
      if (distToHead > (Math.max(dimensions.width, dimensions.height) / zoom) + 200) return;

      const baseRadius = 14 + Math.min(18, Math.log2(1 + snake.score / 50) * 3);

      // Draw Boosting Tail Sparks
      if (snake.isBoosting && Math.random() < 0.4) {
        const lastSeg = snake.segments[snake.segments.length - 1];
        if (lastSeg) {
          particles.push({
            x: lastSeg.x + (Math.random() - 0.5) * baseRadius,
            y: lastSeg.y + (Math.random() - 0.5) * baseRadius,
            vx: -Math.cos(snake.angle) * (1 + Math.random() * 2),
            vy: -Math.sin(snake.angle) * (1 + Math.random() * 2),
            color: '#38bdf8', // bright electric cyan
            size: 2 + Math.random() * 3,
            alpha: 1.0,
            life: 0,
            maxLife: 20,
          });
        }
      }

      // Draw Body (drawn from tail to neck for overlapping layering)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // --- Custom Skin Rendering Logic ---
      const getSegmentColor = (index: number) => {
        const isPlayer = snake.id === mySnakeId;
        if (!isPlayer) return snake.color;

        switch (theme) {
          case 'holo':
            return `hsl(${(Date.now() / 10 + index * 10) % 360}, 70%, 80%)`;
          case 'rainbow':
            return `hsl(${(Date.now() / 5 + index * 15) % 360}, 80%, 60%)`;
          case 'galaxy':
            return index % 3 === 0 ? '#1e1b4b' : index % 3 === 1 ? '#4338ca' : '#7c3aed';
          case 'gummy':
            return `rgba(244, 63, 94, 0.7)`;
          case 'flag_de': {
            const colors = ['#000000', '#FF0000', '#FFCC00'];
            return colors[index % colors.length];
          }
          case 'flag_us': return index % 4 < 2 ? '#B22234' : '#3C3B6E';
          case 'flag_br': {
            const colors = ['#009739', '#FEDD00', '#012169'];
            return colors[index % colors.length];
          }
          case 'flag_fr': {
            const colors = ['#002395', '#FFFFFF', '#ED2939'];
            return colors[index % colors.length];
          }
          case 'flag_gb': {
            const colors = ['#012169', '#FFFFFF', '#C8102E'];
            return colors[index % colors.length];
          }
          case 'flag_it': {
            const colors = ['#008C45', '#F4F5F0', '#CD212A'];
            return colors[index % colors.length];
          }
          case 'flag_es': {
            const colors = ['#AA151B', '#F1BF00', '#AA151B'];
            return colors[index % colors.length];
          }
          case 'flag_jp': return index % 5 === 0 ? '#BC002D' : '#FFFFFF';
          case 'flag_ru': {
            const colors = ['#FFFFFF', '#0033A0', '#DA291C'];
            return colors[index % colors.length];
          }
          case 'flag_kr': {
            const colors = ['#FFFFFF', '#CD2E3A', '#0047A0'];
            return colors[index % colors.length];
          }
          default: return snake.color;
        }
      };

      for (let i = snake.segments.length - 1; i >= 0; i--) {
        const current = snake.segments[i];
        const ratio = i / snake.segments.length;
        const segmentRadius = baseRadius * (1 - ratio * 0.3);

        // Segment circle
        ctx.beginPath();
        ctx.arc(current.x, current.y, segmentRadius, 0, Math.PI * 2);
        ctx.fillStyle = getSegmentColor(i);
        ctx.fill();

        // High quality shading (overlapping segments)
        if (i < snake.segments.length - 1) {
          ctx.beginPath();
          ctx.arc(current.x, current.y, segmentRadius, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(0,0,0,0.15)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Inner highlight
        ctx.beginPath();
        ctx.arc(current.x - segmentRadius * 0.2, current.y - segmentRadius * 0.2, segmentRadius * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fill();
      }

      // Draw Head Details (Eyes)
      ctx.save();
      ctx.translate(head.x, head.y);
      ctx.rotate(snake.angle);

      // Faces slither.io style
      const eyeSpacing = baseRadius * 0.5;
      const eyeX = baseRadius * 0.4;
      const eyeSize = baseRadius * 0.3;

      // Left Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeX, -eyeSpacing / 2, eyeSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(eyeX + eyeSize * 0.3, -eyeSpacing / 2, eyeSize * 0.6, 0, Math.PI * 2);
      ctx.fill();

      // Right Eye
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeX, eyeSpacing / 2, eyeSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(eyeX + eyeSize * 0.3, eyeSpacing / 2, eyeSize * 0.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Name Tag (Floating slither style)
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetX = 1;
      ctx.shadowOffsetY = 1;
      const text = snake.name;
      ctx.font = `bold ${Math.max(12, baseRadius * 0.9)}px Arial`;
      const tw = ctx.measureText(text).width;
      ctx.fillText(text, head.x - tw / 2, head.y + baseRadius * 2.2);
      ctx.restore();
    });

    ctx.restore(); // Restore unzoomed, untranslated view

    // 6. Draw Minimap overlay (Circular Slither Style)
    const mmSize = dimensions.width < 640 ? 100 : 140;
    const mmMargin = 20;
    const mmX = dimensions.width - mmSize / 2 - mmMargin;
    const mmY = dimensions.height - mmSize / 2 - mmMargin;

    ctx.save();
    // Circular background
    ctx.beginPath();
    ctx.arc(mmX, mmY, mmSize / 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.clip();

    // Render snakes on map
    snakes.forEach((snake) => {
      if (!snake.isAlive || snake.segments.length === 0) return;
      const h = snake.segments[0];
      const rx = mmX - mmSize / 2 + (h.x / arenaWidth) * mmSize;
      const ry = mmY - mmSize / 2 + (h.y / arenaHeight) * mmSize;

      ctx.fillStyle = snake.id === mySnakeId ? '#ffffff' : snake.color;
      ctx.beginPath();
      ctx.arc(rx, ry, snake.id === mySnakeId ? 3 : 1.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
    
    // Server ID text
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = 'bold 10px Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`server 7870`, dimensions.width - 20, dimensions.height - 10);

  }, [snakes, food, mySnakeId, dimensions, arenaWidth, arenaHeight, particles]);

  // Sort snakes to find Top 10 Leaderboard
  const sortedLeaderboard = [...snakes]
    .filter((s) => s.isAlive)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  // Find client snake's stats
  const clientSnake = snakes.find((s) => s.id === mySnakeId);

  return (
    <div 
      ref={containerRef} 
      className="relative w-full h-full select-none overflow-hidden bg-[#090d16] flex flex-col justify-between touch-none"
      onMouseMove={handleMouseMove}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      id="game-board-container"
    >
      <canvas
        ref={canvasRef}
        width={dimensions.width}
        height={dimensions.height}
        className="absolute inset-0 block cursor-crosshair"
        id="game-canvas"
      />

      {/* Top Left HUD: Hidden like in mobile screenshot? No, slither has it on desktop. Let's keep it minimal. */}

      {/* Bottom Left HUD: Deine Länge / Dein Rang */}
      <div className="absolute bottom-4 left-4 z-10 pointer-events-none text-white/70 font-bold text-sm">
        <div>Deine Länge: <span className="text-white">{clientSnake?.score || 0}</span></div>
        <div className="text-[10px] opacity-60">Dein rang: {sortedLeaderboard.findIndex(s => s.id === mySnakeId) + 1 || 155} von {snakes.length}</div>
      </div>

      {/* Mobile Joystick Overlay */}
      {isMobile && joystick && joystick.active && (
        <div className="absolute inset-0 z-30 pointer-events-none">
          <div 
            className="absolute w-24 h-24 border-4 border-white/20 rounded-full flex items-center justify-center bg-white/5"
            style={{ left: joystick.startX - 48, top: joystick.startY - 48 }}
          >
            <div 
              className="absolute w-10 h-10 bg-white/40 rounded-full"
              style={{ 
                transform: `translate(${Math.min(30, Math.max(-30, joystick.curX - joystick.startX))}px, ${Math.min(30, Math.max(-30, joystick.curY - joystick.startY))}px)`
              }}
            />
          </div>
        </div>
      )}

      {/* Mobile Boost Button */}
      {isMobile && gameStatus === 'playing' && (
        <div className="absolute bottom-24 right-8 z-30">
          <button
            onTouchStart={() => onBoostChange(true)}
            onTouchEnd={() => onBoostChange(false)}
            className="w-20 h-20 bg-emerald-500/30 border-4 border-emerald-500/50 rounded-full text-emerald-400 font-black text-xl flex items-center justify-center active:bg-emerald-500/60 active:scale-95 transition-all shadow-2xl"
          >
            BOOST
          </button>
        </div>
      )}

      {/* Right HUD: Real-time Leaderboard (Classic slither.io style) */}
      <div className="absolute top-4 right-4 z-10 w-64 pointer-events-none hidden sm:block">
        <div className="text-right space-y-0.5 pr-2">
          <h3 className="text-white text-xl font-bold mb-3 tracking-tight">Bestenliste</h3>
          {sortedLeaderboard.map((snake, index) => {
            const rank = index + 1;
            let textColor = 'text-[#5c6ea3]';
            if (rank === 1) textColor = 'text-[#86efac]';
            else if (rank === 2) textColor = 'text-[#fbbf24]';
            else if (rank === 3) textColor = 'text-[#f87171]';

            return (
              <div key={snake.id} className={`flex items-center justify-end gap-4 text-sm font-bold font-sans ${textColor}`}>
                <span className="shrink-0">#{rank}</span>
                <span className="truncate max-w-[120px]">
                  {snake.name || 'Anonym'}
                </span>
                <span className="shrink-0 w-12 text-right">
                  {Math.floor(snake.score)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Control Tutorial Tooltip at the Bottom (Autofades) */}
      {gameStatus === 'playing' && (
        <div className="absolute bottom-4 left-4 z-10 pointer-events-none glass py-1.5 px-3 rounded-lg border border-white/5 text-[11px] text-slate-400 font-mono flex items-center gap-2">
          <Navigation className="w-3 h-3 text-slate-500 rotate-45" />
          <span>Steuerung: Maus bewegen / WASD / Pfeiltasten. Boost: Linksklick / Leertaste halten.</span>
        </div>
      )}

      {/* Game Over Screen Overlay */}
      {gameStatus === 'gameover' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm p-6">
          <div className="max-w-md w-full glass p-8 rounded-3xl shadow-2xl text-center space-y-6">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-rose-500/15 text-rose-400 rounded-2xl border border-rose-500/20 neon-border animate-pulse">
              <Shield className="w-8 h-8" />
            </div>
            
            <div className="space-y-2">
              <h2 className="text-3xl font-extrabold text-white tracking-tight neon-text">Kollision!</h2>
              <p className="text-slate-400 text-sm leading-relaxed">
                Deine Schlange ist mit einer anderen Schlange zusammengestoßen.
              </p>
            </div>

            <div className="bg-black/40 p-4 rounded-xl border border-white/10 divide-y divide-white/5 font-mono text-sm">
              <div className="flex justify-between py-2 text-slate-400">
                <span>Deine Bestleistung:</span>
                <span className="text-white font-bold">{clientSnake?.score || 0} Punkte</span>
              </div>
              <div className="flex justify-between py-2 text-slate-400">
                <span>Status:</span>
                <span className="text-rose-400 font-semibold">Schlange zerstört</span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {onRevive && (
                <button
                  onClick={onRevive}
                  className="w-full bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-black py-3.5 px-6 rounded-xl shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer uppercase tracking-widest text-xs neon-border flex items-center justify-center gap-2"
                >
                  <Flame className="w-4 h-4 fill-white" />
                  Wiederbeleben (50% Score)
                </button>
              )}

              {onRestart && (
                <button
                  onClick={onRestart}
                  className={`w-full ${onRevive ? 'glass hover:bg-white/10 text-white' : 'bg-cyan-500 hover:bg-cyan-400 text-slate-900'} font-black py-3.5 px-6 rounded-xl shadow-lg transition-all transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer uppercase tracking-widest text-xs neon-border`}
                >
                  {isMultiplayer ? 'Zur Lobby' : 'Nochmal spielen'}
                </button>
              )}

              {onBackToMenu && (
                <button
                  onClick={onBackToMenu}
                  className="w-full glass hover:bg-white/10 text-slate-400 hover:text-white font-bold py-3 px-6 rounded-xl transition-all cursor-pointer uppercase tracking-widest text-[10px]"
                >
                  Zum Hauptmenü
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
