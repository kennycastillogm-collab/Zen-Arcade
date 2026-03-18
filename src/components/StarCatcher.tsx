import React, { useEffect, useRef, useState, useCallback } from 'react';
import { initAudio, playNote, playLevelUpSound } from '../utils/audio';
import { motion, AnimatePresence } from 'motion/react';
import { Trophy, Sparkles, Play, X } from 'lucide-react';
import { GameProps } from './BubbleGame';

interface Star {
  id: number;
  x: number;
  y: number;
  speed: number;
  size: number;
  caught: boolean;
}

export default function StarCatcher({ onWin, onExit }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [showReward, setShowReward] = useState<string | null>(null);
  
  const gameState = useRef({
    stars: [] as Star[],
    catcherX: 0,
    catcherWidth: 100,
    score: 0,
    level: 1,
    spawnTimer: 0,
    starIdCounter: 0,
    width: 0,
    height: 0,
    lastTime: 0,
  });

  const startGame = () => {
    initAudio();
    setIsPlaying(true);
    setScore(0);
    setLevel(1);
    gameState.current = {
      ...gameState.current,
      stars: [],
      score: 0,
      level: 1,
      spawnTimer: 0,
      catcherX: gameState.current.width / 2,
      lastTime: performance.now(),
    };
  };

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    gameState.current.catcherX = (e.clientX - rect.left) * scaleX;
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
        if (gameState.current.catcherX === 0) {
          gameState.current.catcherX = canvas.width / 2;
        }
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
      
      ctx.clearRect(0, 0, state.width, state.height);
      
      // Background
      const gradient = ctx.createLinearGradient(0, 0, 0, state.height);
      gradient.addColorStop(0, '#0f172a'); // slate-900
      gradient.addColorStop(1, '#1e1b4b'); // indigo-950
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, state.width, state.height);
      
      // Spawn stars
      state.spawnTimer -= dt;
      const spawnRate = Math.max(0.3, 1.5 - state.level * 0.1);
      if (state.spawnTimer <= 0) {
        state.stars.push({
          id: state.starIdCounter++,
          x: Math.random() * (state.width - 20) + 10,
          y: -20,
          speed: (Math.random() * 100 + 100) * (1 + state.level * 0.1),
          size: Math.random() * 4 + 4,
          caught: false,
        });
        state.spawnTimer = spawnRate;
      }
      
      // Draw and update stars
      state.stars = state.stars.filter(star => {
        if (star.caught) return false;
        star.y += star.speed * dt;
        
        // Collision with catcher
        const catcherY = state.height - 40;
        if (
          star.y + star.size >= catcherY &&
          star.y - star.size <= catcherY + 20 &&
          star.x >= state.catcherX - state.catcherWidth / 2 &&
          star.x <= state.catcherX + state.catcherWidth / 2
        ) {
          star.caught = true;
          state.score += 10;
          playNote(400 + Math.random() * 400, 'sine', 0.1, 0.1);
          
          const newLevel = Math.floor(state.score / 100) + 1;
          if (newLevel > state.level) {
            if (newLevel >= 10) {
              playLevelUpSound();
              onWin();
              return false;
            }
            state.level = newLevel;
            playLevelUpSound();
            setShowReward(`Level ${newLevel}!`);
            setTimeout(() => setShowReward(null), 2000);
          }
          
          setScore(state.score);
          setLevel(state.level);
          return false;
        }
        
        // Draw star
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a'; // yellow-200
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0; // reset
        
        return star.y < state.height + 20;
      });
      
      // Draw catcher
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.roundRect(state.catcherX - state.catcherWidth / 2, state.height - 40, state.catcherWidth, 20, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    
    animationFrameId = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying, onWin]);

  return (
    <div className="relative w-full h-full bg-slate-900 overflow-hidden flex flex-col">
      <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-10 pointer-events-none">
        <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-3 border border-white/10 shadow-lg">
          <Trophy className="w-5 h-5 text-yellow-400" />
          <span className="text-white font-mono text-xl font-bold">{score}</span>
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

      <div className="flex-1 relative w-full h-full">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerMove}
          className="w-full h-full touch-none cursor-ew-resize"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        />
        
        <AnimatePresence>
          {!isPlaying && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm z-20"
            >
              <div className="bg-white/10 border border-white/20 p-8 rounded-3xl shadow-2xl max-w-sm w-full mx-4 text-center flex flex-col items-center">
                <div className="w-20 h-20 bg-gradient-to-tr from-indigo-500 to-blue-500 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-blue-500/30">
                  <Sparkles className="w-10 h-10 text-white" />
                </div>
                <h1 className="text-3xl font-bold text-white mb-2">Star Catcher</h1>
                <p className="text-slate-300 mb-8 text-sm">Drag the pad to catch falling stars. Relax and enjoy the night sky.</p>
                <button onClick={startGame} className="w-full py-4 bg-white text-slate-900 rounded-2xl font-bold text-lg hover:bg-slate-100 transition-colors flex items-center justify-center gap-2 shadow-xl pointer-events-auto">
                  <Play className="w-5 h-5" /> Start Playing
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showReward && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5, y: 50 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 1.5 }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
            >
              <div className="text-6xl md:text-8xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-300 to-indigo-500 drop-shadow-[0_0_30px_rgba(99,102,241,0.8)] italic">
                {showReward}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
