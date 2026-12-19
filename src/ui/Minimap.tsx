import React, { useEffect, useRef } from 'react';
import { Compass, Maximize2, Navigation } from 'lucide-react';
import { MAP_POIS, WAYFORT_ROAD_SEGMENTS } from '../world/WayfortMap';
import { telemetry } from '../store/telemetry';
import { useGameStore } from '../store/useGameStore';

export const Minimap: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const showMinimap = useGameStore((s) => s.settings.showMinimap);
  const rotateMap = useGameStore((s) => s.settings.minimapRotate);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  useEffect(() => {
    if (!showMinimap) return;
    let raf = 0;

    let lastDraw = -Infinity;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - lastDraw < 1000 / 30 - 1) return;
      lastDraw = now;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const scale = 0.145; // pixels per world meter

      ctx.clearRect(0, 0, w, h);
      // Background landmass
      ctx.fillStyle = '#0f1c2e';
      ctx.fillRect(0, 0, w, h);

      const px = telemetry.playerPos.x;
      const pz = telemetry.playerPos.z;
      const heading = telemetry.playerHeading;

      ctx.save();
      ctx.translate(cx, cy);
      if (rotateMap) {
        ctx.rotate(heading - Math.PI);
      }

      const toX = (wx: number) => (wx - px) * scale;
      const toY = (wz: number) => (wz - pz) * scale;

      // South Bay Ocean Water (widened across expanded western coastline)
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(toX(-3500), toY(640), 7000 * scale, 1400 * scale);

      // Golden sandy beach & waterfront causeway shoulders
      ctx.fillStyle = '#78684b';
      ctx.fillRect(toX(-2450), toY(540), 4200 * scale, 120 * scale);
      ctx.fillRect(toX(-866), toY(788), 1732 * scale, 66 * scale);
      ctx.fillRect(toX(-27), toY(682), 54 * scale, 410 * scale);
      ctx.fillRect(toX(-402), toY(1058), 804 * scale, 364 * scale);

      // Downtown Plaza Slab
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(toX(-260), toY(-260), 520 * scale, 520 * scale);

      // Molendam Dutch Town Square & Central Canal (Molengracht)
      ctx.fillStyle = '#2c2620';
      ctx.fillRect(toX(-1464), toY(-186), 132 * scale, 170 * scale);
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(toX(-1528), toY(-230), 16 * scale, 460 * scale);
      ctx.fillRect(toX(-1265), toY(-39), 400 * scale, 10 * scale);
      ctx.fillRect(toX(-1265), toY(29), 400 * scale, 10 * scale);

      // Road Network
      ctx.lineCap = 'round';
      for (const seg of WAYFORT_ROAD_SEGMENTS) {
        ctx.strokeStyle = seg.isHighway ? '#475569' : '#334155';
        ctx.lineWidth = Math.max(2.5, seg.width * scale * 1.1);
        ctx.beginPath();
        ctx.moveTo(toX(seg.x1), toY(seg.z1));
        ctx.lineTo(toX(seg.x2), toY(seg.z2));
        ctx.stroke();

        if (seg.isHighway) {
          ctx.strokeStyle = 'rgba(250,204,21,0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(toX(seg.x1), toY(seg.z1));
          ctx.lineTo(toX(seg.x2), toY(seg.z2));
          ctx.stroke();
        }
      }

      // GPS Waypoint Line
      if (telemetry.gpsTarget) {
        ctx.strokeStyle = '#00d2ff';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(toX(telemetry.gpsTarget.pos.x), toY(telemetry.gpsTarget.pos.z));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // World POIs
      for (const poi of MAP_POIS) {
        const sx = toX(poi.pos.x);
        const sy = toY(poi.pos.z);
        if (Math.hypot(sx, sy) > w * 0.72) continue;
        ctx.fillStyle = poi.color;
        ctx.beginPath();
        ctx.arc(sx, sy, poi.category === 'dealership' ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // AI Racers / Police Pursuit Suspect
      for (const ai of telemetry.aiPositions) {
        ctx.fillStyle = ai.isTarget ? '#ef4444' : '#facc15';
        ctx.beginPath();
        ctx.arc(toX(ai.x), toY(ai.z), 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      // Player Directional Arrow at Center
      ctx.save();
      ctx.translate(cx, cy);
      if (!rotateMap) {
        ctx.rotate(-heading + Math.PI);
      }
      ctx.fillStyle = '#00d2ff';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 7);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [showMinimap, rotateMap]);

  if (!showMinimap) return null;

  return (
    <div
      onClick={() => setActiveModal('map')}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && setActiveModal('map')}
      className="pointer-events-auto de-glass rounded-2xl p-2 cursor-pointer group hover:border-cyan-400/50 transition"
      data-testid="minimap-widget"
    >
      <div className="relative w-[178px] h-[178px] rounded-xl overflow-hidden border border-white/10">
        <canvas ref={canvasRef} width={178} height={178} className="block w-full h-full" />
        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-950/75 text-[10px] font-bold tracking-wider text-cyan-300 flex items-center gap-1">
          <Compass className="w-3 h-3" /> КАРТА
        </div>
        <div className="absolute top-1.5 right-1.5 p-1 rounded-md bg-slate-950/75 text-slate-300 group-hover:text-white transition">
          <Maximize2 className="w-3 h-3" />
        </div>
        {telemetry.gpsTarget && (
          <div className="absolute bottom-1.5 inset-x-1.5 px-2 py-0.5 rounded bg-cyan-950/85 border border-cyan-400/40 text-[10px] font-semibold text-cyan-200 truncate flex items-center gap-1">
            <Navigation className="w-2.5 h-2.5 shrink-0" /> {telemetry.gpsTarget.name}
          </div>
        )}
      </div>
    </div>
  );
};
