import { useEffect, useState } from 'react';
import { Check, Gamepad2, Lock, Palette, Sparkles, X } from 'lucide-react';
import {
  KEY_MODES,
  KEY_MODE_ORDER,
  NOTE_SKINS,
  NOTE_SKIN_ORDER,
  type KeyModeId,
  type NoteSkinId,
} from '../types/game';

interface SkinShopModalProps {
  coins: number;
  unlockedSkins: NoteSkinId[];
  selectedSkin: NoteSkinId;
  unlockedModes: KeyModeId[];
  selectedKeyMode: KeyModeId;
  initialTab?: 'modes' | 'skins';
  onBuySkin: (skinId: NoteSkinId) => void;
  onSelectSkin: (skinId: NoteSkinId) => void;
  onBuyMode: (modeId: KeyModeId) => void;
  onSelectMode: (modeId: KeyModeId) => void;
  onClose: () => void;
}

export default function SkinShopModal({
  coins,
  unlockedSkins,
  selectedSkin,
  unlockedModes,
  selectedKeyMode,
  initialTab = 'modes',
  onBuySkin,
  onSelectSkin,
  onBuyMode,
  onSelectMode,
  onClose,
}: SkinShopModalProps) {
  const [activeTab, setActiveTab] = useState<'modes' | 'skins'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const activeSkinCfg = NOTE_SKINS[selectedSkin];

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0f0b1a]/82 p-2.5 sm:p-4">
      <div className="flex max-h-[94%] w-full max-w-xl flex-col bg-[#231d36] p-3.5 sm:p-5 pixel-box">
        <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-pixel text-base sm:text-lg font-bold text-white pixel-outline-sm">
                COIN SHOP
              </h2>
              <p className="text-[11px] text-slate-300">
                ใช้คอยน์จากการเล่นชนะ (2-11 คอยน์/รอบ ตามความยากและโหมดปุ่ม)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 border-2 border-[#141020] bg-[#151024] px-2.5 py-1">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="8" cy="8" r="6.5" fill="#fbbf24" stroke="#141020" strokeWidth="2" />
                <rect x="7" y="4.5" width="2" height="7" fill="#fef3c7" />
              </svg>
              <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                {coins.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close coin shop"
              className="flex h-9 w-9 items-center justify-center bg-[#32294b] text-white pixel-btn cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Shop Section Tabs */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('modes')}
            className={`flex items-center justify-center gap-1.5 border-2 border-[#141020] py-2 text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'modes'
                ? 'bg-amber-400 text-[#141020]'
                : 'bg-[#161126] text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
            โหมดปุ่ม (2K / 3K / 4K)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('skins')}
            className={`flex items-center justify-center gap-1.5 border-2 border-[#141020] py-2 text-xs font-bold cursor-pointer transition-colors ${
              activeTab === 'skins'
                ? 'bg-amber-400 text-[#141020]'
                : 'bg-[#161126] text-slate-300 hover:text-white'
            }`}
          >
            <Palette className="h-4 w-4" />
            สกินบีท (SKINS)
          </button>
        </div>

        {/* KEY MODES TAB */}
        {activeTab === 'modes' && (
          <div className="mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-1 game-scroll">
            {KEY_MODE_ORDER.map((modeId) => {
              const mode = KEY_MODES[modeId];
              const unlocked = unlockedModes.includes(modeId);
              const active = selectedKeyMode === modeId;
              const canAfford = coins >= mode.cost;

              const padColors =
                mode.laneCount === 2
                  ? [activeSkinCfg.leftTop, activeSkinCfg.rightTop]
                  : mode.laneCount === 3
                  ? [activeSkinCfg.leftTop, activeSkinCfg.midTop, activeSkinCfg.rightTop]
                  : [
                      activeSkinCfg.leftTop,
                      activeSkinCfg.midTop,
                      activeSkinCfg.midTop,
                      activeSkinCfg.rightTop,
                    ];

              const padFronts =
                mode.laneCount === 2
                  ? [activeSkinCfg.leftFront, activeSkinCfg.rightFront]
                  : mode.laneCount === 3
                  ? [activeSkinCfg.leftFront, activeSkinCfg.midFront, activeSkinCfg.rightFront]
                  : [
                      activeSkinCfg.leftFront,
                      activeSkinCfg.midFront,
                      activeSkinCfg.midFront,
                      activeSkinCfg.rightFront,
                    ];

              return (
                <div
                  key={modeId}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-2 p-3 transition-colors ${
                    active
                      ? 'border-emerald-400 bg-[#2c2247]'
                      : 'border-[#141020] bg-[#161126]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Pixel Lane Pads Preview */}
                    <div className="flex shrink-0 items-center justify-center gap-1.5 border-2 border-[#141020] bg-[#100c1c] px-2.5 py-2.5 min-w-[126px]">
                      {mode.keyLabels.map((lbl, idx) => (
                        <div key={`${modeId}-${lbl}-${idx}`} className="flex flex-col items-center">
                          <div
                            className="flex h-6 w-6 items-center justify-center border-2 border-[#141020] font-pixel text-[9px] font-bold text-[#141020]"
                            style={{
                              backgroundColor: padColors[idx],
                              boxShadow: `0 3px 0 ${padFronts[idx]}`,
                            }}
                          >
                            {lbl}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-pixel text-sm font-bold text-white">{mode.label}</span>
                        {unlocked ? (
                          <span className="font-mono text-[10px] font-bold text-emerald-300">
                            ปลดล็อกแล้ว
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                            {mode.cost} COINS
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-200">{mode.labelTh}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {mode.touchHintTh}
                        {mode.coinBonus > 0 && (
                          <span className="ml-1.5 font-mono font-bold text-amber-300">
                            · โบนัสชนะ +{mode.coinBonus}C/รอบ
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 sm:w-36">
                    {active ? (
                      <div className="flex w-full items-center justify-center gap-1.5 border-2 border-[#141020] bg-emerald-500 py-2 text-xs font-bold text-[#141020]">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        กำลังใช้งาน
                      </div>
                    ) : unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectMode(modeId)}
                        className="w-full bg-purple-600 py-2 text-xs font-bold text-white pixel-btn cursor-pointer"
                      >
                        เลือกโหมดนี้
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyMode(modeId)}
                        className={`flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold pixel-btn ${
                          canAfford
                            ? 'bg-amber-400 text-[#141020] cursor-pointer'
                            : 'bg-[#2a233d] text-slate-400 cursor-not-allowed opacity-70'
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {canAfford ? `ซื้อ (${mode.cost} คอยน์)` : `ใช้ ${mode.cost} คอยน์`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* BEAT SKINS TAB */}
        {activeTab === 'skins' && (
          <div className="mt-3 min-h-0 flex-1 grid grid-cols-1 min-[520px]:grid-cols-2 gap-2.5 overflow-y-auto pr-1 game-scroll">
            {NOTE_SKIN_ORDER.map((id) => {
              const sk = NOTE_SKINS[id];
              const unlocked = unlockedSkins.includes(id);
              const active = selectedSkin === id;
              const canAfford = coins >= sk.cost;

              return (
                <div
                  key={id}
                  className={`flex flex-col justify-between border-2 p-3 transition-colors ${
                    active
                      ? 'border-emerald-400 bg-[#2c2247]'
                      : 'border-[#141020] bg-[#161126]'
                  }`}
                >
                  <div>
                    {/* 3D Pixel Beat Block Preview (Left + Mid + Right lane) */}
                    <div className="flex items-center justify-center gap-2 border-2 border-[#141020] bg-[#100c1c] py-3">
                      <svg width="136" height="44" viewBox="0 0 136 44" fill="none" aria-hidden="true">
                        {/* Left note */}
                        <rect x="4" y="16" width="34" height="16" fill={sk.leftFront} stroke="#141020" strokeWidth="2.5" />
                        <polygon points="8,4 34,4 38,16 4,16" fill={sk.leftTop} stroke="#141020" strokeWidth="2.5" strokeLinejoin="round" />
                        <rect x="16" y="7" width="10" height="5" fill="#ffffff" />

                        {/* Center note (for 3K/4K) */}
                        <rect x="51" y="16" width="34" height="16" fill={sk.midFront} stroke="#141020" strokeWidth="2.5" />
                        <polygon points="55,4 81,4 85,16 51,16" fill={sk.midTop} stroke="#141020" strokeWidth="2.5" strokeLinejoin="round" />
                        <rect x="63" y="7" width="10" height="5" fill="#ffffff" />

                        {/* Right note */}
                        <rect x="98" y="16" width="34" height="16" fill={sk.rightFront} stroke="#141020" strokeWidth="2.5" />
                        <polygon points="102,4 128,4 132,16 98,16" fill={sk.rightTop} stroke="#141020" strokeWidth="2.5" strokeLinejoin="round" />
                        <rect x="110" y="7" width="10" height="5" fill="#ffffff" />
                      </svg>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="font-pixel text-xs font-bold text-white">{sk.name}</span>
                      {unlocked ? (
                        <span className="font-mono text-[10px] font-bold text-emerald-300">
                          ปลดล็อกแล้ว
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                          {sk.cost} COINS
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-300">{sk.nameTh}</div>
                  </div>

                  <div className="mt-3">
                    {active ? (
                      <div className="flex w-full items-center justify-center gap-1.5 border-2 border-[#141020] bg-emerald-500 py-2 text-xs font-bold text-[#141020]">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                        กำลังใช้งาน
                      </div>
                    ) : unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectSkin(id)}
                        className="w-full bg-purple-600 py-2 text-xs font-bold text-white pixel-btn cursor-pointer"
                      >
                        สวมใส่สกินนี้
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuySkin(id)}
                        className={`flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold pixel-btn ${
                          canAfford
                            ? 'bg-amber-400 text-[#141020] cursor-pointer'
                            : 'bg-[#2a233d] text-slate-400 cursor-not-allowed opacity-70'
                        }`}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {canAfford ? `ซื้อ (${sk.cost} คอยน์)` : `ต้องใช้ ${sk.cost} คอยน์`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
