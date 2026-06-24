import React, { useEffect, useState, useRef } from 'react';
import { Snake, Food, Point, GameTheme } from '../types';
import GameBoard from './GameBoard';
import { ArrowLeft, Play, User, RefreshCw } from 'lucide-react';

interface OfflineGameProps {
  onBack: () => void;
  playerName: string;
  theme?: GameTheme;
  isMobile?: boolean;
}

const ARENA_WIDTH = 2500;
const ARENA_HEIGHT = 2500;
const INITIAL_SNAKE_LENGTH = 12;
const MAX_BOTS = 16;
const MAX_FOOD = 350;

// Colors for snakes
const SNAKE_COLORS = [
  '#ec4899', // Pink
  '#f43f5e', // Rose
  '#8b5cf6', // Violet
  '#3b82f6', // Blue
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#84cc16', // Lime
  '#eab308', // Yellow
  '#f97316', // Orange
  '#a855f7', // Purple
];

export default function OfflineGame({ onBack, playerName, theme = 'classic', isMobile = false }: OfflineGameProps) {
  const [gameStatus, setGameStatus] = useState<'ready' | 'playing' | 'gameover'>('ready');
  const [snakes, setSnakes] = useState<Snake[]>([]);
  const [food, setFood] = useState<Food[]>([]);
  
  // Use refs to avoid React state lag in the high-frequency physics update loops
  const snakesRef = useRef<Snake[]>([]);
  const foodRef = useRef<Food[]>([]);
  const mySnakeIdRef = useRef<string>('player-1');
  const gameLoopRef = useRef<number | null>(null);

  // Helper: create a random point in arena
  const getRandomPoint = (margin = 150): Point => ({
    x: margin + Math.random() * (ARENA_WIDTH - margin * 2),
    y: margin + Math.random() * (ARENA_HEIGHT - margin * 2),
  });

  // Helper: create a single snake
  const createSnake = (id: string, name: string, isBot: boolean, color?: string): Snake => {
    const startPoint = getRandomPoint(300);
    const angle = Math.random() * Math.PI * 2;
    const segments: Point[] = [];
    const snakeColor = color || SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)];
    
    // Create segments starting from head back along the opposite of angle
    for (let i = 0; i < INITIAL_SNAKE_LENGTH; i++) {
      segments.push({
        x: startPoint.x - Math.cos(angle) * i * 14,
        y: startPoint.y - Math.sin(angle) * i * 14,
      });
    }

    return {
      id,
      name,
      color: snakeColor,
      segments,
      score: segments.length,
      angle,
      speed: 4.5,
      isBoosting: false,
      isAlive: true,
      isBot,
    };
  };

  // Helper: generate food
  const spawnFoodItem = (id: string, customPoint?: Point, isLoot = false): Food => {
    const pt = customPoint || getRandomPoint(50);
    const size = isLoot ? 4 + Math.random() * 5 : 2 + Math.random() * 3.5;
    return {
      id,
      x: pt.x,
      y: pt.y,
      value: isLoot ? Math.floor(size * 2) : Math.floor(size),
      color: SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)],
      size,
    };
  };

  // Start the game initialization
  const initGame = () => {
    // 1. Create player snake
    const player = createSnake(mySnakeIdRef.current, playerName || 'Du', false, '#6366f1');
    
    // 2. Create bots
    const botNames = [
      'BobDerBaumeister', 'WillySchlange', 'Squeezer', 'NeonMamba',
      'SlitherKing', 'TurboToni', 'GlitzerSchlange', 'SneakySnake',
      'Kriecher', 'ViperX', 'AlphaSnk', 'Worminator', 'LobbyMeister', 'Speedy'
    ];
    
    const initialSnakes: Snake[] = [player];
    for (let i = 0; i < MAX_BOTS; i++) {
      const name = botNames[i % botNames.length] + ' (BOT)';
      initialSnakes.push(createSnake(`bot-${i}`, name, true));
    }
    snakesRef.current = initialSnakes;

    // 3. Create initial food
    const initialFood: Food[] = [];
    for (let i = 0; i < MAX_FOOD; i++) {
      initialFood.push(spawnFoodItem(`food-${i}`));
    }
    foodRef.current = initialFood;

    // Push to React state
    setSnakes([...initialSnakes]);
    setFood([...initialFood]);
    setGameStatus('playing');
  };

  // Stop current game loop
  const stopGameLoop = () => {
    if (gameLoopRef.current) {
      cancelAnimationFrame(gameLoopRef.current);
      gameLoopRef.current = null;
    }
  };

  // Main high-frequency physics tick
  const updateGamePhysics = () => {
    let localSnakes = [...snakesRef.current];
    let localFood = [...foodRef.current];

    // 1. Process Bot AI & All Movement
    localSnakes = localSnakes.map((snake) => {
      if (!snake.isAlive) return snake;

      let angle = snake.angle;
      let isBoosting = snake.isBoosting;
      
      const head = snake.segments[0];

      // Bot Specific logic (obstacle avoidance and target-seeking)
      if (snake.isBot) {
        // 1. Bot Steering Logic: Smart seeking and avoidance
        let targetAngle = snake.angle;
        let needsToSteer = false;
        
        let nearestFood: Food | null = null;
        let minDist = 350;
        for (const f of localFood) {
          const d = Math.hypot(f.x - head.x, f.y - head.y);
          if (d < minDist) {
            minDist = d;
            nearestFood = f;
          }
        }

        if (nearestFood) {
          targetAngle = Math.atan2(nearestFood.y - head.y, nearestFood.x - head.x);
        }

        // --- BOT COLLISION AVOIDANCE ---
        // Avoid Arena Walls (Predictive steering)
        const wallMargin = 180;
        if (head.x < wallMargin) targetAngle = 0;
        else if (head.x > ARENA_WIDTH - wallMargin) targetAngle = Math.PI;
        
        if (head.y < wallMargin) targetAngle = Math.PI / 2;
        else if (head.y > ARENA_HEIGHT - wallMargin) targetAngle = -Math.PI / 2;

        // Avoid other snake bodies (Sampe segments for better performance)
        for (const other of localSnakes) {
          if (!other.isAlive) continue;
          for (let sIdx = 0; sIdx < other.segments.length; sIdx += 4) { 
            if (other.id === snake.id && sIdx < 12) continue;
            const seg = other.segments[sIdx];
            const d = Math.hypot(seg.x - head.x, seg.y - head.y);
            if (d < 120) {
              // Veer away gently
              const angleToSeg = Math.atan2(seg.y - head.y, seg.x - head.x);
              targetAngle = angleToSeg + Math.PI; 
              needsToSteer = true;
              break;
            }
          }
          if (needsToSteer) break;
        }

        // Smoothly rotate towards targetAngle (No more erratic spinning)
        let angleDiff = targetAngle - snake.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        const turnRate = needsToSteer ? 0.08 : 0.05;
        angle += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), turnRate);

        if (needsToSteer && Math.random() < 0.1) isBoosting = true;
        if (!needsToSteer && isBoosting && Math.random() < 0.02) isBoosting = false;
      }

      // 2. Adjust Speed based on boost state and score (Slower, more tactical pace)
      let speed = isBoosting ? 4.5 : 2.6;
      
      // If boosting, cost score to leave trailing food
      let nextSegments = [...snake.segments];
      let score = snake.score;

      if (isBoosting && score > INITIAL_SNAKE_LENGTH && Math.random() < 0.12) {
        // Lose a tail segment when boosting and drop it as food
        const droppedPt = nextSegments.pop();
        if (droppedPt) {
          localFood.push(spawnFoodItem(`food-drop-${Date.now()}-${Math.random()}`, droppedPt, true));
        }
        score = Math.max(INITIAL_SNAKE_LENGTH, score - 1);
      }

      // Move Snake Head forward
      const newHead = {
        x: head.x + Math.cos(angle) * speed,
        y: head.y + Math.sin(angle) * speed,
      };

      // Wrap-around boundary check (or kill snake if strict walls)
      // Standard Snake.io kills you when hitting the boundary
      let isAlive = snake.isAlive;
      if (newHead.x < 5 || newHead.x > ARENA_WIDTH - 5 || newHead.y < 5 || newHead.y > ARENA_HEIGHT - 5) {
        isAlive = false;
      }

      // Assemble next segments
      if (isAlive) {
        nextSegments.unshift(newHead);
        
        // Pop tail if we didn't eat any food during this frame
        // Food collision will be handled below and grow the snake
        if (nextSegments.length > score) {
          nextSegments.pop();
        }
      }

      return {
        ...snake,
        angle,
        isBoosting,
        isAlive,
        segments: nextSegments,
        score,
      };
    });

    // 3. Process Food Eating (All snakes can eat food)
    localSnakes = localSnakes.map((snake) => {
      if (!snake.isAlive || snake.segments.length === 0) return snake;
      const head = snake.segments[0];
      const baseRadius = 14 + Math.min(18, Math.log2(1 + snake.score / 50) * 3);

      let score = snake.score;

      // Filter food eaten by this snake
      localFood = localFood.filter((f) => {
        const dist = Math.hypot(f.x - head.x, f.y - head.y);
        if (dist < baseRadius + f.size + 4) {
          // Eat food: increase score/growth counter
          score += f.value;
          return false; // remove food
        }
        return true;
      });

      return {
        ...snake,
        score,
      };
    });

    // 4. Handle Collisions between snakes (Standard Slither.io collision)
    // If a snake head hits ANY OTHER snake body, it dies and turns into food.
    const deadSnakeIds: string[] = [];

    localSnakes.forEach((snakeA) => {
      if (!snakeA.isAlive) return;
      const headA = snakeA.segments[0];
      const headRadius = 14 + Math.min(18, Math.log2(1 + snakeA.score / 50) * 3);

      localSnakes.forEach((snakeB) => {
        if (!snakeB.isAlive || snakeA.id === snakeB.id) return;

        // Check if head of A hits segments of B
        const bBaseRadius = 14 + Math.min(18, Math.log2(1 + snakeB.score / 50) * 3);

        snakeB.segments.forEach((segB, idx) => {
          // If B is boosting, segments might be spaced, but checking distance to each circle works perfectly
          const dist = Math.hypot(segB.x - headA.x, segB.y - headA.y);
          const bodyRadius = bBaseRadius * (1 - (idx / snakeB.segments.length) * 0.25);
          
          if (dist < (headRadius * 0.85) + (bodyRadius * 0.85)) {
            deadSnakeIds.push(snakeA.id);
          }
        });
      });
    });

    // Process deaths
    localSnakes = localSnakes.map((snake) => {
      if (deadSnakeIds.includes(snake.id)) {
        // Snake died! Turn its segments into food loot
        snake.segments.forEach((seg, index) => {
          // Drop food loot on 35% of body segments to reward the killer
          if (index % 3 === 0) {
            localFood.push(
              spawnFoodItem(
                `loot-${snake.id}-${index}-${Date.now()}`,
                {
                  x: seg.x + (Math.random() - 0.5) * 15,
                  y: seg.y + (Math.random() - 0.5) * 15,
                },
                true
              )
            );
          }
        });

        // Set game status to game over if player died
        if (snake.id === mySnakeIdRef.current) {
          setGameStatus('gameover');
        }

        return {
          ...snake,
          isAlive: false,
          segments: [],
        };
      }
      return snake;
    });

    // 5. Keep Player & Bot Counts Steady
    // Clean up dead bots and respawn them instantly at a random place
    localSnakes = localSnakes.map((snake) => {
      if (!snake.isAlive && snake.isBot) {
        // Respawn this bot
        return createSnake(snake.id, snake.name, true);
      }
      return snake;
    });

    // 6. Refill depleted standard food dots
    while (localFood.length < MAX_FOOD) {
      localFood.push(spawnFoodItem(`food-refill-${localFood.length}-${Date.now()}-${Math.random()}`));
    }

    // Save back to refs & update React UI state at full frame-rate
    snakesRef.current = localSnakes;
    foodRef.current = localFood;

    setSnakes(localSnakes);
    setFood(localFood);
  };

  // Safe game loop using the latest-ref pattern to bypass stale react closures
  const updateGamePhysicsRef = useRef(updateGamePhysics);
  useEffect(() => {
    updateGamePhysicsRef.current = updateGamePhysics;
  }, [updateGamePhysics]);

  // No auto-start on mount to ensure layout stability
  useEffect(() => {
    return () => {
      stopGameLoop();
    };
  }, []);

  useEffect(() => {
    let animationFrameId: number;
    const tick = () => {
      if (gameStatus === 'playing') {
        updateGamePhysicsRef.current();
        animationFrameId = requestAnimationFrame(tick);
      }
    };
    if (gameStatus === 'playing') {
      animationFrameId = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [gameStatus]);

  // Handle client controlling inputs from GameBoard
  const handleAngleChange = (angle: number) => {
    const player = snakesRef.current.find((s) => s.id === mySnakeIdRef.current);
    if (player && player.isAlive) {
      player.angle = angle;
    }
  };

  const handleBoostChange = (isBoosting: boolean) => {
    const player = snakesRef.current.find((s) => s.id === mySnakeIdRef.current);
    if (player && player.isAlive) {
      player.isBoosting = isBoosting;
    }
  };

  const handleRestart = () => {
    stopGameLoop();
    setGameStatus('ready');
    // Small delay to ensure state clears
    setTimeout(() => {
      initGame();
    }, 10);
  };

  const handleRevive = () => {
    const mySnake = snakesRef.current.find((s) => s.id === mySnakeIdRef.current);
    if (!mySnake) return;
    
    // Revive with 50% score penalty
    const newScore = Math.max(INITIAL_SNAKE_LENGTH, Math.floor(mySnake.score * 0.5));
    const revived = createSnake(mySnakeIdRef.current, playerName || 'Du', false, mySnake.color);
    revived.score = newScore;
    
    // Update ref immediately
    snakesRef.current = snakesRef.current.map((s) => (s.isBot ? s : revived));
    setSnakes(snakesRef.current);
    setGameStatus('playing');
  };

  return (
    <div className="w-full h-full flex flex-col relative" id="offline-game-container">
      {/* HUD Header Bar - Compact on Mobile */}
      <div className="flex items-center justify-between p-2 sm:p-4 glass border-b border-white/10 shrink-0">
        <button
          onClick={() => {
            stopGameLoop();
            onBack();
          }}
          className="flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold text-slate-300 hover:text-white glass hover:bg-white/10 px-2 py-1.5 sm:px-3 sm:py-2 rounded-lg border border-white/10 transition cursor-pointer"
        >
          <ArrowLeft className="w-3 h-3" />
          <span className="hidden xs:inline">Menü</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="hidden sm:flex items-center gap-1.5 text-[10px] text-slate-400 font-mono glass px-2 py-1 rounded-lg border border-white/5">
            Offline
          </span>
          <span className="flex items-center gap-1.5 text-[10px] sm:text-xs text-cyan-400 font-mono bg-cyan-500/15 px-2.5 py-1.5 rounded-lg border border-cyan-500/20 truncate">
            <User className="w-3 h-3 text-cyan-400 shrink-0" />
            {playerName}
          </span>
        </div>
      </div>

      <div className="flex-1 relative bg-transparent flex items-center justify-center w-full h-full touch-none overflow-hidden" id="game-viewport">
        {gameStatus === 'ready' ? (
          <div className="max-w-md w-full glass p-8 sm:p-12 rounded-[2.5rem] shadow-2xl text-center space-y-8 sm:space-y-10 animate-in fade-in zoom-in duration-500 mx-4 border-white/10">
            <div className="inline-flex items-center justify-center w-20 h-20 sm:w-24 sm:h-24 bg-cyan-500/20 text-cyan-400 rounded-[2rem] border border-cyan-500/30 animate-pulse neon-border shadow-[0_0_40px_rgba(6,182,212,0.2)]">
              <Play className="w-10 h-10 sm:w-12 sm:h-12 fill-cyan-400 text-cyan-400" />
            </div>

            <div className="space-y-3">
              <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tighter neon-text font-sans uppercase italic">Startklar?</h1>
              <p className="text-slate-400 text-sm sm:text-base leading-relaxed max-w-xs mx-auto font-medium">
                Bezwinge die KI-Schlangen und dominiere das Spielfeld.
              </p>
            </div>

            <button
              onClick={initGame}
              className="w-full bg-gradient-to-r from-cyan-600 to-cyan-400 hover:from-cyan-500 hover:to-cyan-300 text-white font-black py-5 sm:py-6 px-10 rounded-2xl shadow-[0_0_50px_rgba(6,182,212,0.4)] hover:shadow-[0_0_60px_rgba(6,182,212,0.6)] transition-all transform hover:scale-[1.03] active:scale-[0.97] cursor-pointer uppercase tracking-[0.25em] text-base neon-border"
            >
              SPIEL STARTEN
            </button>
          </div>
        ) : (
          <div className="absolute inset-0 w-full h-full bg-[#05080f]">
            <GameBoard
              snakes={snakes}
              food={food}
              mySnakeId={mySnakeIdRef.current}
              arenaWidth={ARENA_WIDTH}
              arenaHeight={ARENA_HEIGHT}
              onAngleChange={handleAngleChange}
              onBoostChange={handleBoostChange}
              gameStatus={gameStatus}
              onRestart={handleRestart}
              onRevive={handleRevive}
              onBackToMenu={onBack}
              theme={theme}
              isMobile={isMobile}
            />
          </div>
        )}
      </div>
    </div>
  );
}
