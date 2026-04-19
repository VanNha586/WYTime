/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback, MouseEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, Settings, History, RefreshCcw, AlertCircle, Play, Square, Minus, Plus, GripVertical, Crosshair, HelpCircle, Move } from 'lucide-react';
import { Capacitor } from '@capacitor/core';

// Native Click Helper
const nativeClick = async (x: number, y: number) => {
  if (Capacitor.getPlatform() === 'android') {
    try {
      // @ts-ignore
      const { AutoClicker } = Capacitor.Plugins;
      if (AutoClicker) {
        await AutoClicker.performClick({ x: Math.round(x), y: Math.round(y) });
      }
    } catch (e) {
      console.error('Native click failed:', e);
    }
  }
};

// --- Types ---
interface ClickLog {
  id: string;
  targetTime: string;
  actualTime: number;
  coordinates: { x: number; y: number };
}

interface TimeSync {
  offset: number; 
  latency: number;
  lastSynced: number;
}

// --- Constants ---
const TIME_API_URL = 'https://timeapi.io/api/Time/current/zone?timeZone=Asia/Ho_Chi_Minh';

export default function App() {
  // --- State ---
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  const [sync, setSync] = useState<TimeSync | null>(null);
  const [targetTimeStr, setTargetTimeStr] = useState<string>('23:59:58');
  const [targetMillis, setTargetMillis] = useState<number>(0);
  const [coords, setCoords] = useState<{ x: number; y: number }>({ x: 50, y: 50 }); // percentage
  const [pixelCoords, setPixelCoords] = useState<{ x: number; y: number }>({ x: 0, y: 0 }); // physical
  const [isArmed, setIsArmed] = useState(false);
  const [logs, setLogs] = useState<ClickLog[]>([]);
  const [status, setStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [panelPos, setPanelPos] = useState({ x: 20, y: 150 });
  
  // --- Refs ---
  const requestRef = useRef<number>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lastClickRef = useRef<number>(0);

  // Update pixel coords when coords (percentage) or window size changes
  useEffect(() => {
    const updatePixels = () => {
      setPixelCoords({
        x: Math.round((coords.x / 100) * window.innerWidth),
        y: Math.round((coords.y / 100) * window.innerHeight)
      });
    };
    updatePixels();
    window.addEventListener('resize', updatePixels);
    return () => window.removeEventListener('resize', updatePixels);
  }, [coords]);

  // --- Sync Logic ---
  const syncTime = useCallback(async () => {
    setStatus('syncing');
    try {
      const start = Date.now();
      const response = await fetch(TIME_API_URL);
      const data = await response.json();
      const end = Date.now();
      const latency = (end - start) / 2;
      const apiTime = new Date(data.dateTime).getTime();
      const systemTimeAtApiMoment = end - latency;
      const offset = apiTime - systemTimeAtApiMoment;
      setSync({ offset, latency, lastSynced: end });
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

    // Trigger Logic for Single-Target
    if (isArmed) {
      const timeObj = new Date(adjustedTime);
      const h = timeObj.getHours().toString().padStart(2, '0');
      const m = timeObj.getMinutes().toString().padStart(2, '0');
      const s = timeObj.getSeconds().toString().padStart(2, '0');
      const ms = timeObj.getMilliseconds();
      const currentTimeStr = `${h}:${m}:${s}`;
      
      if (currentTimeStr === targetTimeStr && ms >= targetMillis && adjustedTime - lastClickRef.current > 1500) {
        handleTrigger(adjustedTime);
      }
    }
    requestRef.current = requestAnimationFrame(updateClock);
  }, [sync, isArmed, targetTimeStr, targetMillis]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateClock);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [updateClock]);

  // --- Handlers ---
  const handleTrigger = (exactTime: number) => {
    lastClickRef.current = exactTime;
    setIsArmed(false); 
    const newLog: ClickLog = {
      id: Math.random().toString(36).substr(2, 9),
      targetTime: `${targetTimeStr}.${targetMillis.toString().padStart(3, '0')}`,
      actualTime: exactTime,
      coordinates: { ...coords }
    };
    setLogs(prev => [newLog, ...prev].slice(0, 10));

    // Call Native Click for Android
    nativeClick(pixelCoords.x, pixelCoords.y);
    
    // Ripple effect for the single target
    const ripple = document.createElement('div');
    ripple.className = 'absolute w-12 h-12 bg-red-500 rounded-full animate-ping pointer-events-none transform -translate-x-1/2 -translate-y-1/2 z-50';
    ripple.style.left = `${coords.x}%`;
    ripple.style.top = `${coords.y}%`;
    stageRef.current?.appendChild(ripple);
    setTimeout(() => ripple.remove(), 1000);
  };

  const handleStageClick = (e: MouseEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setCoords({ x, y });
  };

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
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-red-500/30 overflow-x-hidden pt-6 pb-12 selection:text-white">
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none opacity-20">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-red-900/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-900/20 rounded-full blur-[120px]" />
      </div>

      {/* Floating Controller Panel (Always available) */}
      <motion.div 
        drag
        dragMomentum={false}
        className="fixed z-[9999] flex flex-col bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
        style={{ width: 56, left: panelPos.x, top: panelPos.y }}
      >
        <div className="p-3 bg-white/5 cursor-grab active:cursor-grabbing border-b border-white/10 flex justify-center">
          <Move className="w-5 h-5 text-white/20" />
        </div>
        <div className="flex flex-col items-center py-2 space-y-4">
          <button onClick={() => setIsArmed(!isArmed)} className={`p-3 rounded-full transition-all active:scale-90 ${isArmed ? 'bg-red-500 text-white' : 'bg-green-600 text-white'}`}>
            {isArmed ? <Square className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
          </button>
          <div className="w-8 h-px bg-white/10" />
          <button onClick={() => setPanelPos({ x: 20, y: 150 })} className="p-3 text-white/20 hover:text-white"><RefreshCcw className="w-4 h-4" /></button>
        </div>
      </motion.div>

      <div className="relative max-w-4xl mx-auto px-4 space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-600 rounded-lg shadow-lg shadow-red-600/20">
              <Clock className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight uppercase tracking-tighter">VinaTime Precision</h1>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-mono text-white/40">
                <span className="flex items-center gap-1">
                  <div className={`w-1.5 h-1.5 rounded-full ${status === 'synced' ? 'bg-green-500' : 'bg-yellow-500 animate-pulse'}`} />
                  {status}
                </span>
                <span>•</span>
                <span>Vietnam (GMT+7)</span>
                {sync && (<span>• LATENCY: {sync.latency.toFixed(0)}ms</span>)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-xl border border-white/5">
             <span className="text-[10px] font-mono text-white/40 uppercase">Single Target Mode</span>
             <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          </div>
        </header>

        {/* Global Clock Dashboard */}
        <section className="relative p-12 rounded-3xl bg-white/5 border border-white/10 overflow-hidden text-center group">
            <div className="absolute top-4 right-4 text-[10px] font-mono text-white/20 uppercase tracking-widest">Global Master Synchronization</div>
            <div className="flex items-baseline justify-center gap-1 md:gap-4 font-mono font-medium">
              <span className="text-7xl md:text-9xl text-white tracking-tighter transition-all group-hover:text-red-500/90">{t.h}</span>
              <span className="text-4xl md:text-6xl text-white/10 animate-pulse">:</span>
              <span className="text-7xl md:text-9xl text-white tracking-tighter transition-all group-hover:text-red-500/90">{t.m}</span>
              <span className="text-4xl md:text-6xl text-white/10 animate-pulse">:</span>
              <span className="text-7xl md:text-9xl text-white tracking-tighter transition-all group-hover:text-red-500/90">{t.s}</span>
              <span className="text-3xl md:text-5xl text-blue-500/80 ml-2">{t.ms}</span>
            </div>
            <p className="mt-6 text-white/30 text-[10px] font-mono uppercase tracking-[0.5em] font-light">Precision Atomic Clock Reference</p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Settings Card */}
          <section className="space-y-6 p-6 rounded-2xl bg-white/5 border border-white/10 shadow-xl overflow-hidden relative">
            <div className="flex items-center gap-2 text-sm font-semibold text-white/60 mb-2 uppercase tracking-tight">
              <Settings className="w-4 h-4" /> AUTO-CLICK CONFIGURATION
            </div>
            
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="text-[10px] font-mono uppercase text-white/40 tracking-widest">Scheduled Time (HH:MM:SS:MS)</label>
                <div className="flex gap-2">
                  <input type="time" step="1" value={targetTimeStr} onChange={(e) => setTargetTimeStr(e.target.value)} className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-3 font-mono text-xl text-white outline-none focus:ring-1 focus:ring-red-500/50 transition-all font-mono" />
                  <input type="number" min="0" max="999" value={targetMillis} onChange={(e) => setTargetMillis(Number(e.target.value))} className="w-24 bg-white/5 border border-white/10 rounded-lg px-4 py-3 font-mono text-xl text-red-500 outline-none font-mono" />
                </div>
              </div>

              {/* Pixel Coordinates Controls */}
              <div className="space-y-3">
                <label className="text-[10px] font-mono uppercase text-white/40 tracking-widest">Target Pixel Coordinates</label>
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-mono text-white/30">
                            <span>X AXIS</span>
                            <span>{pixelCoords.x}PX</span>
                        </div>
                        <div className="flex gap-2">
                           <button onClick={() => setCoords(p => ({...p, x: ((pixelCoords.x - 1) / window.innerWidth) * 100}))} className="p-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 text-white transition-colors"><Minus className="w-4 h-4" /></button>
                           <button onClick={() => setCoords(p => ({...p, x: ((pixelCoords.x + 1) / window.innerWidth) * 100}))} className="p-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 text-white transition-colors"><Plus className="w-4 h-4" /></button>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-[10px] font-mono text-white/30">
                            <span>Y AXIS</span>
                            <span>{pixelCoords.y}PX</span>
                        </div>
                        <div className="flex gap-2">
                           <button onClick={() => setCoords(p => ({...p, y: ((pixelCoords.y - 1) / window.innerHeight) * 100}))} className="p-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 text-white transition-colors"><Minus className="w-4 h-4" /></button>
                           <button onClick={() => setCoords(p => ({...p, y: ((pixelCoords.y + 1) / window.innerHeight) * 100}))} className="p-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 text-white transition-colors"><Plus className="w-4 h-4" /></button>
                        </div>
                    </div>
                </div>
              </div>

              <button onClick={() => setIsArmed(!isArmed)} className={`w-full py-5 rounded-2xl font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-3 ${isArmed ? 'bg-red-600 shadow-lg shadow-red-600/30' : 'bg-green-600 shadow-lg shadow-green-600/30'}`}>
                {isArmed ? <Square className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                {isArmed ? 'DISARM SYSTEM' : 'ARM PRECISION CLICKER'}
              </button>
            </div>
          </section>

          {/* Placement Stage */}
          <section className="space-y-4 p-6 rounded-2xl bg-white/5 border border-white/10 flex flex-col min-h-[450px]">
            <div className="flex items-center gap-2 text-sm font-semibold text-white/60 mb-2 uppercase tracking-tight">
              <Crosshair className="w-4 h-4" /> PRECISION PLACEMENT STAGE
            </div>
            
            <div ref={stageRef} onClick={handleStageClick} className="flex-1 relative bg-black/60 border border-white/5 rounded-2xl overflow-hidden cursor-crosshair group">
              {/* Grid Lines */}
              <div className="absolute inset-0 grid grid-cols-12 grid-rows-12 opacity-5 pointer-events-none transition-opacity group-hover:opacity-[0.08]">
                {Array.from({ length: 144 }).map((_, i) => (<div key={i} className="border-[0.5px] border-white" />))}
              </div>

              {/* Single Target Point */}
              <motion.div
                animate={{ left: `${coords.x}%`, top: `${coords.y}%` }}
                transition={{ type: 'spring', damping: 25, stiffness: 400 }}
                className="absolute w-12 h-12 -ml-6 -mt-6 z-10 pointer-events-none"
              >
                <div className="absolute inset-0 rounded-full border border-red-500 bg-red-500/20 flex items-center justify-center shadow-[0_0_15px_rgba(239,68,68,0.3)] backdrop-blur-[1px]">
                   <div className="w-1.5 h-1.5 bg-red-500 rounded-full" />
                </div>
                <div className="absolute top-1/2 left-[-20px] right-[-20px] h-px bg-red-500/30" />
                <div className="absolute left-1/2 top-[-20px] bottom-[-20px] w-px bg-red-500/30" />
              </motion.div>

              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[9px] font-mono text-white/20 uppercase tracking-[0.2em] whitespace-nowrap">
                Click canvas to relocate target point
              </div>
            </div>
          </section>
        </div>

        {/* System Activity Logs */}
        <section className="p-6 rounded-2xl bg-white/5 border border-white/10">
          <div className="flex items-center justify-between mb-6 text-sm font-semibold text-white/60 uppercase tracking-tight">
            <div className="flex items-center gap-2"><History className="w-4 h-4" /> SYSTEM ACTIVITY LOGS</div>
            <button onClick={() => setLogs([])} className="text-[10px] font-mono uppercase text-white/20 hover:text-red-400 border border-white/5 px-3 py-1 rounded-lg transition-colors">Clear All</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-[10px]">
              <thead>
                <tr className="border-b border-white/10 text-white/30 uppercase tracking-[0.1em]">
                  <th className="py-4 px-4 font-normal">Reference Time</th>
                  <th className="py-4 px-4 font-normal">System Execution</th>
                  <th className="py-4 px-4 font-normal">X,Y Coords (PX)</th>
                  <th className="py-4 px-4 font-normal text-right">Drift (MS)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                <AnimatePresence mode="popLayout">
                  {logs.length === 0 ? (
                    <tr key="empty"><td colSpan={4} className="py-12 text-center text-white/10 italic font-light tracking-[0.3em] uppercase">No execution data detected</td></tr>
                  ) : (
                    logs.map((log) => {
                      const exec = new Date(log.actualTime);
                      const targetParts = log.targetTime.split(':');
                      const targetBase = new Date(exec.getTime());
                      targetBase.setHours(parseInt(targetParts[0]), parseInt(targetParts[1]), parseInt(targetParts[2].split('.')[0]), parseInt(targetParts[2].split('.')[1]));
                      const delta = log.actualTime - targetBase.getTime();
                      return (
                        <motion.tr key={log.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="hover:bg-white/5 transition-all text-white/60">
                          <td className="py-4 px-4">{log.targetTime}</td>
                          <td className="py-4 px-4 text-white">
                            {formatTime(log.actualTime).h}:{formatTime(log.actualTime).m}:{formatTime(log.actualTime).s}.{formatTime(log.actualTime).ms}
                          </td>
                          <td className="py-4 px-4 text-white/40">
                             {Math.round((log.coordinates.x / 100) * window.innerWidth)}PX, {Math.round((log.coordinates.y / 100) * window.innerHeight)}PX
                          </td>
                          <td className={`py-4 px-4 text-right ${Math.abs(delta) > 50 ? 'text-red-400' : 'text-green-400'}`}>
                            {delta >= 0 ? '+' : ''}{delta}ms
                          </td>
                        </motion.tr>
                      );
                    })
                  )}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <footer className="mt-16 text-center text-[10px] font-mono text-white/10 uppercase tracking-[0.5em] px-4 font-light">
        PRECISION ENGINE v3.0.0-SINGLE • ATOMIC CLOCK SYNC READY
      </footer>
    </div>
  );
}


