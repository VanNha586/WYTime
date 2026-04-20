/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, RefreshCcw, Target, Play, Square, Eye, EyeOff, Plus, Minus, Settings as SettingsIcon, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { registerPlugin, Capacitor } from '@capacitor/core';

// --- Native Plugin ---
const AutoClicker = registerPlugin<any>('AutoClicker');

// --- Types ---
interface TimeSync {
  offset: number; 
  latency: number;
  lastSynced: number;
}

interface ScheduledClick {
  h: number;
  m: number;
  s: number;
  active: boolean;
}

interface ClickPosition {
  x: number;
  y: number;
}

// --- Constants ---
const TIME_API_URL = 'https://timeapi.io/api/Time/current/zone?timeZone=Asia/Ho_Chi_Minh';

export default function App() {
  // --- State ---
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  const [sync, setSync] = useState<TimeSync | null>(null);
  const [status, setStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  
  // New States for Clicking Logic
  const [schedule, setSchedule] = useState<ScheduledClick>({ h: 0, m: 0, s: 0, active: false });
  const [position, setPosition] = useState<ClickPosition>({ x: 100, y: 100 });
  const [isVisible, setIsVisible] = useState(true);
  const [ripples, setRipples] = useState<{id: number, x: number, y: number}[]>([]);
  const [accessEnabled, setAccessEnabled] = useState<boolean>(false);
  const [overlayEnabled, setOverlayEnabled] = useState<boolean>(false);
  
  // --- Refs ---
  const requestRef = useRef<number>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastTriggeredRef = useRef<string | null>(null);

  // --- Logic Helpers ---
  const syncScheduleToCurrent = () => {
    const d = new Date(currentTime);
    setSchedule(prev => ({ 
      ...prev, 
      h: d.getHours(), 
      m: d.getMinutes(), 
      s: d.getSeconds() 
    }));
  };

  useEffect(() => {
    // Initial sync of schedule when first synced
    if (status === 'synced' && schedule.h === 0 && schedule.m === 0) {
      syncScheduleToCurrent();
    }
  }, [status]);
  const triggerHaptic = () => {
    if ('vibrate' in navigator) {
      navigator.vibrate([50, 30, 50]);
    }
  };

  const addRipple = (x: number, y: number) => {
    const id = Date.now();
    setRipples(prev => [...prev.slice(-3), { id, x, y }]);
    setTimeout(() => setRipples(prev => prev.filter(r => r.id !== id)), 1000);
  };

  const handleManualClick = () => {
    triggerHaptic();
    
    // Calculate absolute screen coordinates for Native Bridge
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      // 'position' is relative to the container. We add rect.left/top for window relative, 
      // then multiply by devicePixelRatio for physical screen pixels.
      const physicalX = Math.round((rect.left + position.x + 20) * (window.devicePixelRatio || 1));
      const physicalY = Math.round((rect.top + position.y + 20) * (window.devicePixelRatio || 1));
      
      addRipple(position.x, position.y);

      if (Capacitor.getPlatform() === 'android') {
        AutoClicker.nativeClick({ x: physicalX, y: physicalY })
          .catch((e: any) => console.warn('Native click failed:', e));
      }
    }
  };

  const checkAccessibility = useCallback(async () => {
    if (Capacitor.getPlatform() === 'android') {
      try {
        const { enabled } = await AutoClicker.checkAccessibility();
        setAccessEnabled(enabled);
        
        const overlayRes = await AutoClicker.checkOverlayPermission();
        setOverlayEnabled(overlayRes.enabled);
      } catch (e) {
        console.error('Check permissions failed', e);
      }
    }
  }, []);

  useEffect(() => {
    checkAccessibility();
    const inv = setInterval(checkAccessibility, 3000);
    return () => clearInterval(inv);
  }, [checkAccessibility]);

  const openSettings = () => {
    if (Capacitor.getPlatform() === 'android') {
      AutoClicker.openAccessibilitySettings();
    }
  };

  const openOverlaySettings = () => {
    if (Capacitor.getPlatform() === 'android') {
      AutoClicker.openOverlaySettings();
    }
  };

  // --- Sync Logic (Multi-sample Precision) ---
  const syncTime = useCallback(async () => {
    setStatus('syncing');
    let bestOffset = 0;
    let minLatency = Infinity;
    const samples = 4;

    try {
      for (let i = 0; i < samples; i++) {
        const start = Date.now();
        const apiResponse = await window.fetch(TIME_API_URL + `&cb=${Math.random()}`);
        const data = await apiResponse.json();
        const end = Date.now();
        const latency = (end - start) / 2;
        
        if (latency < minLatency) {
          minLatency = latency;
          const apiTime = new Date(data.dateTime).getTime();
          const systemTimeAtApiMoment = end - latency;
          bestOffset = apiTime - systemTimeAtApiMoment;
        }
        // Small delay between samples
        await new Promise(r => setTimeout(r, 100));
      }
      
      setSync({ offset: bestOffset, latency: minLatency, lastSynced: Date.now() });
      setStatus('synced');
    } catch (err) {
      console.error('Sync failed:', err);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    syncTime();
    const interval = setInterval(syncTime, 600000);
    return () => clearInterval(interval);
  }, [syncTime]);

  // --- Clock Loop ---
  const updateClock = useCallback(() => {
    const now = Date.now();
    const adjustedTime = now + (sync?.offset || 0);
    setCurrentTime(adjustedTime);

    // Check Schedule
    if (schedule.active) {
      const d = new Date(adjustedTime);
      const timeStr = `${d.getHours()}:${d.getMinutes()}:${d.getSeconds()}`;
      const targetStr = `${schedule.h}:${schedule.m}:${schedule.s}`;

      if (timeStr === targetStr && lastTriggeredRef.current !== targetStr) {
        lastTriggeredRef.current = targetStr;
        handleManualClick();
        // In a real Android environment, we would call the native bridge here
      } else if (timeStr !== targetStr) {
        lastTriggeredRef.current = null;
      }
    }

    requestRef.current = requestAnimationFrame(updateClock);
  }, [sync, schedule, position]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateClock);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [updateClock]);

  const formatTime = (time: number) => {
    const d = new Date(time);
    return {
      h: d.getHours().toString().padStart(2, '0'),
      m: d.getMinutes().toString().padStart(2, '0'),
      s: d.getSeconds().toString().padStart(2, '0'),
      ms: d.getMilliseconds().toString().padStart(3, '0')
    };
  };

  const t = formatTime(currentTime);

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-red-500/30 selection:text-white flex flex-col items-center">
      {/* Background decoration - Fixed and full screen */}
      <div className="fixed inset-0 pointer-events-none opacity-20 overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-red-900/40 rounded-full blur-[140px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-blue-900/20 rounded-full blur-[140px]" />
      </div>

      {/* Main Mobile App Container: 1.080x2.400 ratio is exactly 9:20. */}
      <div 
        ref={containerRef}
        className="relative w-full max-w-[440px] min-h-screen bg-[#080808]/60 backdrop-blur-3xl border-x border-white/5 flex flex-col px-7 pt-12 pb-12 shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden"
      >
        {/* Notch Area Simulation */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-36 h-7 bg-[#050505] rounded-b-3xl border-x border-b border-white/10 flex items-center justify-center">
          <div className="w-10 h-1 bg-white/5 rounded-full" />
        </div>

        {/* DRAGGABLE TARGET */}
        {isVisible && (
          <motion.div
            drag
            dragMomentum={false}
            dragConstraints={containerRef}
            onDrag={(_, info) => {
              setPosition(prev => ({ x: prev.x + info.delta.x, y: prev.y + info.delta.y }));
            }}
            initial={false}
            style={{ x: position.x, y: position.y }}
            className="absolute z-[100] cursor-grab active:cursor-grabbing group"
          >
            <div className="relative">
              <div className="absolute -inset-4 border border-red-500/20 rounded-full animate-ping [animation-duration:2s]" />
              <div className="bg-red-600/20 backdrop-blur-sm border border-red-500 rounded-full p-2 group-active:scale-110 transition-transform shadow-[0_0_15px_rgba(220,38,38,0.3)]">
                <Target className="w-6 h-6 text-red-500" />
              </div>
              <div className="absolute top-10 left-1/2 -translate-x-1/2 bg-black/80 px-2 py-1 rounded text-[8px] font-mono whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                X:{Math.round(position.x)} Y:{Math.round(position.y)}
              </div>
            </div>
          </motion.div>
        )}

        {/* RIPPLES ON CLICK */}
        <AnimatePresence>
          {ripples.map(r => (
            <motion.div
              key={r.id}
              initial={{ scale: 0, opacity: 0.8 }}
              animate={{ scale: 4, opacity: 0 }}
              exit={{ opacity: 0 }}
              style={{ left: r.x + 20, top: r.y + 20 }}
              className="absolute z-[99] w-10 h-10 border-2 border-red-500 rounded-full pointer-events-none"
            />
          ))}
        </AnimatePresence>

        <div className="flex-1 flex flex-col space-y-8">
          {/* Header --- High Density Status Rail */}
          <header className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3.5">
                <div className="relative group">
                  <div className="absolute inset-0 bg-red-600 blur-md opacity-20 group-hover:opacity-40 transition-opacity" />
                  <div className="relative p-2.5 bg-red-600 rounded-xl shadow-lg border border-red-500/50 transition-transform active:scale-95">
                    <Clock className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <h1 className="text-sm font-black tracking-[0.3em] uppercase text-white leading-none">VINATIME</h1>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-[7px] font-mono text-white/20 uppercase tracking-widest">Master Reference</span>
                    <div className="h-[1px] w-4 bg-white/10" />
                    <span className="text-[7px] font-mono text-red-500/60 uppercase tracking-widest font-bold">Encrypted</span>
                  </div>
                </div>
              </div>
              
              <button 
                onClick={() => status !== 'syncing' && syncTime()} 
                className={`group relative p-3 rounded-2xl bg-white/5 border border-white/10 active:scale-90 transition-all ${status === 'syncing' ? 'opacity-50' : 'hover:bg-white/10 hover:border-white/20'}`}
              >
                <div className="absolute inset-0 bg-white/5 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
                <RefreshCcw className={`relative w-4 h-4 text-white/40 group-hover:text-white transition-colors ${status === 'syncing' ? 'animate-spin text-red-500' : ''}`} />
              </button>
            </div>

            {/* Hardware-style Data Bar */}
            <div className="grid grid-cols-3 gap-1 bg-white/[0.02] p-1 rounded-2xl border border-white/5">
              <div className="bg-white/5 rounded-xl p-3 flex flex-col items-center justify-center text-center">
                <span className="text-[7px] font-mono text-white/30 uppercase tracking-widest mb-1">State</span>
                <div className="flex items-center gap-1.5">
                  <div className={`w-1 h-1 rounded-full ${status === 'synced' ? 'bg-green-500 shadow-[0_0_5px_#22c55e]' : 'bg-yellow-500 animate-pulse'}`} />
                  <span className="text-[9px] font-bold text-white/60 uppercase tracking-tight">{status}</span>
                </div>
              </div>
              <div className="bg-white/5 rounded-xl p-3 flex flex-col items-center justify-center text-center border-x border-white/5">
                <span className="text-[7px] font-mono text-white/30 uppercase tracking-widest mb-1">Drift</span>
                <span className="text-[9px] font-bold text-blue-400 font-mono tracking-tight">{sync ? `±${(sync.latency/4).toFixed(1)}ms` : '---'}</span>
              </div>
              <div className="bg-white/5 rounded-xl p-3 flex flex-col items-center justify-center text-center">
                <span className="text-[7px] font-mono text-white/30 uppercase tracking-widest mb-1">Latency</span>
                <span className="text-[9px] font-bold text-white/60 font-mono tracking-tight">{sync ? `${sync.latency.toFixed(0)}ms` : '---'}</span>
              </div>
            </div>
          </header>

          {/* Main Display Area --- Immersive Instrument Feel */}
          <section className="flex-1 flex flex-col justify-center items-center py-10 relative overflow-hidden group">
              {/* Technical Grid Overlay */}
              <div className="absolute inset-x-0 h-[1px] bg-white/[0.04] top-1/4" />
              <div className="absolute inset-x-0 h-[1px] bg-white/[0.04] top-3/4" />
              <div className="absolute inset-y-0 w-[1px] bg-white/[0.04] left-1/4" />
              <div className="absolute inset-y-0 w-[1px] bg-white/[0.04] left-3/4" />
              
              {/* Concentric Signal Rings */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 border border-white/5 rounded-full scale-100 group-hover:scale-105 transition-transform duration-1000" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-56 h-56 border border-red-500/5 rounded-full animate-ping [animation-duration:4s]" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 border-t border-r border-blue-500/20 rounded-full animate-spin [animation-duration:12s]" />

              {/* Digital Clock Core */}
              <div className="relative z-10 flex flex-col items-center">
                <div className="flex flex-col items-center mb-10 overflow-hidden h-4">
                  <div className="text-[8px] font-mono text-blue-500 uppercase tracking-[0.8em] font-bold animate-pulse">Master Signal Sync</div>
                  <div className="text-[6px] font-mono text-white/10 uppercase tracking-widest mt-1">Ref: 2026.Node.1A</div>
                </div>
                
                <div className="flex items-baseline font-mono font-black italic gap-1">
                  <span className="text-6xl sm:text-8xl text-white tracking-tighter drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">{t.h}</span>
                  <span className="text-3xl sm:text-4xl text-white/5 pb-2">:</span>
                  <span className="text-6xl sm:text-8xl text-white tracking-tighter drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">{t.m}</span>
                  <span className="text-3xl sm:text-4xl text-white/5 pb-2">:</span>
                  <span className="text-6xl sm:text-8xl text-red-600 tracking-tighter drop-shadow-[0_0_20px_rgba(220,38,38,0.2)]">{t.s}</span>
                </div>

                <div className="mt-12 flex items-center gap-5">
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-[1px] bg-blue-500" />
                    <div className="w-1 h-[1px] bg-blue-500/50" />
                  </div>
                  <span className="text-4xl font-mono font-bold text-blue-500 tracking-[0.2em]">{t.ms}</span>
                  <div className="flex items-center gap-1">
                    <div className="w-1 h-[1px] bg-blue-500/50" />
                    <div className="w-1.5 h-[1px] bg-blue-500" />
                  </div>
                </div>
                
                <div className="mt-16 flex flex-col items-center gap-2">
                  <div className="w-12 h-[1px] bg-white/5" />
                  <p className="text-[9px] font-mono text-white/20 uppercase tracking-[0.5em] font-light">
                    HCMC Standard Time
                  </p>
                </div>
              </div>
          </section>

          {/* Scheduled Click Controller */}
          <section className="bg-white/5 rounded-3xl border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[8px] font-mono text-white/30 uppercase tracking-[0.4em]">Scheduled Action</span>
                <button 
                  onClick={syncScheduleToCurrent}
                  title="Sync with current time"
                  className="p-1 hover:bg-white/5 rounded transition-colors"
                >
                  <RefreshCcw className="w-2.5 h-2.5 text-blue-500/50 hover:text-blue-500" />
                </button>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsVisible(!isVisible)}
                  className="p-2 bg-white/5 rounded-lg border border-white/10 hover:border-blue-500 animate-pulse-slow"
                >
                  {isVisible ? <Eye className="w-3 h-3 text-blue-500" /> : <EyeOff className="w-3 h-3 text-white/20" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4">
              {[ {label: 'H', v: 'h', max: 23}, {label: 'M', v: 'm', max: 59}, {label: 'S', v: 's', max: 59} ].map((unit) => (
                <div key={unit.v} className="flex flex-col items-center gap-1">
                  <button 
                    onClick={() => setSchedule(prev => ({ ...prev, [unit.v]: (prev[unit.v as keyof ScheduledClick] as number + 1) % (unit.max + 1) }))}
                    className="p-1 hover:text-red-500 text-white/20"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={(schedule[unit.v as keyof ScheduledClick] as number).toString().padStart(2, '0')}
                    onChange={(e) => {
                      const val = parseInt(e.target.value.replace(/\D/g, '').slice(-2));
                      if (!isNaN(val)) {
                        setSchedule(prev => ({ ...prev, [unit.v]: Math.min(val, unit.max) }));
                      } else if (e.target.value === '') {
                        setSchedule(prev => ({ ...prev, [unit.v]: 0 }));
                      }
                    }}
                    className="bg-white/10 rounded-lg w-12 py-2 text-center font-mono text-lg font-bold text-white border border-transparent focus:border-red-500/50 outline-none transition-colors"
                  />
                  <button 
                    onClick={() => setSchedule(prev => ({ ...prev, [unit.v]: (prev[unit.v as keyof ScheduledClick] as number - 1 + (unit.max + 1)) % (unit.max + 1) }))}
                    className="p-1 hover:text-red-500 text-white/20"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-[6px] font-mono text-white/20 uppercase">{unit.label}</span>
                </div>
              ))}
            </div>

            {!accessEnabled && Capacitor.getPlatform() === 'android' && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 flex items-center gap-3">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <div className="flex-1">
                  <p className="text-[9px] font-bold text-red-500 uppercase">Accessibility Required</p>
                  <p className="text-[8px] text-white/40 leading-tight">Enable 'VinaTime Precision' in Accessibility settings for background clicks.</p>
                </div>
                <button 
                  onClick={openSettings}
                  className="p-2 bg-red-600 rounded-lg shadow-lg active:scale-95 transition-transform"
                >
                  <SettingsIcon className="w-3 h-3 text-white" />
                </button>
              </div>
            )}

            {!overlayEnabled && Capacitor.getPlatform() === 'android' && (
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-3 flex items-center gap-3">
                <AlertCircle className="w-4 h-4 text-blue-500 shrink-0" />
                <div className="flex-1">
                  <p className="text-[9px] font-bold text-blue-500 uppercase">Overlay Required</p>
                  <p className="text-[8px] text-white/40 leading-tight">Enable 'Display over other apps' to allow clicks while outside this application.</p>
                </div>
                <button 
                  onClick={openOverlaySettings}
                  className="p-2 bg-blue-600 rounded-lg shadow-lg active:scale-95 transition-transform"
                >
                  <SettingsIcon className="w-3 h-3 text-white" />
                </button>
              </div>
            )}

            <button 
              onClick={() => setSchedule(prev => ({ ...prev, active: !prev.active }))}
              className={`w-full py-4 rounded-2xl flex items-center justify-center gap-3 font-mono text-xs uppercase tracking-widest transition-all ${schedule.active ? 'bg-red-600 shadow-lg shadow-red-600/30' : 'bg-white/10 hover:bg-white/20'}`}
            >
              {schedule.active ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {schedule.active ? 'Stop Scheduler' : 'Start Scheduler'}
            </button>
          </section>

          {/* Expanded Hardware Footer */}
          <footer className="pt-10 border-t border-white/5 space-y-10">
            <div className="grid grid-cols-2 gap-4">
               <div className="space-y-1">
                 <div className="text-[6px] font-mono text-white/20 uppercase tracking-widest">Sync Hash</div>
                 <div className="text-[8px] font-mono text-white/40 truncate">REF_7B_09X_A12</div>
               </div>
               <div className="space-y-1 text-right">
                 <div className="text-[6px] font-mono text-white/20 uppercase tracking-widest">Protocol</div>
                 <div className="text-[8px] font-mono text-blue-500/60 font-bold tracking-widest">X-ATOMIC-V2</div>
               </div>
            </div>

            <div className="flex justify-between items-center text-[7px] font-mono text-white/20 uppercase tracking-[0.3em] font-medium px-2">
              <span className="flex items-center gap-2">
                <div className="w-1 h-3 border-l border-blue-500/40" />
                Signal Level: 100%
              </span>
              <span>1080x2400 Optimized</span>
            </div>
            
            <div className="text-center pt-4 opacity-30 group-hover:opacity-60 transition-opacity">
               <div className="text-[9px] font-mono text-white uppercase tracking-[1em] font-light">
                 TRUE ATOMIC REFERENCE
               </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}


