import React, { useState } from 'react';
import { Backpack, Briefcase, Smile, Sparkles, User, X } from 'lucide-react';
import {
  BACKPACK_TOOLS,
  BROOKHAVEN_JOBS,
  EMOTE_LIST,
  HAT_PRESETS,
  OUTFIT_PRESETS,
  type AvatarScalePreset,
} from '../data/brookhaven';
import type { GameEngine } from '../engine/GameEngine';
import { useGameStore } from '../store/useGameStore';

interface Props {
  engineRef: React.RefObject<GameEngine | null>;
}

const SKIN_PRESETS = ['#ead7c7', '#f5dcc8', '#d9a882', '#b9835b', '#7c4d34', '#fde68a'];

export const BrookhavenModal: React.FC<Props> = ({ engineRef }) => {
  const rpProfile = useGameStore((s) => s.rpProfile);
  const rpJob = useGameStore((s) => s.rpJob);
  const equippedTool = useGameStore((s) => s.equippedTool);
  const activeEmote = useGameStore((s) => s.activeEmote);
  const updateRpProfile = useGameStore((s) => s.updateRpProfile);
  const setRpJob = useGameStore((s) => s.setRpJob);
  const setEquippedTool = useGameStore((s) => s.setEquippedTool);
  const setActiveEmote = useGameStore((s) => s.setActiveEmote);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const [tab, setTab] = useState<'avatar' | 'backpack' | 'emotes' | 'jobs'>('avatar');

  const syncAvatar = () => setTimeout(() => engineRef.current?.syncAvatarFromStore(), 0);

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between p-4"
      data-testid="brookhaven-rp-modal"
    >
      {/* Top Bar */}
      <div className="pointer-events-auto de-glass rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 to-violet-600 flex items-center justify-center shadow-lg">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-racing text-xl font-bold text-white">СТУДИЯ ПЕРСОНАЖА</h2>
            <p className="text-xs text-slate-400">
              Настройте внешность, берите 3D-предметы из рюкзака, включайте эмоции и меняйте профессию
            </p>
          </div>
        </div>
        <button
          onClick={() => setActiveModal('none')}
          className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs flex items-center gap-1"
          data-testid="close-modal-btn"
        >
          <X className="w-4 h-4" /> В город
        </button>
      </div>

      {/* Left Control Panel leaving the center-right open so you see your live 3D Avatar! */}
      <div className="pointer-events-auto de-glass rounded-2xl w-full max-w-[440px] my-3 flex flex-col overflow-hidden max-h-[76vh]">
        <div className="grid grid-cols-4 gap-1 p-2 border-b border-white/10 text-xs font-bold">
          {(
            [
              ['avatar', 'Аватар', User],
              ['backpack', 'Рюкзак', Backpack],
              ['emotes', 'Эмоции', Smile],
              ['jobs', 'Профессии', Briefcase],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              data-testid={`bh-tab-${id}`}
              className={`py-2 px-2 rounded-xl flex items-center justify-center gap-1.5 transition ${
                tab === id ? 'bg-pink-500 text-white shadow' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="p-4 overflow-y-auto space-y-4">
          {tab === 'avatar' && (
            <>
              <div>
                <label className="text-[11px] font-bold text-slate-300 block mb-1">Имя персонажа</label>
                <input
                  value={rpProfile.rpName}
                  maxLength={18}
                  onChange={(e) => {
                    updateRpProfile({ rpName: e.target.value });
                    syncAvatar();
                  }}
                  data-testid="rp-name-input"
                  className="w-full bg-slate-900/90 border border-white/15 rounded-xl px-3 py-1.5 text-sm text-white"
                />
              </div>

              {/* Avatar Scale */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Рост персонажа</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['adult', 'Взрослый'],
                      ['teen', 'Подросток'],
                      ['kid', 'Ребёнок'],
                    ] as [AvatarScalePreset, string][]
                  ).map(([sc, label]) => (
                    <button
                      key={sc}
                      onClick={() => {
                        updateRpProfile({ scale: sc });
                        syncAvatar();
                      }}
                      data-testid={`rp-scale-${sc}`}
                      className={`py-2 rounded-xl border text-xs font-bold ${
                        rpProfile.scale === sc
                          ? 'bg-pink-500/25 border-pink-400 text-white'
                          : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Outfits */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Одежда и форма</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {OUTFIT_PRESETS.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => {
                        updateRpProfile({ outfit: o.id, jacketColor: o.jacket, pantsColor: o.pants });
                        syncAvatar();
                      }}
                      className={`p-2 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                        rpProfile.outfit === o.id
                          ? 'bg-pink-500/25 border-pink-400 text-white'
                          : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 rounded-full border border-white/30" style={{ background: o.jacket }} />
                      <span className="truncate">{o.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Hats & Helmets */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Головные уборы</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {HAT_PRESETS.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => {
                        updateRpProfile({ hat: h.id });
                        syncAvatar();
                      }}
                      data-testid={`rp-hat-${h.id}`}
                      className={`p-2 rounded-xl border text-xs font-bold ${
                        rpProfile.hat === h.id
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skin Tone */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-1.5">Тон кожи</div>
                <div className="flex gap-2">
                  {SKIN_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => {
                        updateRpProfile({ skinColor: hex });
                        syncAvatar();
                      }}
                      className={`w-8 h-8 rounded-full border-2 ${
                        rpProfile.skinColor === hex ? 'border-white scale-110' : 'border-white/25'
                      }`}
                      style={{ background: hex }}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'backpack' && (
            <div className="grid grid-cols-2 gap-2">
              {BACKPACK_TOOLS.map((tool) => {
                const active = equippedTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    onClick={() => {
                      setEquippedTool(tool.id);
                      syncAvatar();
                    }}
                    data-testid={`tool-${tool.id}`}
                    className={`p-3 rounded-xl border text-left transition ${
                      active
                        ? 'bg-cyan-500/25 border-cyan-400 text-white shadow'
                        : 'bg-slate-900/75 border-white/10 hover:border-white/25 text-slate-300'
                    }`}
                  >
                    <div className="text-xl leading-none mb-1">{tool.emoji}</div>
                    <div className="font-bold text-xs text-white">{tool.label}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{tool.desc}</div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'emotes' && (
            <div className="grid grid-cols-2 gap-2">
              {EMOTE_LIST.map((em) => {
                const active = activeEmote === em.id;
                return (
                  <button
                    key={em.id}
                    onClick={() => {
                      setActiveEmote(em.id);
                      engineRef.current?.avatar.setEmote(em.id);
                    }}
                    data-testid={`emote-${em.id}`}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 text-left transition ${
                      active
                        ? 'bg-pink-500/25 border-pink-400 text-white'
                        : 'bg-slate-900/75 border-white/10 hover:border-white/25 text-slate-300'
                    }`}
                  >
                    <span className="text-2xl">{em.emoji}</span>
                    <span className="font-bold text-xs">{em.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'jobs' && (
            <div className="space-y-2">
              {BROOKHAVEN_JOBS.map((job) => {
                const active = rpJob === job.id;
                const outfit = OUTFIT_PRESETS.find((o) => o.id === job.defaultOutfit);
                return (
                  <button
                    key={job.id}
                    onClick={() => {
                      setRpJob(job.id);
                      if (outfit) {
                        updateRpProfile({
                          outfit: outfit.id,
                          jacketColor: outfit.jacket,
                          pantsColor: outfit.pants,
                          hat: job.id === 'police' ? 'police_cap' : job.id === 'firefighter' ? 'fire_helmet' : rpProfile.hat,
                        });
                      }
                      syncAvatar();
                    }}
                    data-testid={`rp-job-${job.id}`}
                    className={`w-full p-3 rounded-xl border text-left transition flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-slate-900/75 border-white/10 hover:border-white/25 text-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: job.badge }} />
                        <span className="font-racing font-bold text-sm text-white">{job.label}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{job.desc}</div>
                    </div>
                    {active && <span className="text-[10px] font-bold text-emerald-400 uppercase shrink-0">Активно</span>}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
