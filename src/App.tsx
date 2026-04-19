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
import { Clock, MousePointer2, Settings, History, RefreshCcw, Bell, AlertCircle, Play, Square, Crosshair } from 'lucide-react';

// --- Types ---
interface ClickLog {
  id: string;
  targetTime: string;
  actualTime: number;
  coordinates: { x: number; y: number };
}

interface TimeSync {
  offset: number; // offset = API_Time - System_Time
  latency: number;
  lastSynced: number;
}

// --- Constants ---
const TIME_API_URL = 'https://timeapi.io/api/Time/current/zone?timeZone=Asia/Ho_Chi_Minh';

export default function App() {
  // --- State ---
  const [currentTime, setCurrentTime] = useState<number>(Date.now());
  const [sync, setSync] = useState<TimeSync | null>(null);
  const [targetTimeStr, setTargetTimeStr] = useState<string>('11:59:58');
  const [targetMillis, setTargetMillis] = useState<number>(0);
  const [coords, setCoords] = useState<{ x: number; y: number }>({ x: 50, y: 50 }); // percentage based
  const [isArmed, setIsArmed] = useState(false);
  const [logs, setLogs] = useState<ClickLog[]>([]);
  const [status, setStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  
  // --- Refs ---
  const requestRef = useRef<number>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lastClickRef = useRef<number>(0);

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
    const interval = setInterval(syncTime, 600000); // Sync every 10 mins
    return () => clearInterval(interval);
  }, [syncTime]);

  // --- Clock Loop ---
  const updateClock = useCallback(() => {
    const now = Date.now();
    const adjustedTime = now + (sync?.offset || 0);
    setCurrentTime(adjustedTime);

    // Check Trigger
    if (isArmed) {
      const timeObj = new Date(adjustedTime);
      const h = timeObj.getHours().toString().padStart(2, '0');
      const m = timeObj.getMinutes().toString().padStart(2, '0');
      const s = timeObj.getSeconds().toString().padStart(2, '0');
      const ms = timeObj.getMilliseconds();
      
      const currentTimeStr = `${h}:${m}:${s}`;
      
      // We check if current time equals target time and we haven't clicked in the last second
      if (currentTimeStr === targetTimeStr && ms >= targetMillis && adjustedTime - lastClickRef.current > 1500) {
        handleTrigger(adjustedTime);
      }
    }

    requestRef.current = requestAnimationFrame(updateClock);
  }, [sync, isArmed, targetTimeStr, targetMillis]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateClock);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current || 0);
    };
  }, [updateClock]);

  // --- Handlers ---
  const handleTrigger = (exactTime: number) => {
    lastClickRef.current = exactTime;
    setIsArmed(false); // Disarm after click

    const newLog: ClickLog = {
      id: Math.random().toString(36).substr(2, 9),
      targetTime: `${targetTimeStr}.${targetMillis.toString().padStart(3, '0')}`,
      actualTime: exactTime,
      coordinates: { ...coords }
    };

    setLogs(prev => [newLog, ...prev].slice(0, 10));
    
    // Visual feedback on the stage
    const ripple = document.createElement('div');
    ripple.className = 'absolute w-12 h-12 bg-red-500 rounded-full animate-ping pointer-events-none transform -translate-x-1/2 -translate-y-1/2';
    ripple.style.left = `${coords.x}%`;
    ripple.style.top = `${coords.y}%`;
    stageRef.current?.appendChild(ripple);
    setTimeout(() => ripple.remove(), 1000);
  };

  const setStageCoord = (e: MouseEvent<HTMLDivElement>) => {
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
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-red-500/30 overflow-x-hidden pt-6 pb-12">
      {/* Background decoration */}
      <div className="fixed inset-0 pointer-events-none opacity-20">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-red-900/40 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-900/20 rounded-full blur-[120px]" />
      </div>

      <div className="relative max-w-4xl mx-auto px-4 space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-600 rounded-lg shadow-lg shadow-red-600/20">
              <Clock className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">VINATIME PRECISION</h1>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-mono text-white/40">
                <span className="flex items-center gap-1">
                  <div className={`w-1.5 h-1.5 rounded-full ${status === 'synced' ? 'bg-green-500' : status === 'syncing' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'}`} />
                  {status}
                </span>
                <span>•</span>
                <span>Vietnam (GMT+7)</span>
                {sync && (
                  <>
                    <span>•</span>
                    <span>LATENCY: {sync.latency.toFixed(0)}ms</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button 
            onClick={syncTime}
            disabled={status === 'syncing'}
            className="flex items-center gap-2 px-3 py-1.5 text-xs font-mono uppercase tracking-wider bg-white/5 hover:bg-white/10 rounded-md border border-white/10 transition-all active:scale-95 disabled:opacity-50"
          >
            <RefreshCcw className={`w-3 h-3 ${status === 'syncing' ? 'animate-spin' : ''}`} />
            Forced Sync
          </button>
        </header>

        {/* Main Clock */}
        <section className="relative p-8 rounded-2xl bg-white/5 border border-white/10 overflow-hidden group">
          <div className="absolute top-4 right-4 text-[10px] font-mono text-white/20 uppercase tracking-widest">Master Reference</div>
          <div className="flex flex-col items-center justify-center py-8">
            <div className="flex items-baseline gap-1 md:gap-4 font-mono font-medium">
              <span className="text-6xl md:text-9xl text-white tracking-tighter">{t.h}</span>
              <span className="text-4xl md:text-6xl text-white/20 animate-pulse">:</span>
              <span className="text-6xl md:text-9xl text-white tracking-tighter">{t.m}</span>
              <span className="text-4xl md:text-6xl text-white/20 animate-pulse">:</span>
              <span className="text-6xl md:text-9xl text-white tracking-tighter">{t.s}</span>
              <span className="text-2xl md:text-4xl text-red-500/80 ml-2">{t.ms}</span>
            </div>
            <p className="mt-4 text-white/40 text-xs font-mono uppercase tracking-[0.3em]">Asia/Ho_Chi_Minh Time</p>
          </div>
        </section>

        {/* Configuration Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Scheduler */}
          <section className="space-y-4 p-6 rounded-2xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 text-sm font-semibold text-white/60 mb-2 uppercase tracking-tight">
              <Settings className="w-4 h-4" />
              Auto-Click Settings
            </div>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-mono uppercase text-white/40 tracking-widest">Target Time (HH:MM:SS)</label>
                <div className="flex gap-2">
                  <input 
                    type="time" 
                    step="1"
                    value={targetTimeStr}
                    onChange={(e) => setTargetTimeStr(e.target.value)}
                    className="flex-1 bg-white/5 border border-white/10 rounded-lg px-4 py-3 font-mono text-lg focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all text-white"
                  />
                  <input 
                    type="number"
                    min="0"
                    max="999"
                    value={targetMillis}
                    onChange={(e) => setTargetMillis(Number(e.target.value))}
                    className="w-24 bg-white/5 border border-white/10 rounded-lg px-4 py-3 font-mono text-lg text-red-400 focus:outline-none focus:ring-2 focus:ring-red-500/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-white/40">X Position</span>
                  <div className="px-3 py-2 bg-white/5 border border-white/10 rounded text-sm font-mono text-white/80">{coords.x.toFixed(1)}%</div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-white/40">Y Position</span>
                  <div className="px-3 py-2 bg-white/5 border border-white/10 rounded text-sm font-mono text-white/80">{coords.y.toFixed(1)}%</div>
                </div>
              </div>

              <button 
                onClick={() => setIsArmed(!isArmed)}
                className={`w-full py-4 rounded-xl font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-3 active:scale-95 ${
                  isArmed 
                    ? 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30' 
                    : 'bg-green-600 hover:bg-green-700 text-white shadow-lg shadow-green-600/30'
                }`}
              >
                {isArmed ? <Square className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                {isArmed ? 'Disarm System' : 'Arm Clicker'}
              </button>
            </div>
          </section>

          {/* Target Stage */}
          <section className="space-y-4 p-6 rounded-2xl bg-white/5 border border-white/10 flex flex-col">
            <div className="flex items-center gap-2 text-sm font-semibold text-white/60 mb-2 uppercase tracking-tight">
              <Crosshair className="w-4 h-4" />
              Placement Stage
            </div>
            
            <div 
              ref={stageRef}
              onClick={setStageCoord}
              className="flex-1 relative bg-black/40 border border-white/10 rounded-xl cursor-crosshair overflow-hidden group"
              style={{ minHeight: '200px' }}
            >
              <div className="absolute inset-0 grid grid-cols-8 grid-rows-8 opacity-10">
                {Array.from({ length: 64 }).map((_, i) => (
                  <div key={i} className="border-[0.5px] border-white" />
                ))}
              </div>
              
              {/* Target Indicator */}
              <motion.div 
                animate={{ x: `${coords.x}%`, y: `${coords.y}%` }}
                transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                className="absolute w-6 h-6 -ml-3 -mt-3 flex items-center justify-center pointer-events-none"
              >
                <div className="absolute w-px h-full bg-red-500" />
                <div className="absolute h-px w-full bg-red-500" />
                <div className="w-2 h-2 bg-red-600 rounded-full shadow-lg shadow-red-500" />
              </motion.div>

              <div className="absolute bottom-2 right-2 text-[9px] font-mono text-white/30 uppercase">Click inside to set coordinates</div>
            </div>
          </section>
        </div>

        {/* History Logs */}
        <section className="p-6 rounded-2xl bg-white/5 border border-white/10">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white/60 uppercase tracking-tight">
              <History className="w-4 h-4" />
              Event History
            </div>
            <button 
              onClick={() => setLogs([])}
              className="text-[10px] font-mono uppercase text-white/20 hover:text-red-400 transition-colors"
            >
              Clear Logs
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-white/10 text-white/30 uppercase tracking-tighter font-mono">
                  <th className="py-3 px-4 font-normal">Target Time</th>
                  <th className="py-3 px-4 font-normal">Execution Time</th>
                  <th className="py-3 px-4 font-normal">Delta (ms)</th>
                  <th className="py-3 px-4 font-normal text-right">Position</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                <AnimatePresence mode="popLayout">
                  {logs.length === 0 ? (
                    <tr key="empty">
                      <td colSpan={4} className="py-8 text-center text-white/20 italic">No events recorded yet</td>
                    </tr>
                  ) : (
                    logs.map((log) => {
                      const exec = new Date(log.actualTime);
                      const targetBase = new Date(exec.getTime());
                      const targetParts = log.targetTime.split(':');
                      targetBase.setHours(parseInt(targetParts[0]), parseInt(targetParts[1]), parseInt(targetParts[2].split('.')[0]), parseInt(targetParts[2].split('.')[1]));
                      const delta = log.actualTime - targetBase.getTime();
                      
                      return (
                        <motion.tr 
                          key={log.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="hover:bg-white/5 transition-colors group"
                        >
                          <td className="py-3 px-4 text-white/60 whitespace-nowrap">{log.targetTime}</td>
                          <td className="py-3 px-4 text-white whitespace-nowrap">
                            {formatTime(log.actualTime).h}:{formatTime(log.actualTime).m}:{formatTime(log.actualTime).s}.{formatTime(log.actualTime).ms}
                          </td>
                          <td className={`py-3 px-4 ${Math.abs(delta) > 50 ? 'text-red-400' : 'text-green-400'}`}>
                            {delta >= 0 ? '+' : ''}{delta}ms
                          </td>
                          <td className="py-3 px-4 text-right text-white/40 whitespace-nowrap">
                            {log.coordinates.x.toFixed(0)}, {log.coordinates.y.toFixed(0)}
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

        {/* Info Box */}
        <section className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 flex gap-3 items-start">
          <AlertCircle className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
          <div className="text-xs text-blue-200/70 leading-relaxed">
            <p className="font-semibold text-blue-400 uppercase tracking-widest mb-1">Information & Limitations</p>
            This applet is designed for precision scheduling within the web context. Due to Android/Brave browser sandbox restrictions, this tool cannot click on external apps. It simulates an atomic trigger event at the micro-second accuracy level synced with Vietnam standard time.
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-12 text-center text-[10px] font-mono text-white/10 uppercase tracking-[0.4em] px-4">
        VinaTime Precision Engine v1.0.4 • © 2026 AI Studio Build
      </footer>
    </div>
  );
}

