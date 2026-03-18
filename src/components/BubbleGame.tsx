import React, { useEffect, useRef, useState, useCallback } from 'react';
import { initAudio, playPopSound, playRewardSound, playLevelUpSound } from '../utils/audio';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Sparkles, Zap, Play, X } from 'lucide-react';

interface Bubble {
  id: number;
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  phase: number;
  color: string;
  type: 'normal' | 'gold' | 'rainbow';
  popped: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}

const COLORS = [
  'rgba(255, 182, 193, 0.8)', // Light pink
  'rgba(173, 216, 230, 0.8)', // Light blue
  'rgba(152, 251, 152, 0.8)', // Pale green
  'rgba(221, 160, 221, 0.8)', // Plum
  'rgba(255, 253, 208, 0.8)', // Cream
];

export interface GameProps {
  onWin: () => void;
  onExit: () => void;
}

export default function BubbleGame({ onWin, onExit }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [level, setLevel] = useState(1);
  const [showReward, setShowReward] = useState<string | null>(null);
  
  const gameState = useRef({
    bubbles: [] as Bubble[],
    particles: [] as Particle[],
    texts: [] as FloatingText[],
    score: 0,
    combo: 0,
    comboTimer: 0,
    level: 1,
    bubbleSpawnTimer: 0,
    bubbleIdCounter: 0,
    textIdCounter: 0,
    width: 0,
    height: 0,
    lastTime: 0,
  });

  const startGame = () => {
    initAudio();
    setIsPlaying(true);
    setScore(0);
    setCombo(0);
    setLevel(1);
    gameState.current = {
      ...gameState.current,
      bubbles: [],
      particles: [],
      texts: [],
      score: 0,
      combo: 0,
      comboTimer: 0,
      level: 1,
      bubbleSpawnTimer: 0,
      lastTime: performance.now(),
    };
  };

  const spawnBubble = () => {
    const { width, height, level } = gameState.current;
    const radius = Math.random() * 20 + 20;
    const x = Math.random() * (width - radius * 2) + radius;
    const y = height + radius;
    
    // Determine type
    const rand = Math.random();
    let type: 'normal' | 'gold' | 'rainbow' = 'normal';
    let color = COLORS[Math.floor(Math.random() * COLORS.length)];
    
    if (rand > 0.95) {
      type = 'rainbow';
      color = 'rgba(255, 255, 255, 0.9)';
    } else if (rand > 0.85) {
      type = 'gold';
      color = 'rgba(255, 215, 0, 0.9)';
    }

    const speedY = (Math.random() * 1.5 + 1) * (1 + level * 0.1);
    const speedX = (Math.random() - 0.5) * 2;

    gameState.current.bubbles.push({
      id: gameState.current.bubbleIdCounter++,
      x,
      y,
      radius,
      speedY,
      speedX,
      phase: Math.random() * Math.PI * 2,
      color,
      type,
      popped: false,
    });
  };

  const spawnParticles = (x: number, y: number, color: string, count: number) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 5 + 2;
      gameState.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        maxLife: Math.random() * 0.5 + 0.5,
        color,
        size: Math.random() * 4 + 2,
      });
    }
  };

  const spawnText = (x: number, y: number, text: string, color: string, scale: number = 1) => {
    gameState.current.texts.push({
      id: gameState.current.textIdCounter++,
      x,
      y,
      text,
      life: 1,
      maxLife: 1,
      color,
      scale,
    });
  };

  const handleInteraction = useCallback((clientX: number, clientY: number) => {
    if (!isPlaying) return;
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    
    let hit = false;
    
    // Iterate backwards to hit top bubbles first
    for (let i = gameState.current.bubbles.length - 1; i >= 0; i--) {
      const b = gameState.current.bubbles[i];
      if (b.popped) continue;
      
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      
      if (dist <= b.radius) {
        // Hit!
        b.popped = true;
        hit = true;
        
        let points = 10;
        let pColor = b.color;
        
        if (b.type === 'gold') {
          points = 50;
          pColor = '#FFD700';
          playRewardSound();
          spawnText(b.x, b.y, "GOLD!", pColor, 1.5);
        } else if (b.type === 'rainbow') {
          points = 100;
          pColor = '#FF00FF';
          playRewardSound();
          spawnText(b.x, b.y, "RAINBOW!", pColor, 1.5);
          // Pop all normal bubbles on screen
          gameState.current.bubbles.forEach(ob => {
            if (!ob.popped && ob.type === 'normal') {
              ob.popped = true;
              spawnParticles(ob.x, ob.y, ob.color, 5);
              gameState.current.score += 10;
            }
          });
        } else {
          playPopSound(1 + Math.min(gameState.current.combo * 0.05, 1));
        }
        
        // Combo logic
        gameState.current.combo += 1;
        gameState.current.comboTimer = 2; // 2 seconds to keep combo
        
        const comboMult = Math.floor(gameState.current.combo / 5) + 1;
        const totalPoints = points * comboMult;
        
        gameState.current.score += totalPoints;
        
        spawnParticles(b.x, b.y, pColor, b.type === 'normal' ? 10 : 30);
        spawnText(b.x, b.y, `+${totalPoints}`, pColor);
        
        if (gameState.current.combo > 0 && gameState.current.combo % 10 === 0) {
           spawnText(gameState.current.width / 2, gameState.current.height / 2, `${gameState.current.combo} COMBO!`, '#FF4500', 2);
           playRewardSound();
        }
        
        // Level up logic
        const newLevel = Math.floor(gameState.current.score / 500) + 1;
        if (newLevel > gameState.current.level) {
          if (newLevel >= 10) {
            playLevelUpSound();
            onWin();
            return;
          }
          gameState.current.level = newLevel;
          playLevelUpSound();
          setShowReward(`Level ${newLevel}!`);
          setTimeout(() => setShowReward(null), 2000);
        }
        
        setScore(gameState.current.score);
        setCombo(gameState.current.combo);
        setLevel(gameState.current.level);
        
        break; // Only pop one bubble per click
      }
    }
    
    if (!hit) {
      // Missed, reset combo
      gameState.current.combo = 0;
      setCombo(0);
    }
  }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
        gameState.current.width = canvas.width;
        gameState.current.height = canvas.height;
      }
    };
    
    window.addEventListener('resize', resize);
    resize();
    
    let animationFrameId: number;
    
    const loop = (time: number) => {
      animationFrameId = requestAnimationFrame(loop);
      
      if (!isPlaying) return;
      
      const dt = (time - gameState.current.lastTime) / 1000;
      gameState.current.lastTime = time;
      
      const state = gameState.current;
      
      // Clear canvas
      ctx.clearRect(0, 0, state.width, state.height);
      
      // Draw background gradient
      const gradient = ctx.createLinearGradient(0, 0, 0, state.height);
      gradient.addColorStop(0, '#1a1a2e');
      gradient.addColorStop(1, '#16213e');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, state.width, state.height);
      
      // Update and draw bubbles
      state.bubbleSpawnTimer -= dt;
      const spawnRate = Math.max(0.2, 1 - state.level * 0.1);
      if (state.bubbleSpawnTimer <= 0) {
        spawnBubble();
        state.bubbleSpawnTimer = spawnRate;
      }
      
      state.bubbles = state.bubbles.filter(b => {
        if (b.popped) return false;
        
        b.y -= b.speedY * 60 * dt;
        b.x += Math.sin(b.phase + time * 0.002) * b.speedX * 60 * dt;
        
        // Draw bubble
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fillStyle = b.color;
        ctx.fill();
        
        // Add a little shine
        ctx.beginPath();
        ctx.arc(b.x - b.radius * 0.3, b.y - b.radius * 0.3, b.radius * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.fill();
        
        // Outline
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.stroke();
        
        return b.y + b.radius > 0; // Keep if still on screen
      });
      
      // Update and draw particles
      state.particles = state.particles.filter(p => {
        p.x += p.vx * 60 * dt;
        p.y += p.vy * 60 * dt;
        p.vy += 0.1 * 60 * dt; // Gravity
        p.life -= dt;
        
        if (p.life > 0) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
          ctx.fillStyle = p.color;
          ctx.fill();
          return true;
        }
        return false;
      });
      
      // Update and draw texts
      state.texts = state.texts.filter(t => {
        t.y -= 30 * dt;
        t.life -= dt;
        
        if (t.life > 0) {
          ctx.save();
          ctx.translate(t.x, t.y);
          const alpha = Math.min(1, t.life * 2);
          ctx.scale(t.scale, t.scale);
          ctx.font = 'bold 24px "Inter", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = t.color;
          ctx.globalAlpha = alpha;
          
          // Shadow
          ctx.shadowColor = 'rgba(0,0,0,0.5)';
          ctx.shadowBlur = 4;
          ctx.shadowOffsetX = 2;
          ctx.shadowOffsetY = 2;
          
          ctx.fillText(t.text, 0, 0);
          ctx.restore();
          return true;
        }
        return false;
      });
      
      // Combo timer
      if (state.combo > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) {
          state.combo = 0;
          setCombo(0);
        }
      }
    };
    
    animationFrameId = requestAnimationFrame(loop);
    
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    handleInteraction(e.clientX, e.clientY);
  };

  return (
    <div className="relative w-full h-full bg-slate-900 overflow-hidden flex flex-col">
      {/* Header UI */}
      <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-10 pointer-events-none">
        <div className="flex flex-col gap-2">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-3 border border-white/10 shadow-lg">
            <Trophy className="w-5 h-5 text-yellow-400" />
            <span className="text-white font-mono text-xl font-bold">{score}</span>
          </div>
          
          <AnimatePresence>
            {combo > 1 && (
              <motion.div 
                initial={{ opacity: 0, x: -20, scale: 0.8 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="bg-orange-500/20 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-2 border border-orange-500/30 shadow-lg"
              >
                <Zap className="w-4 h-4 text-orange-400" />
                <span className="text-orange-100 font-mono font-bold">{combo}x Combo!</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        <div className="flex items-start gap-2">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-2 border border-white/10 shadow-lg">
            <Sparkles className="w-5 h-5 text-blue-400" />
            <span className="text-white font-mono font-bold">Lvl {level}</span>
          </div>
          <button onClick={onExit} className="pointer-events-auto bg-white/10 hover:bg-white/20 p-2 rounded-2xl backdrop-blur-md border border-white/10 shadow-lg transition-colors">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      {/* Game Canvas */}
      <div className="flex-1 relative w-full h-full">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          className="w-full h-full touch-none cursor-crosshair"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        />
        
        {/* Start Screen */}
        <AnimatePresence>
          {!isPlaying && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm z-20"
            >
              <div className="bg-white/10 border border-white/20 p-8 rounded-3xl shadow-2xl max-w-sm w-full mx-4 text-center flex flex-col items-center">
                <div className="w-20 h-20 bg-gradient-to-tr from-blue-500 to-purple-500 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-purple-500/30">
                  <Sparkles className="w-10 h-10 text-white" />
                </div>
                <h1 className="text-3xl font-bold text-white mb-2">Zen Bubble Pop</h1>
                <p className="text-slate-300 mb-8 text-sm">
                  Pop bubbles, build combos, and relax. Tap or click to play!
                </p>
                <button 
                  onClick={startGame}
                  className="w-full py-4 bg-white text-slate-900 rounded-2xl font-bold text-lg hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 shadow-xl pointer-events-auto"
                >
                  <Play className="w-5 h-5" />
                  Start Playing
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Reward Overlay */}
        <AnimatePresence>
          {showReward && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5, y: 50 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.5 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
            >
              <div className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 via-orange-400 to-red-500 drop-shadow-[0_0_30px_rgba(255,165,0,0.8)] italic">
                {showReward}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
