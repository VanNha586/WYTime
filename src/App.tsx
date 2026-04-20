/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Clock, RefreshCcw, ChevronLeft, Info, Settings as SettingsIcon, MinusSquare, Maximize2, Power } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Capacitor } from '@capacitor/core';

// --- Types ---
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
  const [status, setStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  
  // Săn Sale Specific States
  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [isMinimized, setIsMinimized] = useState(false);
  const [bubbleScale, setBubbleScale] = useState(1);
  const [isTargetActive, setIsTargetActive] = useState(false);
  const [targetH, setTargetH] = useState<string>('00');
  const [targetM, setTargetM] = useState<string>('00');
  const [targetS, setTargetS] = useState<string>('00');
  
  // --- Refs ---
  const requestRef = useRef<number>(null);
  const lastSecondRef = useRef<number>(-1);

  const triggerHaptic = () => {
    if ('vibrate' in navigator) {
      navigator.vibrate([10, 50]);
    }
  };

  // --- Sync Logic ---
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

    const d = new Date(adjustedTime);
    const seconds = d.getSeconds();

    // Haptic feedback on each second for the last 3 seconds
    if (countdownEnabled && seconds >= 57 && seconds !== lastSecondRef.current) {
      lastSecondRef.current = seconds;
      triggerHaptic();
    }

    requestRef.current = requestAnimationFrame(updateClock);
  }, [sync, countdownEnabled]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateClock);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [updateClock]);

  const formatTime = (time: number) => {
    const d = new Date(time);
    const ms = d.getMilliseconds();
    return {
      h: d.getHours().toString().padStart(2, '0'),
      m: d.getMinutes().toString().padStart(2, '0'),
      s: d.getSeconds().toString().padStart(2, '0'),
      f: Math.floor(ms / 100).toString() // First decimal digit
    };
  };

  const t = formatTime(currentTime);

  // Countdown calculations
  const date = new Date(currentTime);
  const currentSeconds = date.getSeconds();
  const currentMs = date.getMilliseconds();
  
  // Calculate relative to target time if set
  const targetDate = new Date(date);
  targetDate.setHours(parseInt(targetH), parseInt(targetM), parseInt(targetS), 0);
  const timeToTarget = targetDate.getTime() - currentTime;

  // Progress from 0% at :57.000 to 100% at :00.000 (next minute) 
  // OR 3s before target time
  let barWidth = 0;
  let showCountdown = false;

  if (isTargetActive && timeToTarget > 0 && timeToTarget <= 3000) {
    showCountdown = true;
    barWidth = ((3000 - timeToTarget) / 3000) * 100;
  } else if (countdownEnabled && currentSeconds >= 57) {
    showCountdown = true;
    const elapsedMsSinceStart = (currentSeconds - 57) * 1000 + currentMs;
    barWidth = Math.min(100, (elapsedMsSinceStart / 3000) * 100);
  } else if (countdownEnabled && currentSeconds < 1) {
    showCountdown = true;
    barWidth = 100;
  }

  const isTargetHit = isTargetActive && Math.abs(timeToTarget) <= 500;
  const isBamTarget = isTargetActive && timeToTarget <= 500 && timeToTarget >= -1000;
  const isBamMinute = false; // "BẤM!" now only shows for target hit per user request

  return (
    <div className="min-h-screen bg-[#F0F4F2] text-[#1A1A1A] font-sans selection:bg-[#008E1A]/20 flex flex-col items-center">
      
      {/* Minimized Bubble Mode */}
      <AnimatePresence>
        {isMinimized && (
          <motion.div
            drag
            dragMomentum={false}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: bubbleScale, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            className="fixed z-[9999] bottom-20 right-5 w-48 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-green-500/20 rounded-3xl p-3 flex flex-col items-center cursor-grab active:cursor-grabbing origin-bottom-right"
          >
            {/* Resize Handle - Bottom Right (Smaller to avoid obscuring bar) */}
            <motion.div
              drag
              dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }}
              dragElastic={0}
              onDrag={(_, info) => {
                const delta = -info.delta.x - info.delta.y;
                setBubbleScale(prev => Math.max(0.6, Math.min(prev + delta / 200, 2.5)));
              }}
              className="absolute -bottom-1 -right-1 w-4 h-4 bg-[#008E1A] rounded-full flex items-center justify-center cursor-nwse-resize z-20 shadow-sm border border-white"
            >
              <Maximize2 className="w-2 h-2 text-white rotate-90" />
            </motion.div>

            <div className="flex items-center justify-between w-full mb-2">
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <button 
                onClick={() => setIsMinimized(false)}
                className="p-1 hover:bg-gray-100 rounded-full"
              >
                <Maximize2 className="w-3 h-3 text-gray-400" />
              </button>
            </div>
            
            <div className="font-mono font-black italic flex items-baseline gap-1">
              <span className="text-2xl text-gray-800">{t.h}:{t.m}:</span>
              <span className="text-2xl text-green-600">{t.s}</span>
              <span className="text-sm text-orange-500">.{t.f}</span>
            </div>
            
            {/* Minimized Countdown Bar */}
            {countdownEnabled && showCountdown && (
              <div className="w-full mt-3 px-1 relative">
                {/* Minimized BẤM! Label - Repositioned to TOP per user request */}
                <AnimatePresence>
                  {barWidth >= 83.3 && (
                    <motion.div
                      initial={{ opacity: 0, y: -75 }}
                      animate={{ opacity: 1, y: -75 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0 }}
                      className="absolute left-1/2 -translate-x-1/2 bg-[#008E1A] text-white text-[11px] font-black px-4 py-1.5 rounded-full shadow-lg z-[50] italic border border-white/20 whitespace-nowrap"
                    >
                      BẤM!
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="relative h-1 w-full bg-[#008E1A]/10 rounded-full overflow-hidden">
                  <motion.div 
                    className="absolute inset-0 origin-left bg-[#008E1A]"
                    style={{ width: `${barWidth}%` }}
                    transition={{ type: 'tween', ease: 'linear', duration: 0 }}
                  />
                  {/* Minimized Dots */}
                  <div className="absolute inset-0 flex justify-between px-0.5 pointer-events-none">
                    {[3, 2.5, 2, 1.5, 1, 0.5, 0].map((val, i) => {
                      const markerPercent = (i / 6) * 100;
                      const isReached = barWidth >= markerPercent;
                      const isInteger = Number.isInteger(val);
                      return (
                        <div key={i} className="flex h-full items-center relative">
                          <div 
                            className={`rounded-full transition-all duration-300 ${
                              isReached ? 'bg-[#008E1A] ring-1 ring-white' : 'bg-[#008E1A]/20'
                            } ${isInteger ? 'w-1 h-1' : 'w-0.5 h-0.5'}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`relative w-full max-w-[440px] min-h-screen bg-white flex flex-col transition-opacity duration-300 ${isMinimized ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        
        {/* Header - Săn Sale Style */}
        <header className="bg-[#008E1A] pt-12 pb-6 px-6 flex items-center gap-4 text-white">
          <h1 className="text-xl font-bold tracking-tight uppercase">Đồng hồ săn sale</h1>
          <div className="flex-1" />
          <button 
            onClick={() => status !== 'syncing' && syncTime()}
            className={status === 'syncing' ? 'animate-spin' : ''}
          >
            <RefreshCcw className="w-5 h-5 text-white/80" />
          </button>
        </header>

        <main className="flex-1 px-5 pt-8 space-y-6">
          
          {/* Main Display Card */}
          <section className="bg-white rounded-[40px] shadow-[0_10px_40px_rgba(0,0,0,0.04)] border border-gray-100 p-8 flex flex-col items-center">
            
            {/* Clock Core */}
            <div className="relative flex flex-col items-center">
              <div className="flex items-baseline font-mono font-black italic">
                <span className="text-[52px] leading-none text-gray-900 tracking-tighter">{t.h}:{t.m}:</span>
                <span className="text-[52px] leading-none text-[#008E1A] tracking-tighter ml-1">{t.s}</span>
                <span className="text-4xl leading-none text-[#F29423] ml-1">.{t.f}</span>
              </div>
              
              <p className="mt-6 text-gray-400 text-[11px] font-medium tracking-tight">
                Click vào đây để điều chỉnh đơn vị thời gian
              </p>
            </div>

            {/* Progress Countdown Bar */}
            <AnimatePresence>
              {countdownEnabled && (
                <motion.div 
                  initial={{ height: 0, opacity: 0, marginBottom: 0 }}
                  animate={{ height: 'auto', opacity: 1, marginBottom: 0 }}
                  exit={{ height: 0, opacity: 0, marginBottom: 0 }}
                  className="w-full px-2 relative"
                >
                  <div className="mt-8 pb-16">
                    {/* BẤM Call to Action */}
                    <AnimatePresence>
                      {showCountdown && isBamTarget && (
                        <motion.div
                          initial={{ opacity: 0, y: 55 }}
                          animate={{ opacity: 1, y: 55 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0 }}
                          className="absolute left-1/2 -translate-x-1/2 z-[30] px-8 py-2 bg-[#008E1A] text-white font-black text-2xl rounded-full shadow-[0_4px_20px_rgba(0,142,26,0.4)] flex items-center justify-center pointer-events-none italic"
                        >
                          BẤM!
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div className="relative h-1 w-full bg-[#008E1A]/10 rounded-full overflow-hidden">
                      {showCountdown && (
                        <motion.div 
                          className="absolute inset-0 origin-left bg-[#008E1A]"
                          style={{ width: `${barWidth}%` }}
                          transition={{ type: 'tween', ease: 'linear', duration: 0 }}
                        />
                      )}
                      {/* Dots on the track */}
                      <div className="absolute inset-0 flex justify-between px-1 pointer-events-none">
                        {[3, 2.5, 2, 1.5, 1, 0.5, 0].map((val, i) => {
                          const markerPercent = (i / 6) * 100;
                          const isReached = barWidth >= markerPercent;
                          const isInteger = Number.isInteger(val);
                          
                          return (
                            <div key={i} className="flex h-full items-center relative">
                              {/* Ripple Effect - Optimized for visual clarity */}
                              <AnimatePresence>
                                {isReached && showCountdown && (
                                  <motion.div
                                    initial={{ scale: 0.5, opacity: 0.8 }}
                                    animate={{ scale: 2.2, opacity: 0 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.4, ease: "easeOut" }}
                                    className="absolute w-4 h-4 bg-[#008E1A]/40 rounded-full left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
                                  />
                                )}
                              </AnimatePresence>

                              <div 
                                className={`relative z-10 rounded-full transition-all duration-300 ${
                                  isReached && showCountdown
                                    ? 'bg-[#008E1A] scale-125 ring-2 ring-white shadow-[0_0_8px_rgba(0,142,26,0.4)]' 
                                    : 'bg-[#008E1A]/30'
                                } ${isInteger ? 'w-2 h-2' : 'w-1 h-1'}`}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    
                    {/* Labels below markers */}
                    <div className="flex justify-between mt-3 px-0.5 text-[10px] font-bold text-gray-400 font-mono">
                      {['3', '', '2', '', '1', '', '0'].map((mark, i) => (
                        <span key={i} className="w-6 text-center">{mark}</span>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Controls */}
          <div className="space-y-4 pb-12 w-full max-w-sm mx-auto">
            {/* Target Time Picker Section */}
            <div className={`bg-white rounded-[32px] p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] border transition-all duration-300 ${isTargetActive ? 'border-green-500 ring-4 ring-green-50' : 'border-gray-100 opacity-80'}`}>
              <div className="flex items-center justify-between mb-4">
                <span className="text-[13px] font-bold text-gray-800 uppercase tracking-wider">Hẹn giờ săn sale</span>
                <div 
                  className={`w-12 h-6 rounded-full relative transition-colors p-1 cursor-pointer ${isTargetActive ? 'bg-[#008E1A]' : 'bg-gray-200'}`}
                  onClick={() => setIsTargetActive(!isTargetActive)}
                >
                  <motion.div 
                    animate={{ x: isTargetActive ? 24 : 0 }}
                    className="w-4 h-4 bg-white rounded-full shadow-sm"
                  />
                </div>
              </div>

              <div className={`flex items-center justify-center gap-3 transition-opacity ${isTargetActive ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                {[
                  { val: targetH, set: setTargetH, label: 'Giờ', max: 23 },
                  { val: targetM, set: setTargetM, label: 'Phút', max: 59 },
                  { val: targetS, set: setTargetS, label: 'Giây', max: 59 }
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="number"
                      value={item.val}
                      onChange={(e) => {
                        let v = parseInt(e.target.value || '0');
                        if (v > item.max) v = item.max;
                        if (v < 0) v = 0;
                        item.set(v.toString().padStart(2, '0'));
                      }}
                      className="w-16 h-14 bg-gray-50 rounded-2xl border-2 border-transparent focus:border-[#008E1A] focus:bg-white text-center font-mono font-black text-2xl text-[#111827] transition-all outline-none"
                    />
                    {idx < 2 && <span className="font-mono font-black text-2xl text-gray-300">:</span>}
                  </div>
                ))}
              </div>
              
              <p className="text-center text-[11px] text-gray-400 font-medium mt-4">
                {!isTargetActive ? 'Bật công tắc để kích hoạt hẹn giờ' : (isTargetHit ? '⏰ Đã đến lúc chốt đơn!' : 'Sẽ báo BẤM! vào 0.5s cuối trước mốc này')}
              </p>
            </div>

            <div className="flex items-center justify-between p-5 bg-gray-50 rounded-[30px] border border-gray-100/50">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-6 rounded-full relative transition-colors p-1 cursor-pointer ${countdownEnabled ? 'bg-[#008E1A]' : 'bg-gray-200'}`}
                  onClick={() => setCountdownEnabled(!countdownEnabled)}
                >
                  <motion.div 
                    animate={{ x: countdownEnabled ? 24 : 0 }}
                    className="w-4 h-4 bg-white rounded-full shadow-sm"
                  />
                </div>
                <span className="text-[13px] font-medium text-gray-700">Đếm ngược trong 3 giây cuối (mỗi phút)</span>
              </div>
            </div>

            <button 
              onClick={() => setIsMinimized(true)}
              className="w-full py-5 bg-[#008E1A] text-white rounded-2xl font-bold text-base shadow-lg shadow-[#008E1A]/20 active:scale-[0.98] transition-transform"
            >
              Thu nhỏ đồng hồ
            </button>
          </div>
        </main>

        {/* Footer Status */}
        <footer className="p-8 flex justify-center gap-8">
           <div className="flex flex-col items-center">
             <span className="text-[10px] text-gray-300 uppercase font-black tracking-widest">Latency</span>
             <span className="text-sm font-mono font-bold text-gray-400">{sync ? `${sync.latency.toFixed(0)}ms` : '--'}</span>
           </div>
           <div className="flex flex-col items-center">
             <span className="text-[10px] text-gray-300 uppercase font-black tracking-widest">Status</span>
             <span className={`text-sm font-mono font-bold ${status === 'synced' ? 'text-green-500' : 'text-orange-400'}`}>{status.toUpperCase()}</span>
           </div>
        </footer>
      </div>
    </div>
  );
}


