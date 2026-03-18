import React, { useState, useEffect, useCallback } from 'react';
import { Trophy, Sparkles, X } from 'lucide-react';
import { GameProps } from './BubbleGame';
import { initAudio, playNote, playLevelUpSound, playRewardSound } from '../utils/audio';

const lootItems = ["💰", "💎", "⌚", "👑", "👜", "📱", "🪙"];
const trapItems = ["💣", "🚨", "⚡", "🧨", "☠️"];
const specialItems = ["🗝️", "🔮", "⭐"];

interface Item {
  id: string;
  type: 'loot' | 'trap' | 'special';
  emoji: string;
  x: number;
  y: number;
  size: number;
  gone: boolean;
}

export default function MicroHeist({ onWin, onExit }: GameProps) {
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(() => Number(localStorage.getItem("microHeistBest")) || 0);
  const [roomNumber, setRoomNumber] = useState(1);
  const [timeLeft, setTimeLeft] = useState(20);
  const [message, setMessage] = useState("Press START to begin your tiny crime spree.");
  const [gameRunning, setGameRunning] = useState(false);
  const [roomLocked, setRoomLocked] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [showOverlay, setShowOverlay] = useState(true);
  const [isGameOver, setIsGameOver] = useState(false);
  const [flash, setFlash] = useState(false);

  const rand = (min: number, max: number) => Math.random() * (max - min) + min;
  const randint = (min: number, max: number) => Math.floor(rand(min, max + 1));
  const randomFrom = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

  const isOverlapping = (x: number, y: number, size: number, placed: any[]) => {
    for (const p of placed) {
      const dx = x - p.x;
      const dy = y - p.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < p.radius + size * 0.24) {
        return true;
      }
    }
    return false;
  };

  const buildRoom = useCallback((currentRoom: number) => {
    setRoomLocked(false);
    const newItems: Item[] = [];
    const placed: any[] = [];
    
    const lootCount = Math.min(5 + currentRoom, 11);
    const trapCount = Math.min(2 + Math.floor(currentRoom / 2), 6);
    const specialCount = currentRoom % 3 === 0 ? 2 : 1;
    const baseSize = Math.max(74 - currentRoom * 2, 54);

    const place = (type: 'loot' | 'trap' | 'special', emoji: string) => {
      let attempts = 0;
      while (attempts < 120) {
        const x = rand(7, 79);
        const y = rand(16, 76);
        const size = randint(baseSize - 8, baseSize + 6);

        if (!isOverlapping(x, y, size, placed)) {
          placed.push({ x, y, radius: size * 0.82 });
          newItems.push({
            id: Math.random().toString(36).substring(7),
            type,
            emoji,
            x,
            y,
            size,
            gone: false
          });
          return;
        }
        attempts++;
      }
    };

    for (let i = 0; i < lootCount; i++) place("loot", randomFrom(lootItems));
    for (let i = 0; i < trapCount; i++) place("trap", randomFrom(trapItems));
    for (let i = 0; i < specialCount; i++) place("special", randomFrom(specialItems));

    setItems(newItems);
    setMessage(`Room ${currentRoom}: Grab the goodies. Avoid the obvious danger.`);
  }, []);

  useEffect(() => {
    let timer: any;
    if (gameRunning && !roomLocked && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            endGame();
            return 0;
          }
          if (prev <= 6) {
            setMessage(`Hurry up. ${prev - 1} seconds left.`);
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [gameRunning, roomLocked, timeLeft]);

  const endGame = () => {
    setGameRunning(false);
    setRoomLocked(true);
    setIsGameOver(true);
    setShowOverlay(true);
    setMessage("The tiny crime wave is over.");
    playNote(150, 'sawtooth', 0.5, 0.1);
  };

  const nextRoom = useCallback((currentScore: number, currentRoom: number, currentTime: number) => {
    const nextRoomNum = currentRoom + 1;
    
    if (nextRoomNum >= 10) {
      playLevelUpSound();
      onWin();
      return;
    }

    setRoomNumber(nextRoomNum);
    setTimeLeft(Math.min(20, currentTime + 6));
    buildRoom(nextRoomNum);
  }, [onWin, buildRoom]);

  const handleItemClick = (id: string, type: string) => {
    if (!gameRunning || roomLocked) return;

    setItems(prev => prev.map(item => item.id === id ? { ...item, gone: true } : item));

    let newScore = score;

    if (type === "loot") {
      newScore += 10;
      setMessage("Nice swipe. Keep moving.");
      playNote(600, 'sine', 0.1, 0.05);
    } else if (type === "special") {
      newScore += 25;
      setMessage("Bonus loot! Fancy taste.");
      playRewardSound();
    } else if (type === "trap") {
      newScore = Math.max(0, score - 20);
      setRoomLocked(true);
      setFlash(true);
      setTimeout(() => setFlash(false), 500);
      setMessage("Alarm! You lost points and the room got spooked.");
      playNote(200, 'square', 0.3, 0.1);

      setTimeout(() => {
        if (gameRunning) {
          nextRoom(newScore, roomNumber, timeLeft);
        }
      }, 650);
    }

    setScore(newScore);
    if (newScore > best) {
      setBest(newScore);
      localStorage.setItem("microHeistBest", newScore.toString());
    }

    if (type !== "trap") {
      const remainingLoot = items.filter(item => 
        (item.type === 'loot' || item.type === 'special') && 
        !item.gone && 
        item.id !== id
      ).length;

      if (remainingLoot === 0) {
        setRoomLocked(true);
        const finalScore = newScore + 15;
        setScore(finalScore);
        if (finalScore > best) {
          setBest(finalScore);
          localStorage.setItem("microHeistBest", finalScore.toString());
        }
        setMessage("Cleaned out. Smooth work.");
        playLevelUpSound();
        setTimeout(() => {
          if (gameRunning) {
            nextRoom(finalScore, roomNumber, timeLeft);
          }
        }, 600);
      }
    }
  };

  const startGame = () => {
    initAudio();
    setScore(0);
    setRoomNumber(1);
    setTimeLeft(20);
    setRoomLocked(false);
    setGameRunning(true);
    setIsGameOver(false);
    setShowOverlay(false);
    buildRoom(1);
  };

  const resetGame = () => {
    setScore(0);
    setRoomNumber(1);
    setTimeLeft(20);
    setRoomLocked(false);
    setGameRunning(false);
    setIsGameOver(false);
    setItems([]);
    setShowOverlay(true);
    setMessage("Press START to begin your tiny crime spree.");
  };

  return (
    <div className="relative w-full h-full bg-[radial-gradient(circle_at_top,#25385e_0%,#17233a_35%,#101728_100%)] overflow-y-auto flex flex-col items-center font-sans text-white p-4 pt-20">
      <style>{`
        @keyframes flash {
          0% { filter: brightness(1); }
          50% { filter: brightness(1.45); }
          100% { filter: brightness(1); }
        }
      `}</style>

      {/* Header UI */}
      <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-20 pointer-events-none">
        <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-3 border border-white/10 shadow-lg">
          <Trophy className="w-5 h-5 text-yellow-400" />
          <span className="text-white font-mono text-xl font-bold">{score}</span>
        </div>
        <div className="flex items-start gap-2">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-2 border border-white/10 shadow-lg">
            <Sparkles className="w-5 h-5 text-blue-400" />
            <span className="text-white font-mono font-bold">Rnd {roomNumber}</span>
          </div>
          <button onClick={onExit} className="pointer-events-auto bg-white/10 hover:bg-white/20 p-2 rounded-2xl backdrop-blur-md border border-white/10 shadow-lg transition-colors">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      <div className="w-full max-w-[430px] bg-[linear-gradient(180deg,#223557_0%,#1c2c49_100%)] border-[5px] border-[#0f1829] rounded-3xl shadow-[0_18px_50px_rgba(0,0,0,0.35)] overflow-hidden z-10 flex flex-col my-auto shrink-0">
        
        <div className="p-4 pb-3 bg-[linear-gradient(180deg,#314c7a_0%,#263d62_100%)] border-b-[4px] border-[#16253d] text-center">
          <h1 className="m-0 text-3xl tracking-wide font-bold" style={{ textShadow: '2px 2px 0 #0d1626' }}>🕵️ Micro Heist</h1>
          <div className="mt-1 text-sm text-[#dce8ff]">Grab loot fast. Avoid traps. Tiny crimes only.</div>
        </div>

        <div className="grid grid-cols-4 gap-2 p-3 bg-[#1b2943] border-b-[4px] border-[#12203a]">
          <div className="bg-[linear-gradient(180deg,#f6f2d7_0%,#e6ddac_100%)] text-[#2d2d2d] border-[3px] border-[#7f7340] rounded-xl text-center py-2 px-1 shadow-[inset_0_-3px_0_rgba(0,0,0,0.08)] font-bold">
            <span className="block text-[0.72rem] text-[#564d27] mb-1 uppercase tracking-wide">Score</span>
            <span>{score}</span>
          </div>
          <div className="bg-[linear-gradient(180deg,#f6f2d7_0%,#e6ddac_100%)] text-[#2d2d2d] border-[3px] border-[#7f7340] rounded-xl text-center py-2 px-1 shadow-[inset_0_-3px_0_rgba(0,0,0,0.08)] font-bold">
            <span className="block text-[0.72rem] text-[#564d27] mb-1 uppercase tracking-wide">Best</span>
            <span>{best}</span>
          </div>
          <div className="bg-[linear-gradient(180deg,#f6f2d7_0%,#e6ddac_100%)] text-[#2d2d2d] border-[3px] border-[#7f7340] rounded-xl text-center py-2 px-1 shadow-[inset_0_-3px_0_rgba(0,0,0,0.08)] font-bold">
            <span className="block text-[0.72rem] text-[#564d27] mb-1 uppercase tracking-wide">Room</span>
            <span>{roomNumber}</span>
          </div>
          <div className="bg-[linear-gradient(180deg,#f6f2d7_0%,#e6ddac_100%)] text-[#2d2d2d] border-[3px] border-[#7f7340] rounded-xl text-center py-2 px-1 shadow-[inset_0_-3px_0_rgba(0,0,0,0.08)] font-bold">
            <span className="block text-[0.72rem] text-[#564d27] mb-1 uppercase tracking-wide">Time</span>
            <span>{timeLeft}</span>
          </div>
        </div>

        <div className="p-4">
          <div className={`relative w-full aspect-square rounded-2xl overflow-hidden border-[5px] border-[#17253d] bg-[linear-gradient(180deg,#cbe9ff_0_28%,#f8e6c7_28%_68%,#b77c4d_68%_100%)] shadow-[inset_0_0_0_4px_rgba(255,255,255,0.08)] ${flash ? 'animate-[flash_0.25s_ease_2]' : ''}`}>
            <div className="absolute bg-[#ffe27a] border-[4px] border-[#9b6b20] rounded-lg shadow-[inset_0_0_0_3px_rgba(255,255,255,0.25)] w-[62px] h-[50px] left-[26px] top-[40px] -rotate-6"></div>
            <div className="absolute bg-[#ffb36b] border-[4px] border-[#9b6b20] rounded-lg shadow-[inset_0_0_0_3px_rgba(255,255,255,0.25)] w-[54px] h-[42px] right-[28px] top-[56px] rotate-6"></div>
            <div className="absolute w-[42%] h-[15%] left-[29%] bottom-[10%] bg-[#de5577] border-[4px] border-[#8f2143] rounded-2xl opacity-90"></div>

            {items.map(item => (
              <button
                key={item.id}
                onClick={() => handleItemClick(item.id, item.type)}
                className={`absolute p-0 cursor-pointer flex items-center justify-center rounded-2xl transition-all duration-200 shadow-[0_5px_0_rgba(0,0,0,0.2)] hover:brightness-110 active:scale-95
                  ${item.type === 'loot' ? 'bg-[linear-gradient(180deg,#fff4b0_0%,#ffd45f_100%)] border-[4px] border-[#b57c11]' : ''}
                  ${item.type === 'trap' ? 'bg-[linear-gradient(180deg,#ffb0b0_0%,#ff6262_100%)] border-[4px] border-[#9d1d1d]' : ''}
                  ${item.type === 'special' ? 'bg-[linear-gradient(180deg,#d6b8ff_0%,#a96eff_100%)] border-[4px] border-[#6030a8]' : ''}
                  ${item.gone ? 'opacity-0 scale-50 rotate-12 pointer-events-none' : 'opacity-100 scale-100'}
                `}
                style={{
                  left: `${item.x}%`,
                  top: `${item.y}%`,
                  width: `${item.size}px`,
                  height: `${item.size}px`,
                  fontSize: `${item.size * 0.5}px`
                }}
              >
                {item.emoji}
              </button>
            ))}

            {showOverlay && (
              <div className="absolute inset-0 bg-[#08101c]/50 flex items-center justify-center p-5 text-center z-20">
                <div className="bg-[linear-gradient(180deg,#fff7d0_0%,#f2df8c_100%)] text-[#2d250d] border-[5px] border-[#8b6f1d] rounded-2xl p-5 w-full max-w-[290px] shadow-[0_12px_30px_rgba(0,0,0,0.25)]">
                  {isGameOver ? (
                    <>
                      <h2 className="m-0 mb-2 text-2xl font-bold">Heist Over</h2>
                      <p className="m-0 leading-relaxed font-bold">
                        Final Score: {score}<br/>
                        Rooms Cleared: {roomNumber}<br/><br/>
                        Tap RESTART for another job.
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="m-0 mb-2 text-2xl font-bold">Heist Rules</h2>
                      <p className="m-0 leading-relaxed font-bold">
                        Tap the yellow loot.<br/>
                        Avoid red traps.<br/>
                        Purple items are bonus loot.<br/><br/>
                        Each room lasts 20 seconds.
                      </p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="min-h-[30px] px-4 pb-3 text-center text-base font-bold text-[#fff0a5] drop-shadow-md">
          {message}
        </div>

        <div className="flex gap-3 px-4 pb-4">
          <button 
            onClick={startGame}
            className="flex-1 border-none rounded-2xl p-3 text-base font-bold cursor-pointer shadow-[0_5px_0_rgba(0,0,0,0.2)] bg-[linear-gradient(180deg,#72f3aa_0%,#2bcf73_100%)] text-[#12301f] active:scale-95 transition-transform"
          >
            START
          </button>
          <button 
            onClick={resetGame}
            className="flex-1 border-none rounded-2xl p-3 text-base font-bold cursor-pointer shadow-[0_5px_0_rgba(0,0,0,0.2)] bg-[linear-gradient(180deg,#ffd47c_0%,#ffb032_100%)] text-[#4e2f04] active:scale-95 transition-transform"
          >
            RESTART
          </button>
        </div>

        <div className="px-4 pb-4 text-[#c8dafc] text-sm text-center">
          Quick rounds, one-hand play, and just enough chaos for waiting rooms.
        </div>
      </div>
    </div>
  );
}
