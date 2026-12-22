import React, { useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine';
import { HUD } from './ui/HUD';
import { TouchControls } from './ui/TouchControls';

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [ready, setReady] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let mounted = true;
    const engine = new GameEngine(el);
    engineRef.current = engine;

    engine
      .init()
      .then(() => {
        if (mounted) setReady(true);
      })
      .catch((err) => {
        console.error('[App] Failed to boot GameEngine:', err);
        if (mounted) setBootError(String(err));
      });

    return () => {
      mounted = false;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950">
      <div ref={containerRef} className="absolute inset-0 w-full h-full" data-testid="webgl-viewport" />

      {!ready && !bootError && (
        <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400 via-blue-500 to-pink-500 flex items-center justify-center animate-pulse shadow-[0_0_40px_rgba(0,210,255,0.45)]">
            <span className="font-racing text-2xl font-bold text-white">HD</span>
          </div>
          <div className="text-center">
            <h1 className="font-racing text-3xl font-bold tracking-wider text-white">HAVENDRIVE</h1>
            <p className="text-xs text-cyan-400 tracking-widest uppercase mt-1">Загрузка города, каналов, трасс и автопарка...</p>
          </div>
        </div>
      )}

      {bootError && (
        <div className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center p-6">
          <div className="de-glass rounded-2xl p-6 max-w-md border-rose-500/50 text-center space-y-2">
            <h2 className="font-racing text-xl font-bold text-rose-400">Ошибка запуска WebGL / движка</h2>
            <p className="text-xs text-slate-300 font-mono">{bootError}</p>
          </div>
        </div>
      )}

      {ready && <HUD engineRef={engineRef} />}
      {ready && <TouchControls engineRef={engineRef} />}
    </div>
  );
};

export default App;
