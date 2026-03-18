import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Trophy, Sparkles, Play, X, Target } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GameProps } from './BubbleGame';
import { initAudio, playNote, playLevelUpSound, playRewardSound } from '../utils/audio';

export default function NearMiss({ onWin, onExit }: GameProps) {
  const needleRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [best, setBest] = useState(() => Number(localStorage.getItem("nearMissBest")) || 0);
  const [message, setMessage] = useState("Get ready...");
  const [gameOver, setGameOver] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  const gameState = useRef({
    angle: 0,
    speed: 2.5,
    targetAngle: 0,
    targetWindow: 24,
    running: false,
    animationId: 0,
    lastTime: 0,
  });

  const normalizeAngle = (deg: number) => {
    let a = deg % 360;
    if (a < 0) a += 360;
    return a;
  };

  const getAngleDifference = (a: number, b: number) => {
    let diff = Math.abs(normalizeAngle(a) - normalizeAngle(b));
    return Math.min(diff, 360 - diff);
  };

  const setTarget = useCallback(() => {
    gameState.current.targetAngle = Math.random() * 360;
    if (targetRef.current) {
      targetRef.current.style.transform = `rotate(${gameState.current.targetAngle}deg)`;
    }
  }, []);

  const updateNeedle = useCallback(() => {
    if (needleRef.current) {
      needleRef.current.style.transform = `rotate(${gameState.current.angle}deg)`;
    }
  }, []);

  const loop = useCallback((time: number) => {
    if (!gameState.current.running) return;
    
    const dt = gameState.current.lastTime ? (time - gameState.current.lastTime) / 1000 : 1/60;
    gameState.current.lastTime = time;
    
    const speedDegPerSec = gameState.current.speed * 60;
    gameState.current.angle = normalizeAngle(gameState.current.angle + speedDegPerSec * dt);
    
    updateNeedle();
    gameState.current.animationId = requestAnimationFrame(loop);
  }, [updateNeedle]);

  const startLoop = useCallback(() => {
    cancelAnimationFrame(gameState.current.animationId);
    gameState.current.running = true;
    setIsRunning(true);
    gameState.current.lastTime = performance.now();
    gameState.current.animationId = requestAnimationFrame(loop);
  }, [loop]);

  const stopLoop = useCallback(() => {
    gameState.current.running = false;
    setIsRunning(false);
    cancelAnimationFrame(gameState.current.animationId);
  }, []);

  const resetGame = useCallback(() => {
    stopLoop();
    gameState.current.angle = 0;
    gameState.current.speed = 2.5;
    gameState.current.targetWindow = 24;
    setScore(0);
    setRound(1);
    setGameOver(false);
    setTarget();
    updateNeedle();
    setMessage("Tap STOP!");
    startLoop();
  }, [startLoop, stopLoop, setTarget, updateNeedle]);

  const handleStop = useCallback(() => {
    if (!gameState.current.running) return;

    stopLoop();

    const diff = getAngleDifference(gameState.current.angle, gameState.current.targetAngle);
    const targetWindow = gameState.current.targetWindow;

    if (diff <= targetWindow) {
      let points = 10;
      let msg = "";

      if (diff <= 4) {
        points = 25;
        msg = "Perfect hit!";
        playRewardSound();
      } else if (diff <= 8) {
        points = 18;
        msg = "Great hit!";
        playNote(600, 'sine', 0.2, 0.1);
      } else if (diff <= 14) {
        points = 12;
        msg = "Good hit!";
        playNote(500, 'sine', 0.2, 0.1);
      } else {
        points = 8;
        msg = "Barely in. Nice.";
        playNote(400, 'sine', 0.2, 0.1);
      }

      setMessage(msg);
      
      const newScore = score + points;
      setScore(newScore);

      if (newScore > best) {
        setBest(newScore);
        localStorage.setItem("nearMissBest", newScore.toString());
      }

      const newRound = round + 1;
      
      if (newRound >= 10) {
        setTimeout(() => {
          playLevelUpSound();
          onWin();
        }, 1000);
        return;
      }

      setTimeout(() => {
        setRound(newRound);
        gameState.current.speed = Math.min(gameState.current.speed + 0.3, 8);
        gameState.current.targetWindow = Math.max(gameState.current.targetWindow - 2, 6);
        setTarget();
        setMessage("Nice. Next round...");
        
        setTimeout(() => {
          setMessage("Tap STOP!");
          startLoop();
        }, 500);
      }, 1000);

    } else {
      const nearMissDistance = Math.round(diff);

      if (nearMissDistance <= targetWindow + 8) {
        setMessage(`So close... missed by ${nearMissDistance}°`);
      } else {
        setMessage(`Missed by ${nearMissDistance}°`);
      }
      playNote(150, 'sawtooth', 0.3, 0.1);
      setGameOver(true);
    }
  }, [score, round, best, onWin, startLoop, stopLoop, setTarget]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        if (gameOver) {
          resetGame();
        } else if (gameState.current.running) {
          handleStop();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleStop, resetGame, gameOver]);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(gameState.current.animationId);
    };
  }, []);

  const startGame = () => {
    initAudio();
    setIsPlaying(true);
    resetGame();
  };

  return (
    <div className="relative w-full h-full bg-[#111] overflow-hidden flex flex-col items-center justify-center font-sans text-white">
      {/* Header UI */}
      <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-10 pointer-events-none">
        <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-3 border border-white/10 shadow-lg">
          <Trophy className="w-5 h-5 text-yellow-400" />
          <span className="text-white font-mono text-xl font-bold">{score}</span>
        </div>
        <div className="flex items-start gap-2">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-2 border border-white/10 shadow-lg">
            <Sparkles className="w-5 h-5 text-blue-400" />
            <span className="text-white font-mono font-bold">Rnd {round}</span>
          </div>
          <button onClick={onExit} className="pointer-events-auto bg-white/10 hover:bg-white/20 p-2 rounded-2xl backdrop-blur-md border border-white/10 shadow-lg transition-colors">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      <div className="w-full max-w-[420px] p-5 text-center z-10">
        <h1 className="text-3xl font-bold mb-2">Near Miss</h1>
        <p className="text-slate-400 mb-4">Tap <strong>STOP</strong> when the red needle lines up with the green target.</p>

        <div className="flex justify-between gap-3 my-5 text-sm">
          <div className="bg-[#1b1b1b] border border-[#2c2c2c] rounded-2xl p-3 flex-1">
            <div className="text-slate-400 mb-1">Score</div>
            <strong className="text-xl">{score}</strong>
          </div>
          <div className="bg-[#1b1b1b] border border-[#2c2c2c] rounded-2xl p-3 flex-1">
            <div className="text-slate-400 mb-1">Round</div>
            <strong className="text-xl">{round}</strong>
          </div>
          <div className="bg-[#1b1b1b] border border-[#2c2c2c] rounded-2xl p-3 flex-1">
            <div className="text-slate-400 mb-1">Best</div>
            <strong className="text-xl">{best}</strong>
          </div>
        </div>

        <div className="relative w-[280px] h-[280px] mx-auto my-5">
          <div className="w-full h-full rounded-full border-[10px] border-[#2c2c2c] bg-[radial-gradient(circle_at_center,#181818_55%,#101010_100%)] relative overflow-hidden">
            <div ref={targetRef} className="absolute inset-0 pointer-events-none">
              <div className="absolute left-1/2 top-1/2 w-[14px] h-[120px] -ml-[7px] -mt-[120px]">
                <div className="w-full h-[26px] rounded-lg bg-[#25d366] shadow-[0_0_12px_rgba(37,211,102,0.6)]"></div>
              </div>
            </div>
            <div ref={needleRef} className="absolute inset-0 pointer-events-none">
              <div 
                className="absolute left-1/2 top-1/2 w-[6px] h-[120px] -ml-[3px] -mt-[120px] origin-[center_bottom] rounded-md shadow-[0_0_10px_rgba(255,77,77,0.5)]"
                style={{ background: 'linear-gradient(to bottom, #ff4d4d 0%, #ff4d4d 85%, transparent 100%)' }}
              ></div>
            </div>
            <div className="absolute left-1/2 top-1/2 w-[20px] h-[20px] -ml-[10px] -mt-[10px] bg-white rounded-full z-10"></div>
          </div>
        </div>

        <div className="min-h-[28px] mt-4 text-lg font-bold text-white">
          {message}
        </div>

        <div className="flex gap-3 mt-5">
          <button 
            onClick={handleStop}
            disabled={!isRunning || gameOver}
            className="flex-1 py-4 px-4 text-base font-bold border-none rounded-xl cursor-pointer bg-[#ff4d4d] text-white disabled:opacity-50 active:scale-95 transition-transform"
          >
            STOP
          </button>
          <button 
            onClick={resetGame}
            className="flex-1 py-4 px-4 text-base font-bold border-none rounded-xl cursor-pointer bg-[#333] text-white active:scale-95 transition-transform"
          >
            RESTART
          </button>
        </div>

        <div className="text-sm text-slate-500 mt-4">
          Perfect hits score more. Each round gets tighter and faster.
        </div>
      </div>

      {/* Start Screen */}
      <AnimatePresence>
        {!isPlaying && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-20"
          >
            <div className="bg-[#1b1b1b] border border-[#2c2c2c] p-8 rounded-3xl shadow-2xl max-w-sm w-full mx-4 text-center flex flex-col items-center">
              <div className="w-20 h-20 bg-gradient-to-tr from-red-500 to-orange-500 rounded-full flex items-center justify-center mb-6 shadow-lg shadow-red-500/30">
                <Target className="w-10 h-10 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-white mb-2">Near Miss</h1>
              <p className="text-slate-400 mb-8 text-sm">
                Stop the needle inside the green target. It gets faster every round!
              </p>
              <button 
                onClick={startGame}
                className="w-full py-4 bg-white text-black rounded-2xl font-bold text-lg hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 shadow-xl pointer-events-auto"
              >
                <Play className="w-5 h-5" />
                Start Playing
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
