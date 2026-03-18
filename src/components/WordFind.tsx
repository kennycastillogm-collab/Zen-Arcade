import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Trophy, Sparkles, X } from 'lucide-react';
import { GameProps } from './BubbleGame';
import { initAudio, playNote, playLevelUpSound, playRewardSound } from '../utils/audio';

const GRID_SIZE = 12;

const LEVELS = [
  { theme: "Zen", words: ["PEACE", "CALM", "RELAX", "BREATHE", "QUIET", "STILL", "FOCUS", "MIND", "SERENE", "GENTLE"] },
  { theme: "Nature", words: ["TREE", "RIVER", "LEAF", "STONE", "WIND", "BIRD", "FOREST", "MOSS", "STREAM", "MEADOW"] },
  { theme: "Ocean", words: ["WAVE", "TIDE", "CORAL", "SHELL", "DEEP", "BLUE", "FISH", "SAND", "WHALE", "REEF"] },
  { theme: "Space", words: ["STAR", "MOON", "ORBIT", "COMET", "VOID", "DUST", "GALAXY", "SUN", "PLANET", "NEBULA"] },
  { theme: "Colors", words: ["RED", "BLUE", "GREEN", "YELLOW", "PURPLE", "ORANGE", "WHITE", "BLACK", "BROWN", "PINK"] },
  { theme: "Animals", words: ["BEAR", "DEER", "WOLF", "FOX", "HAWK", "OWL", "FROG", "FISH", "TIGER", "LION"] },
  { theme: "Weather", words: ["RAIN", "SNOW", "CLOUD", "STORM", "WIND", "HAIL", "MIST", "FOG", "THUNDER", "FROST"] },
  { theme: "Plants", words: ["FERN", "VINE", "BUSH", "WEED", "HERB", "REED", "ROOT", "SEED", "FLOWER", "GRASS"] },
  { theme: "Time", words: ["DAY", "NIGHT", "DAWN", "DUSK", "NOON", "YEAR", "MONTH", "WEEK", "HOUR", "MINUTE"] },
  { theme: "Elements", words: ["FIRE", "WATER", "EARTH", "AIR", "METAL", "WOOD", "LIGHT", "DARK", "ICE", "STONE"] },
];

interface CellPos {
  r: number;
  c: number;
}

export default function WordFind({ onWin, onExit }: GameProps) {
  const [level, setLevel] = useState(1);
  const [grid, setGrid] = useState<string[][]>([]);
  const [wordsToFind, setWordsToFind] = useState<string[]>([]);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [foundPaths, setFoundPaths] = useState<CellPos[][]>([]);
  
  const [isSelecting, setIsSelecting] = useState(false);
  const [startCell, setStartCell] = useState<CellPos | null>(null);
  const [currentCell, setCurrentCell] = useState<CellPos | null>(null);

  const gridRef = useRef<HTMLDivElement>(null);

  const generateGrid = useCallback((words: string[], size: number) => {
    const newGrid = Array(size).fill(null).map(() => Array(size).fill(''));
    const dirs = [[0,1], [1,0], [1,1], [-1,1], [0,-1], [-1,0], [-1,-1], [1,-1]];
    const placedWords: string[] = [];
    
    const canPlace = (word: string, r: number, c: number, dir: number[]) => {
      for (let i = 0; i < word.length; i++) {
        const nr = r + dir[0] * i;
        const nc = c + dir[1] * i;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) return false;
        if (newGrid[nr][nc] !== '' && newGrid[nr][nc] !== word[i]) return false;
      }
      return true;
    };

    const place = (word: string, r: number, c: number, dir: number[]) => {
      for (let i = 0; i < word.length; i++) {
        newGrid[r + dir[0] * i][c + dir[1] * i] = word[i];
      }
    };

    for (const word of words) {
      let placed = false;
      let attempts = 0;
      while (!placed && attempts < 500) {
        const dir = dirs[Math.floor(Math.random() * dirs.length)];
        const r = Math.floor(Math.random() * size);
        const c = Math.floor(Math.random() * size);
        if (canPlace(word, r, c, dir)) {
          place(word, r, c, dir);
          placedWords.push(word);
          placed = true;
        }
        attempts++;
      }
    }

    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (newGrid[r][c] === '') {
          newGrid[r][c] = letters[Math.floor(Math.random() * letters.length)];
        }
      }
    }
    return { generatedGrid: newGrid, actualWords: placedWords };
  }, []);

  const loadLevel = useCallback((lvl: number) => {
    const levelData = LEVELS[lvl - 1];
    const { generatedGrid, actualWords } = generateGrid(levelData.words, GRID_SIZE);
    setGrid(generatedGrid);
    setWordsToFind(actualWords);
    setFoundWords([]);
    setFoundPaths([]);
  }, [generateGrid]);

  useEffect(() => {
    initAudio();
    loadLevel(level);
  }, [level, loadLevel]);

  const getPath = (start: CellPos, end: CellPos) => {
    const dr = end.r - start.r;
    const dc = end.c - start.c;
    
    // Must be straight line (horizontal, vertical, or diagonal)
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) {
      return [];
    }

    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    const stepR = dr === 0 ? 0 : dr / Math.abs(dr);
    const stepC = dc === 0 ? 0 : dc / Math.abs(dc);

    const path = [];
    for (let i = 0; i <= steps; i++) {
      path.push({ r: start.r + stepR * i, c: start.c + stepC * i });
    }
    return path;
  };

  const currentPath = isSelecting && startCell && currentCell ? getPath(startCell, currentCell) : [];

  const handlePointerDown = (r: number, c: number, e: React.PointerEvent<HTMLDivElement>) => {
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (err) {}
    setIsSelecting(true);
    setStartCell({ r, c });
    setCurrentCell({ r, c });
    playNote(400, 'sine', 0.05, 0.05);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isSelecting) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el) {
      const cell = el.closest('[data-r]');
      if (cell && cell.hasAttribute('data-r') && cell.hasAttribute('data-c')) {
        const r = parseInt(cell.getAttribute('data-r')!);
        const c = parseInt(cell.getAttribute('data-c')!);
        if (!currentCell || currentCell.r !== r || currentCell.c !== c) {
          setCurrentCell({ r, c });
        }
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isSelecting) return;
    const touch = e.touches[0];
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    if (el) {
      const cell = el.closest('[data-r]');
      if (cell && cell.hasAttribute('data-r') && cell.hasAttribute('data-c')) {
        const r = parseInt(cell.getAttribute('data-r')!);
        const c = parseInt(cell.getAttribute('data-c')!);
        if (!currentCell || currentCell.r !== r || currentCell.c !== c) {
          setCurrentCell({ r, c });
        }
      }
    }
  };

  const handlePointerUp = useCallback(() => {
    if (isSelecting && startCell && currentCell) {
      const path = getPath(startCell, currentCell);
      if (path.length > 0) {
        const word1 = path.map(p => grid[p.r][p.c]).join('');
        const word2 = word1.split('').reverse().join('');

        const foundWord = wordsToFind.find(w => (w === word1 || w === word2) && !foundWords.includes(w));

        if (foundWord) {
          const newFoundWords = [...foundWords, foundWord];
          setFoundWords(newFoundWords);
          setFoundPaths(prev => [...prev, path]);
          playRewardSound();
          
          if (newFoundWords.length === wordsToFind.length) {
            setTimeout(() => {
              if (level < 10) {
                playLevelUpSound();
                setLevel(l => l + 1);
              } else {
                playLevelUpSound();
                onWin();
              }
            }, 1000);
          }
        }
      }
    }
    setIsSelecting(false);
    setStartCell(null);
    setCurrentCell(null);
  }, [isSelecting, startCell, currentCell, grid, wordsToFind, foundWords, level, onWin]);

  useEffect(() => {
    const handleGlobalUp = () => {
      if (isSelecting) handlePointerUp();
    };
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('touchend', handleGlobalUp);
    return () => {
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('touchend', handleGlobalUp);
    };
  }, [isSelecting, handlePointerUp]);

  const isCellInPath = (r: number, c: number, path: CellPos[]) => {
    return path.some(p => p.r === r && p.c === c);
  };

  return (
    <div className="relative w-full h-full bg-slate-900 overflow-y-auto flex flex-col items-center font-sans text-white p-4 pt-20">
      {/* Header UI */}
      <div className="absolute top-0 left-0 w-full p-4 flex justify-between items-start z-20 pointer-events-none">
        <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex flex-col border border-white/10 shadow-lg">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-yellow-400" />
            <span className="text-white font-mono text-xl font-bold">{foundWords.length} / {wordsToFind.length}</span>
          </div>
          <span className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">{LEVELS[level - 1]?.theme}</span>
        </div>
        <div className="flex items-start gap-2">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl px-4 py-2 flex items-center gap-2 border border-white/10 shadow-lg">
            <Sparkles className="w-5 h-5 text-fuchsia-400" />
            <span className="text-white font-mono font-bold">Lvl {level}</span>
          </div>
          <button onClick={onExit} className="pointer-events-auto bg-white/10 hover:bg-white/20 p-2 rounded-2xl backdrop-blur-md border border-white/10 shadow-lg transition-colors">
            <X className="w-5 h-5 text-white" />
          </button>
        </div>
      </div>

      <div className="w-full max-w-[500px] flex flex-col items-center my-auto shrink-0 gap-6">
        
        {/* Grid */}
        <div 
          ref={gridRef}
          className="grid gap-1 touch-none bg-white/5 p-3 rounded-2xl border border-white/10 shadow-2xl"
          style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))` }}
          onPointerMove={handlePointerMove}
          onTouchMove={handleTouchMove}
        >
          {grid.map((row, r) => row.map((letter, c) => {
            const inCurrent = isCellInPath(r, c, currentPath);
            const inFound = foundPaths.some(path => isCellInPath(r, c, path));
            
            let bgClass = "bg-slate-800/50 text-slate-300";
            if (inCurrent) bgClass = "bg-fuchsia-500 text-white shadow-[0_0_12px_rgba(217,70,239,0.8)] scale-110 z-10 relative";
            else if (inFound) bgClass = "bg-emerald-500/40 text-emerald-100";

            return (
              <div
                key={`${r}-${c}`}
                data-r={r}
                data-c={c}
                onPointerDown={(e) => handlePointerDown(r, c, e)}
                className={`w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-md font-mono text-sm sm:text-base font-bold select-none touch-none cursor-pointer transition-all duration-150 ${bgClass}`}
              >
                {letter}
              </div>
            );
          }))}
        </div>

        {/* Word Bank */}
        <div className="w-full bg-white/5 rounded-2xl p-4 border border-white/10">
          <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3 text-center">Words to Find</h3>
          <div className="flex flex-wrap justify-center gap-2">
            {wordsToFind.map(word => {
              const isFound = foundWords.includes(word);
              return (
                <span 
                  key={word} 
                  className={`px-3 py-1 rounded-full text-sm font-bold transition-all duration-300 ${
                    isFound 
                      ? 'bg-emerald-500/20 text-emerald-400/50 line-through' 
                      : 'bg-white/10 text-white'
                  }`}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
