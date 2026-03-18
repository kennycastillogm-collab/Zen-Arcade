/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import BubbleGame from './components/BubbleGame';
import StarCatcher from './components/StarCatcher';
import NearMiss from './components/NearMiss';
import MicroHeist from './components/MicroHeist';
import WordFind from './components/WordFind';
import { Shuffle, Gamepad2 } from 'lucide-react';

type GameType = 'bubble' | 'star' | 'nearmiss' | 'heist' | 'wordfind';

const GAMES: { id: GameType; name: string; color: string }[] = [
  { id: 'bubble', name: 'Zen Bubble Pop', color: 'from-blue-400 to-purple-500' },
  { id: 'star', name: 'Star Catcher', color: 'from-indigo-400 to-blue-600' },
  { id: 'wordfind', name: 'Word Find', color: 'from-fuchsia-500 to-purple-600' },
  { id: 'nearmiss', name: 'Near Miss', color: 'from-red-500 to-orange-500' },
  { id: 'heist', name: 'Micro Heist', color: 'from-slate-600 to-slate-800' },
];

export default function App() {
  const [currentGame, setCurrentGame] = useState<GameType | null>(null);
  const [isRandomMode, setIsRandomMode] = useState(false);

  const handleWin = () => {
    if (isRandomMode) {
      const available = GAMES.filter(g => g.id !== currentGame).map(g => g.id);
      const next = available[Math.floor(Math.random() * available.length)];
      setCurrentGame(next);
    } else {
      setCurrentGame(null);
    }
  };

  const handleExit = () => {
    setCurrentGame(null);
    setIsRandomMode(false);
  };

  const startGame = (id: GameType) => {
    setIsRandomMode(false);
    setCurrentGame(id);
  };

  const startRandom = () => {
    setIsRandomMode(true);
    const next = GAMES[Math.floor(Math.random() * GAMES.length)].id;
    setCurrentGame(next);
  };

  if (currentGame === 'bubble') return <div className="w-full h-screen"><BubbleGame onWin={handleWin} onExit={handleExit} /></div>;
  if (currentGame === 'star') return <div className="w-full h-screen"><StarCatcher onWin={handleWin} onExit={handleExit} /></div>;
  if (currentGame === 'wordfind') return <div className="w-full h-screen"><WordFind onWin={handleWin} onExit={handleExit} /></div>;
  if (currentGame === 'nearmiss') return <div className="w-full h-screen"><NearMiss onWin={handleWin} onExit={handleExit} /></div>;
  if (currentGame === 'heist') return <div className="w-full h-screen"><MicroHeist onWin={handleWin} onExit={handleExit} /></div>;

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 font-sans">
      <div className="max-w-2xl w-full">
        <div className="text-center mb-12">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-white/5 border border-white/10 mb-6 shadow-2xl">
            <Gamepad2 className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 tracking-tight">Zen Arcade</h1>
          <p className="text-slate-400 text-lg">Five relaxing experiences. Reach level 10 to win.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {GAMES.map((game) => (
            <button
              key={game.id}
              onClick={() => startGame(game.id)}
              className="group relative overflow-hidden rounded-2xl bg-white/5 border border-white/10 p-6 text-left transition-all hover:bg-white/10 hover:scale-[1.02] hover:shadow-xl"
            >
              <div className={`absolute top-0 right-0 w-32 h-32 bg-gradient-to-br ${game.color} opacity-20 rounded-full blur-3xl group-hover:opacity-40 transition-opacity`} />
              <h3 className="text-xl font-bold text-white mb-1 relative z-10">{game.name}</h3>
              <p className="text-slate-400 text-sm relative z-10">Play now &rarr;</p>
            </button>
          ))}
        </div>

        <button
          onClick={startRandom}
          className="w-full relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 p-[1px] transition-transform hover:scale-[1.02]"
        >
          <div className="bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 flex items-center justify-center gap-3">
            <Shuffle className="w-6 h-6 text-white" />
            <span className="text-xl font-bold text-white">Random Journey</span>
          </div>
        </button>
      </div>
    </div>
  );
}
