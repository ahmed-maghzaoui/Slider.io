import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { Snake, Food, Lobby, ChatMessage, Point } from './src/types';

const app = express();
const server = http.createServer(app);
const PORT = 3000;

app.use(express.json());

// Users database file
const USERS_FILE = path.join(process.cwd(), 'users.json');

// Helper: Read users
async function readUsers(): Promise<{ [username: string]: string }> {
  try {
    if (!fs.existsSync(USERS_FILE)) {
      return {};
    }
    const data = await fs.promises.readFile(USERS_FILE, 'utf-8');
    return JSON.parse(data || '{}');
  } catch (error) {
    console.error('Error reading users file:', error);
    return {};
  }
}

// Helper: Save users
async function saveUsers(users: { [username: string]: string }) {
  try {
    await fs.promises.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
  } catch (error) {
    console.error('Error writing users file:', error);
  }
}

// --- REST API ENDPOINTS ---

// Auth Register
app.post('/api/auth/register', async (req, res) => {
  const { username } = req.body;
  if (!username) {
    return res.status(400).json({ success: false, error: 'Benutzername ist erforderlich.' });
  }

  const cleanName = username.trim();
  if (cleanName.length < 3) {
    return res.status(400).json({ success: false, error: 'Der Name muss mindestens 3 Zeichen lang sein.' });
  }

  res.json({
    success: true,
    username: cleanName,
    token: `token-${cleanName}-${Date.now()}`
  });
});

// Auth Login
app.post('/api/auth/login', async (req, res) => {
  const { username } = req.body;
  if (!username) {
    return res.status(400).json({ success: false, error: 'Benutzername ist erforderlich.' });
  }

  const cleanName = username.trim();
  if (cleanName.length < 3) {
    return res.status(400).json({ success: false, error: 'Der Name muss mindestens 3 Zeichen lang sein.' });
  }

  res.json({
    success: true,
    username: cleanName,
    token: `token-${cleanName}-${Date.now()}`
  });
});

// --- MULTIPLAYER ROOMS & GAME LOGIC STATE ---

const lobbies: { [id: string]: Lobby } = {};
const activeGames: {
  [lobbyId: string]: {
    snakes: { [id: string]: Snake };
    food: Food[];
    intervalId: NodeJS.Timeout | null;
    arenaWidth: number;
    arenaHeight: number;
    chat: ChatMessage[];
  };
} = {};

// Keep track of WS client info
interface ClientInfo {
  ws: WebSocket;
  id: string;
  name: string;
  lobbyId: string | null;
}
const clients = new Map<string, ClientInfo>();

// Create WebSocket server
const wss = new WebSocketServer({ noServer: true });

// Handle WebSocket connection upgrade
server.on('upgrade', (request, socket, head) => {
  if (request.url?.startsWith('/ws')) {
    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  } else {
    // Let other handlers or Express deal with it
  }
});

// Arena config
const MULTIPLAYER_ARENA_WIDTH = 2500;
const MULTIPLAYER_ARENA_HEIGHT = 2500;
const INITIAL_SNAKE_LENGTH = 12;
const FOOD_COUNT = 300;
const MAX_FOOD_COUNT = 450;

const SNAKE_COLORS = [
  '#f43f5e', '#8b5cf6', '#3b82f6', '#06b6d4', '#10b981', '#84cc16', '#eab308', '#f97316'
];

// Helper: Broadcast to lobby
function broadcastToLobby(lobbyId: string, message: any) {
  const lobby = lobbies[lobbyId];
  if (!lobby) return;

  const payload = JSON.stringify(message);
  clients.forEach((client) => {
    if (client.lobbyId === lobbyId) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  });
}

// Helper: Broadcast public lobbies list to all players browsing main menu
function broadcastPublicLobbies() {
  const publicLobbies = Object.values(lobbies);
  const payload = JSON.stringify({
    type: 'lobbies_list',
    lobbies: publicLobbies
  });

  clients.forEach((client) => {
    if (!client.lobbyId) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  });
}

// Helper: Spawn server food
function spawnServerFood(id: string, customPoint?: Point, isLoot = false): Food {
  const size = isLoot ? 4 + Math.random() * 5 : 2 + Math.random() * 3.5;
  return {
    id,
    x: customPoint?.x || 100 + Math.random() * (MULTIPLAYER_ARENA_WIDTH - 200),
    y: customPoint?.y || 100 + Math.random() * (MULTIPLAYER_ARENA_HEIGHT - 200),
    value: isLoot ? Math.floor(size * 2) : Math.floor(size),
    color: SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)],
    size,
  };
}

// Helper: Create server snake
function createServerSnake(id: string, name: string, isBot = false, color?: string): Snake {
  const angle = Math.random() * Math.PI * 2;
  const startX = 300 + Math.random() * (MULTIPLAYER_ARENA_WIDTH - 600);
  const startY = 300 + Math.random() * (MULTIPLAYER_ARENA_HEIGHT - 600);
  
  const segments: Point[] = [];
  for (let i = 0; i < INITIAL_SNAKE_LENGTH; i++) {
    segments.push({
      x: startX - Math.cos(angle) * i * 14,
      y: startY - Math.sin(angle) * i * 14
    });
  }

  return {
    id,
    name,
    color: color || SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)],
    segments,
    score: segments.length,
    angle,
    speed: 4.5,
    isBoosting: false,
    isAlive: true,
    isBot
  };
}

// Server Physics Loop for an active Lobby Game (runs at 25Hz - 40ms ticks)
function startServerGameLoop(lobbyId: string) {
  const game = activeGames[lobbyId];
  if (!game) return;

  // Populate initial food
  for (let i = 0; i < FOOD_COUNT; i++) {
    game.food.push(spawnServerFood(`food-${i}`));
  }

  // Populate bots to make multiplayer lobbies super active!
  const botCount = 8;
  for (let i = 0; i < botCount; i++) {
    const botId = `bot-${lobbyId}-${i}-${Math.random()}`;
    game.snakes[botId] = createServerSnake(botId, `Bot_${i + 1} (BOT)`, true);
  }

  const loop = () => {
    const activeGame = activeGames[lobbyId];
    if (!activeGame) return;

    let snakesList = Object.values(activeGame.snakes);
    let foodList = [...activeGame.food];

    // 1. Bot AI steering & Obstacle Avoidance
    snakesList = snakesList.map((snake) => {
      if (!snake.isAlive) return snake;

      let angle = snake.angle;
      let isBoosting = snake.isBoosting;
      const head = snake.segments[0];

      if (snake.isBot) {
        // 1. Bot Steering Logic: Smart seeking and avoidance
        let targetAngle = snake.angle;
        let needsToSteer = false;
        
        let nearestFood: Food | null = null;
        let minDist = 400;
        foodList.forEach((f) => {
          const d = Math.hypot(f.x - head.x, f.y - head.y);
          if (d < minDist) {
            minDist = d;
            nearestFood = f;
          }
        });

        if (nearestFood) {
          targetAngle = Math.atan2(nearestFood.y - head.y, nearestFood.x - head.x);
        }

        // Avoid boundaries (Predictive)
        const wallMargin = 150;
        if (head.x < wallMargin) targetAngle = 0;
        else if (head.x > MULTIPLAYER_ARENA_WIDTH - wallMargin) targetAngle = Math.PI;
        if (head.y < wallMargin) targetAngle = Math.PI / 2;
        else if (head.y > MULTIPLAYER_ARENA_HEIGHT - wallMargin) targetAngle = -Math.PI / 2;

        // Avoid other snakes (Highest priority)
        for (const other of snakesList) {
          if (!other.isAlive || other.id === snake.id) continue;
          // Check every few segments for performance
          for (let sIdx = 0; sIdx < other.segments.length; sIdx += 4) {
            const seg = other.segments[sIdx];
            const d = Math.hypot(seg.x - head.x, seg.y - head.y);
            if (d < 110) {
              const angleToSeg = Math.atan2(seg.y - head.y, seg.x - head.x);
              targetAngle = angleToSeg + Math.PI; 
              needsToSteer = true;
              break;
            }
          }
          if (needsToSteer) break;
        }

        // Smoothly rotate towards targetAngle
        let angleDiff = targetAngle - snake.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        const turnRate = needsToSteer ? 0.12 : 0.08;
        angle += Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), turnRate);

        if (needsToSteer && Math.random() < 0.15) isBoosting = true;
        if (!needsToSteer && isBoosting && Math.random() < 0.03) isBoosting = false;
      }

      // 2. Movement & Boosting Costs
      const speed = isBoosting ? 6.5 : 3.2;
      let segments = [...snake.segments];
      let score = snake.score;

      if (isBoosting && score > INITIAL_SNAKE_LENGTH && Math.random() < 0.15) {
        const droppedPt = segments.pop();
        if (droppedPt) {
          foodList.push(spawnServerFood(`food-drop-${Date.now()}-${Math.random()}`, droppedPt, true));
        }
        score = Math.max(INITIAL_SNAKE_LENGTH, score - 1);
      }

      const newHead = {
        x: head.x + Math.cos(angle) * speed,
        y: head.y + Math.sin(angle) * speed
      };

      let isAlive: boolean = snake.isAlive;
      if (newHead.x < 5 || newHead.x > MULTIPLAYER_ARENA_WIDTH - 5 || newHead.y < 5 || newHead.y > MULTIPLAYER_ARENA_HEIGHT - 5) {
        isAlive = false;
      }

      if (isAlive) {
        segments.unshift(newHead);
        if (segments.length > score) {
          segments.pop();
        }
      }

      return {
        ...snake,
        angle,
        isBoosting,
        isAlive,
        segments,
        score
      };
    });

    // 3. Process Food Eating
    snakesList = snakesList.map((snake) => {
      if (!snake.isAlive || snake.segments.length === 0) return snake;
      const head = snake.segments[0];
      const baseRadius = 14 + Math.min(18, Math.log2(1 + snake.score / 50) * 3);
      let score = snake.score;

      foodList = foodList.filter((f) => {
        const dist = Math.hypot(f.x - head.x, f.y - head.y);
        if (dist < baseRadius + f.size + 4) {
          score += f.value;
          return false; // Eat food
        }
        return true;
      });

      return {
        ...snake,
        score
      };
    });

    // 4. Handle Collisions
    const deadSnakeIds: string[] = [];
    snakesList.forEach((snakeA) => {
      if (!snakeA.isAlive) return;
      const headA = snakeA.segments[0];
      const headRadius = 14 + Math.min(18, Math.log2(1 + snakeA.score / 50) * 3);

      snakesList.forEach((snakeB) => {
        if (!snakeB.isAlive || snakeA.id === snakeB.id) return;
        const bBaseRadius = 14 + Math.min(18, Math.log2(1 + snakeB.score / 50) * 3);

        snakeB.segments.forEach((segB, idx) => {
          const dist = Math.hypot(segB.x - headA.x, segB.y - headA.y);
          const bodyRadius = bBaseRadius * (1 - (idx / snakeB.segments.length) * 0.25);
          if (dist < (headRadius * 0.85) + (bodyRadius * 0.85)) {
            deadSnakeIds.push(snakeA.id);
          }
        });
      });
    });

    // Apply deaths & spawn loot
    snakesList = snakesList.map((snake) => {
      if (deadSnakeIds.includes(snake.id)) {
        // Drop loot
        snake.segments.forEach((seg, index) => {
          if (index % 3 === 0) {
            foodList.push(
              spawnServerFood(
                `loot-${snake.id}-${index}-${Date.now()}`,
                {
                  x: seg.x + (Math.random() - 0.5) * 15,
                  y: seg.y + (Math.random() - 0.5) * 15
                },
                true
              )
            );
          }
        });

        // Notify client if it's a player
        if (!snake.isBot) {
          const client = clients.get(snake.id);
          if (client && client.ws.readyState === WebSocket.OPEN) {
            client.ws.send(JSON.stringify({ type: 'player_death', score: snake.score }));
          }
        }

        return {
          ...snake,
          isAlive: false,
          segments: []
        };
      }
      return snake;
    });

    // Clean dead bots and respawn
    snakesList = snakesList.map((snake) => {
      if (!snake.isAlive && snake.isBot) {
        return createServerSnake(snake.id, snake.name, true);
      }
      return snake;
    });

    // Refill standard food
    while (foodList.length < FOOD_COUNT) {
      foodList.push(spawnServerFood(`food-refill-${foodList.length}-${Date.now()}`));
    }
    // Random additional food spawn
    if (foodList.length < MAX_FOOD_COUNT && Math.random() < 0.1) {
      foodList.push(spawnServerFood(`food-random-${Date.now()}`));
    }

    // Save state back
    const updatedSnakes: { [id: string]: Snake } = {};
    snakesList.forEach((s) => {
      if (s.isAlive || !s.isBot) { // keep dead player snakes in state so they can spectate / see score
        updatedSnakes[s.id] = s;
      }
    });

    activeGame.snakes = updatedSnakes;
    activeGame.food = foodList;

    // Check if lobby is completely empty of active players
    const humanPlayers = Object.values(updatedSnakes).filter((s) => !s.isBot);
    const hasActiveHumans = humanPlayers.some((p) => p.isAlive);

    // Broadcast current Game State to room
    broadcastToLobby(lobbyId, {
      type: 'game_update',
      snakes: updatedSnakes,
      food: foodList
    });
  };

  // Run at 25Hz (40ms interval)
  const intervalId = setInterval(loop, 40);
  game.intervalId = intervalId;
}

// Stop game loop and clean up room
function stopServerGameLoop(lobbyId: string) {
  const game = activeGames[lobbyId];
  if (game) {
    if (game.intervalId) {
      clearInterval(game.intervalId);
    }
    delete activeGames[lobbyId];
  }
}

// --- WEBSOCKET EVENT MESSAGES HANDLER ---

wss.on('connection', (ws: WebSocket) => {
  const clientId = `player-${Math.random().toString(36).substr(2, 9)}`;
  let clientInfo: ClientInfo = {
    ws,
    id: clientId,
    name: 'Unbekannt',
    lobbyId: null
  };
  clients.set(clientId, clientInfo);

  // Send initial client identity information
  ws.send(JSON.stringify({
    type: 'init',
    clientId
  }));

  // Send current lobbies
  broadcastPublicLobbies();

  ws.on('message', (messageRaw: string) => {
    try {
      const msg = JSON.parse(messageRaw);

      switch (msg.type) {
        case 'set_name': {
          clientInfo.name = msg.name;
          broadcastPublicLobbies();
          break;
        }

        case 'create_lobby': {
          const lobbyId = Math.random().toString(36).substr(2, 6).toUpperCase();
          const lobby: Lobby = {
            id: lobbyId,
            name: msg.name,
            ownerId: clientId,
            ownerName: clientInfo.name,
            players: [{ id: clientId, name: clientInfo.name, isReady: false }],
            isPrivate: msg.isPrivate || false,
            maxPlayers: 8,
            status: 'waiting'
          };

          lobbies[lobbyId] = lobby;
          clientInfo.lobbyId = lobbyId;

          ws.send(JSON.stringify({ type: 'lobby_created', lobby }));
          broadcastPublicLobbies();
          break;
        }

        case 'join_lobby': {
          const targetLobbyId = msg.lobbyId;
          const lobby = lobbies[targetLobbyId];

          if (!lobby) {
            ws.send(JSON.stringify({ type: 'error', message: 'Lobby existiert nicht.' }));
            break;
          }

          if (lobby.players.length >= lobby.maxPlayers) {
            ws.send(JSON.stringify({ type: 'error', message: 'Lobby ist voll.' }));
            break;
          }

          if (lobby.status === 'playing') {
            ws.send(JSON.stringify({ type: 'error', message: 'Spiel läuft bereits.' }));
            break;
          }

          // Join
          lobby.players.push({ id: clientId, name: clientInfo.name, isReady: false });
          clientInfo.lobbyId = targetLobbyId;

          // Notify lobby chat
          const chatMsg: ChatMessage = {
            id: `chat-${Date.now()}-${Math.random()}`,
            senderName: 'System',
            text: `*** ${clientInfo.name} ist der Lobby beigetreten ***`,
            timestamp: Date.now(),
            isSystem: true
          };

          if (!activeGames[targetLobbyId]) {
            activeGames[targetLobbyId] = { snakes: {}, food: [], intervalId: null, arenaWidth: MULTIPLAYER_ARENA_WIDTH, arenaHeight: MULTIPLAYER_ARENA_HEIGHT, chat: [] };
          }
          activeGames[targetLobbyId].chat.push(chatMsg);

          broadcastToLobby(targetLobbyId, {
            type: 'lobby_update',
            lobby,
            chat: activeGames[targetLobbyId].chat
          });
          broadcastPublicLobbies();
          break;
        }

        case 'leave_lobby': {
          const lid = clientInfo.lobbyId;
          if (!lid) break;

          const lobby = lobbies[lid];
          if (lobby) {
            lobby.players = lobby.players.filter((p) => p.id !== clientId);

            const chatMsg: ChatMessage = {
              id: `chat-${Date.now()}-${Math.random()}`,
              senderName: 'System',
              text: `*** ${clientInfo.name} hat die Lobby verlassen ***`,
              timestamp: Date.now(),
              isSystem: true
            };
            activeGames[lid]?.chat.push(chatMsg);

            if (lobby.players.length === 0) {
              stopServerGameLoop(lid);
              delete lobbies[lid];
            } else {
              // If owner left, reassign owner
              if (lobby.ownerId === clientId) {
                const nextOwner = lobby.players[0];
                lobby.ownerId = nextOwner.id;
                lobby.ownerName = nextOwner.name;
              }

              broadcastToLobby(lid, {
                type: 'lobby_update',
                lobby,
                chat: activeGames[lid]?.chat || []
              });
            }
          }

          clientInfo.lobbyId = null;
          ws.send(JSON.stringify({ type: 'left_lobby' }));
          broadcastPublicLobbies();
          break;
        }

        case 'toggle_ready': {
          const lid = clientInfo.lobbyId;
          if (!lid) break;

          const lobby = lobbies[lid];
          if (lobby) {
            lobby.players = lobby.players.map((p) => {
              if (p.id === clientId) {
                return { ...p, isReady: !p.isReady };
              }
              return p;
            });

            broadcastToLobby(lid, {
              type: 'lobby_update',
              lobby,
              chat: activeGames[lid]?.chat || []
            });
          }
          break;
        }

        case 'send_chat': {
          const lid = clientInfo.lobbyId;
          if (!lid) break;

          const chatMsg: ChatMessage = {
            id: `chat-${Date.now()}-${Math.random()}`,
            senderName: clientInfo.name,
            text: msg.text,
            timestamp: Date.now()
          };

          if (activeGames[lid]) {
            activeGames[lid].chat.push(chatMsg);
            // keep chat size tidy
            if (activeGames[lid].chat.length > 50) {
              activeGames[lid].chat.shift();
            }

            broadcastToLobby(lid, {
              type: 'chat_message',
              chat: activeGames[lid].chat
            });
          }
          break;
        }

        case 'start_game': {
          const lid = clientInfo.lobbyId;
          if (!lid) break;

          const lobby = lobbies[lid];
          if (lobby && lobby.ownerId === clientId) {
            lobby.status = 'playing';

            // Initialize game room state
            const game = activeGames[lid] || { snakes: {}, food: [], intervalId: null, arenaWidth: MULTIPLAYER_ARENA_WIDTH, arenaHeight: MULTIPLAYER_ARENA_HEIGHT, chat: [] };
            
            // Create server snakes for all lobby players
            lobby.players.forEach((p, idx) => {
              game.snakes[p.id] = createServerSnake(p.id, p.name, false, SNAKE_COLORS[idx % SNAKE_COLORS.length]);
            });

            // Add some bots to fill the arena (e.g., up to 10 snakes total)
            const botCountNeeded = Math.max(0, 10 - lobby.players.length);
            for (let i = 0; i < botCountNeeded; i++) {
              const botId = `bot-${lid}-${Date.now()}-${i}`;
              game.snakes[botId] = createServerSnake(botId, `Bot ${i + 1}`, true, SNAKE_COLORS[Math.floor(Math.random() * SNAKE_COLORS.length)]);
            }

            activeGames[lid] = game;

            // Broadcast that game has started
            broadcastToLobby(lid, { type: 'game_started', lobby });
            broadcastPublicLobbies();

            // Trigger the server tick interval for physics
            startServerGameLoop(lid);
          }
          break;
        }

        case 'angle_change': {
          const lid = clientInfo.lobbyId;
          if (!lid || !activeGames[lid]) break;

          const snake = activeGames[lid].snakes[clientId];
          if (snake && snake.isAlive) {
            snake.angle = msg.angle;
          }
          break;
        }

        case 'boost_change': {
          const lid = clientInfo.lobbyId;
          if (!lid || !activeGames[lid]) break;

          const snake = activeGames[lid].snakes[clientId];
          if (snake && snake.isAlive) {
            snake.isBoosting = msg.isBoosting;
          }
          break;
        }

        case 'update_lobby_settings': {
          const lid = clientInfo.lobbyId;
          if (!lid) break;
          const lobby = lobbies[lid];
          if (lobby && lobby.ownerId === clientId) {
            lobby.isPrivate = msg.isPrivate;
            broadcastToLobby(lid, { type: 'lobby_update', lobby, chat: activeGames[lid]?.chat || [] });
            broadcastPublicLobbies();
          }
          break;
        }

        case 'revive_player': {
          const lid = clientInfo.lobbyId;
          if (!lid || !activeGames[lid]) break;

          const snake = activeGames[lid].snakes[clientId];
          if (snake && !snake.isAlive) {
            // Revive with half score (penalty)
            const newScore = Math.max(INITIAL_SNAKE_LENGTH, Math.floor(msg.lastScore * 0.5));
            const revivedSnake = createServerSnake(clientId, clientInfo.name, false, snake.color);
            revivedSnake.score = newScore;
            
            activeGames[lid].snakes[clientId] = revivedSnake;
            
            ws.send(JSON.stringify({ type: 'revive_success' }));
          }
          break;
        }

        case 'restart_game': {
          const lid = clientInfo.lobbyId;
          if (!lid) break;

          const lobby = lobbies[lid];
          if (lobby && lobby.ownerId === clientId) {
            // Stop current physics loop
            stopServerGameLoop(lid);

            // Set back to waiting
            lobby.status = 'waiting';
            lobby.players = lobby.players.map((p) => ({ ...p, isReady: false }));

            // Notify clients
            broadcastToLobby(lid, { type: 'game_reset', lobby });
            broadcastPublicLobbies();
          }
          break;
        }
      }
    } catch (e) {
      console.error('Error handling WS message:', e);
    }
  });

  ws.on('close', () => {
    // Clean up player from lobby
    const lid = clientInfo.lobbyId;
    if (lid) {
      const lobby = lobbies[lid];
      if (lobby) {
        lobby.players = lobby.players.filter((p) => p.id !== clientId);

        if (lobby.players.length === 0) {
          stopServerGameLoop(lid);
          delete lobbies[lid];
        } else {
          // Send leave chat update
          const chatMsg: ChatMessage = {
            id: `chat-${Date.now()}-${Math.random()}`,
            senderName: 'System',
            text: `*** ${clientInfo.name} hat das Spiel verlassen (Verbindung getrennt) ***`,
            timestamp: Date.now(),
            isSystem: true
          };
          activeGames[lid]?.chat.push(chatMsg);

          if (lobby.ownerId === clientId) {
            const nextOwner = lobby.players[0];
            lobby.ownerId = nextOwner.id;
            lobby.ownerName = nextOwner.name;
          }

          broadcastToLobby(lid, {
            type: 'lobby_update',
            lobby,
            chat: activeGames[lid]?.chat || []
          });
        }
      }
    }

    clients.delete(clientId);
    broadcastPublicLobbies();
    console.log(`Connection closed for client ${clientId}`);
  });
});

// --- VITE MIDDLEWARE SETUP ---

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Use the standard HTTP server instance that has both Express and WebSockets attached
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
