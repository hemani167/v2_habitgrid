
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Habit, Completion, TimeSlot, Difficulty } from './types';
import { formatDate, getDurationHours } from './utils';
import Heatmap from './components/Heatmap';
import { 
  Plus, Trash2, CheckCircle2, Circle, TrendingUp, 
  Calendar, Zap, Sparkles, Clock, LayoutDashboard, BarChart3, Settings2,
  ChevronLeft, ChevronRight, History, Timer, Download, Upload, Database, ShieldCheck,
  Smartphone, Share, DownloadCloud
} from 'lucide-react';
import { GoogleGenAI } from "@google/genai";

const COLORS = [
  'bg-blue-500', 'bg-purple-500', 'bg-pink-500', 'bg-orange-500', 
  'bg-emerald-500', 'bg-indigo-500', 'bg-rose-500', 'bg-amber-500'
];

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'daily' | 'insights'>('daily');
  const [selectedDate, setSelectedDate] = useState(formatDate(new Date()));
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [habits, setHabits] = useState<Habit[]>(() => {
    const saved = localStorage.getItem('hg_habits');
    return saved ? JSON.parse(saved) : [];
  });

  const [completions, setCompletions] = useState<Completion[]>(() => {
    const saved = localStorage.getItem('hg_completions');
    const data: any[] = saved ? JSON.parse(saved) : [];
    return data.map((c: any) => ({
      ...c,
      difficulty: c.difficulty === 'easy' ? 'low' : (c.difficulty === 'hard' ? 'high' : c.difficulty)
    })) as Completion[];
  });

  const [timeSlots, setTimeSlots] = useState<TimeSlot[]>(() => {
    const saved = localStorage.getItem('hg_slots');
    return saved ? JSON.parse(saved) : [];
  });

  const [newHabitName, setNewHabitName] = useState('');
  const [aiSuggestion, setAiSuggestion] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

  const today = formatDate(new Date());

  useEffect(() => {
    localStorage.setItem('hg_habits', JSON.stringify(habits));
    localStorage.setItem('hg_completions', JSON.stringify(completions));
    localStorage.setItem('hg_slots', JSON.stringify(timeSlots));
  }, [habits, completions, timeSlots]);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    
    // Check if already installed
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstalled(true);
    }
  };

  const exportData = () => {
    const data = { habits, completions, timeSlots, exportDate: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habitgrid_backup_${formatDate(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.habits && json.completions && json.timeSlots) {
          setHabits(json.habits);
          setCompletions(json.completions);
          setTimeSlots(json.timeSlots);
          alert("Data imported successfully!");
        }
      } catch (err) {
        alert("Invalid backup file.");
      }
    };
    reader.readAsText(file);
  };

  const setCompletion = (habitId: string, slotId: string, difficulty: Difficulty) => {
    const existing = completions.find(c => 
      c.habitId === habitId && c.date === selectedDate && c.slotId === slotId
    );
    
    if (existing && existing.difficulty === difficulty) {
      setCompletions(prev => prev.filter(c => c !== existing));
    } else if (existing) {
      setCompletions(prev => prev.map(c => 
        c === existing ? { ...c, difficulty } : c
      ));
    } else {
      setCompletions(prev => [...prev, { habitId, date: selectedDate, slotId, difficulty }]);
    }
  };

  const addHabit = () => {
    if (!newHabitName.trim()) return;
    const newHabit: Habit = {
      id: crypto.randomUUID(),
      name: newHabitName.trim(),
      color: COLORS[habits.length % COLORS.length],
      createdAt: Date.now()
    };
    setHabits(prev => [...prev, newHabit]);
    setNewHabitName('');
  };

  const addTimeSlot = (habitId: string) => {
    const lastSlot = timeSlots.filter(s => s.habitId === habitId).slice(-1)[0];
    const newSlot: TimeSlot = {
      id: crypto.randomUUID(),
      habitId,
      startTime: lastSlot ? lastSlot.endTime : "09:00",
      endTime: "10:00"
    };
    setTimeSlots(prev => [...prev, newSlot]);
  };

  const removeTimeSlot = (slotId: string) => {
    setTimeSlots(prev => prev.filter(s => s.id !== slotId));
    setCompletions(prev => prev.filter(c => c.slotId !== slotId));
  };

  const updateTimeSlot = (slotId: string, field: 'startTime' | 'endTime', value: string) => {
    setTimeSlots(prev => prev.map(s => s.id === slotId ? { ...s, [field]: value } : s));
  };

  const navigateDate = (days: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + days);
    setSelectedDate(formatDate(d));
  };

  const handleCellClick = (date: string) => {
    setSelectedDate(date);
    setActiveTab('daily');
  };

  const getGlobalHeatmapData = useMemo(() => {
    const counts: Record<string, number> = {};
    completions.forEach(c => {
      counts[c.date] = (counts[c.date] || 0) + 1;
    });
    return counts;
  }, [completions]);

  const getTaskHeatmapData = (habitId: string) => {
    const counts: Record<string, number> = {};
    completions.filter(c => c.habitId === habitId).forEach(c => {
      counts[c.date] = (counts[c.date] || 0) + 1;
    });
    return counts;
  };

  const getTaskIntensityMap = (habitId: string) => {
    const map: Record<string, Difficulty> = {};
    const order: Record<Difficulty, number> = { low: 0, medium: 1, high: 2 };
    
    completions
      .filter(c => c.habitId === habitId)
      .forEach(c => {
        const current = map[c.date];
        if (!current || order[c.difficulty] > order[current]) {
          map[c.date] = c.difficulty;
        }
      });
    return map;
  };

  const getHabitStats = (habitId: string) => {
    const habitCompletions = completions.filter(c => c.habitId === habitId);
    let totalHours = 0;
    const uniqueDates = new Set<string>();

    habitCompletions.forEach(c => {
      if (c.slotId) {
        const slot = timeSlots.find(s => s.id === c.slotId);
        if (slot) {
          totalHours += getDurationHours(slot.startTime, slot.endTime);
          uniqueDates.add(c.date);
        }
      }
    });

    const avgHours = uniqueDates.size > 0 ? totalHours / uniqueDates.size : 0;
    return { totalHours, avgHours, count: habitCompletions.length };
  };

  const difficultyStats = useMemo(() => {
    const stats = { low: 0, medium: 0, high: 0 };
    completions.forEach(c => {
      stats[c.difficulty]++;
    });
    const total = Object.values(stats).reduce((a, b) => a + b, 0) || 1;
    return {
      low: (stats.low / total) * 100,
      medium: (stats.medium / total) * 100,
      high: (stats.high / total) * 100,
      counts: stats
    };
  }, [completions]);

  const currentStreak = useMemo(() => {
    let streak = 0;
    const d = new Date();
    while (true) {
      const dateStr = formatDate(d);
      if (completions.some(c => c.date === dateStr)) {
        streak++;
        d.setDate(d.getDate() - 1);
      } else {
        if (dateStr === today) { d.setDate(d.getDate() - 1); continue; }
        break;
      }
    }
    return streak;
  }, [completions, today]);

  const getAiBoost = async () => {
    setIsAiLoading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `User has these habits: ${habits.map(h => h.name).join(', ')}. 
      Total sessions logged: ${completions.length}. 
      Low intensity sessions: ${difficultyStats.counts.low}, Medium: ${difficultyStats.counts.medium}, High: ${difficultyStats.counts.high}.
      Give a short, punchy 1-sentence motivation or suggestion for their next task.`;
      const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
      setAiSuggestion(response.text || "One day at a time!");
    } catch (e) { setAiSuggestion("Focus on the next box."); }
    finally { setIsAiLoading(false); }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 p-4 md:p-8 max-w-7xl mx-auto space-y-8 pb-20">
      <nav className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.2)]">
            <LayoutDashboard className="w-6 h-6 text-zinc-950" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">HabitGrid <span className="text-emerald-500 font-black">PRO</span></h1>
            <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-bold">Dynamic Performance Tracker</p>
          </div>
        </div>
        <div className="flex bg-zinc-900 border border-zinc-800 p-1 rounded-2xl shadow-xl">
          <button 
            onClick={() => setActiveTab('daily')}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'daily' ? 'bg-zinc-800 text-emerald-400 shadow-inner border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <Clock className="w-4 h-4" /> Daily Protocol
          </button>
          <button 
            onClick={() => setActiveTab('insights')}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === 'insights' ? 'bg-zinc-800 text-emerald-400 shadow-inner border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            <BarChart3 className="w-4 h-4" /> Performance Map
          </button>
        </div>
      </nav>

      {activeTab === 'daily' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-zinc-900/50 border border-zinc-800 rounded-[2rem] p-8 backdrop-blur-sm">
              <header className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
                <div>
                  <h2 className="text-2xl font-bold flex items-center gap-2">Protocol Log</h2>
                  <div className="flex items-center gap-2 mt-4">
                    <div className="flex bg-zinc-950 rounded-2xl border border-zinc-800 p-1.5 shadow-2xl">
                      <button onClick={() => navigateDate(-1)} className="p-3 hover:bg-zinc-800 rounded-xl transition-colors text-zinc-500 hover:text-white">
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      
                      <div className="relative group flex items-center px-4 min-w-[180px] justify-center">
                        <input 
                          type="date" 
                          value={selectedDate} 
                          onChange={(e) => setSelectedDate(e.target.value)}
                          className="absolute inset-0 opacity-0 cursor-pointer z-10"
                        />
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] font-black uppercase text-zinc-600 tracking-widest mb-0.5 group-hover:text-emerald-500 transition-colors">Select Date</span>
                          <div className="flex items-center gap-2">
                            <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                            <span className="text-sm font-bold tracking-tight text-zinc-100">
                              {selectedDate === today ? 'Today' : new Date(selectedDate).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
                            </span>
                          </div>
                        </div>
                      </div>

                      <button onClick={() => navigateDate(1)} className="p-3 hover:bg-zinc-800 rounded-xl transition-colors text-zinc-500 hover:text-white">
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>

                    {selectedDate !== today && (
                      <button 
                        onClick={() => setSelectedDate(today)}
                        className="flex items-center gap-2 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 px-4 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-500 hover:text-zinc-950 transition-all ml-2"
                      >
                        <History className="w-3 h-3" /> Today
                      </button>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center gap-4 bg-zinc-950 px-6 py-3 rounded-2xl border border-zinc-800">
                  <div className="text-right">
                    <div className="text-[10px] font-black uppercase text-zinc-600 tracking-widest">Efficiency</div>
                    <div className="text-xl font-black text-emerald-400">
                      {Math.round((completions.filter(c => c.date === selectedDate).length / (timeSlots.length || 1)) * 100)}%
                    </div>
                  </div>
                  <div className="w-px h-8 bg-zinc-800" />
                  <div className="flex items-center gap-2 text-orange-500 font-black">
                    <Zap className="w-5 h-5 fill-orange-500 animate-pulse" /> {currentStreak}
                  </div>
                </div>
              </header>

              <div className="space-y-4">
                {timeSlots.map(slot => {
                  const habit = habits.find(h => h.id === slot.habitId);
                  const completion = completions.find(c => c.slotId === slot.id && c.date === selectedDate);
                  const duration = getDurationHours(slot.startTime, slot.endTime);
                  if (!habit) return null;

                  return (
                    <div key={slot.id} className="group flex flex-col md:flex-row md:items-center gap-4 p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 transition-all">
                      <div className="flex items-center gap-3 md:w-48">
                        <Clock className="w-4 h-4 text-zinc-600" />
                        <div className="flex flex-col">
                          <div className="flex items-center gap-1">
                            <input 
                              type="time" 
                              value={slot.startTime} 
                              onChange={(e) => updateTimeSlot(slot.id, 'startTime', e.target.value)}
                              className="bg-transparent text-xs font-bold text-zinc-500 outline-none focus:text-white transition-colors w-14"
                            />
                            <span className="text-zinc-700 text-[10px]">to</span>
                            <input 
                              type="time" 
                              value={slot.endTime} 
                              onChange={(e) => updateTimeSlot(slot.id, 'endTime', e.target.value)}
                              className="bg-transparent text-xs font-bold text-zinc-500 outline-none focus:text-white transition-colors w-14"
                            />
                          </div>
                          <span className="text-[10px] font-black text-emerald-500/60 uppercase tracking-tighter mt-1">
                            {duration.toFixed(1)} hours allocated
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-3 h-3 rounded-full ${habit.color} shadow-[0_0_10px_currentColor]`} />
                          <span className={`text-lg font-bold tracking-tight ${completion ? 'text-zinc-100' : 'text-zinc-400'}`}>{habit.name}</span>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <div className="flex bg-zinc-950 p-1 rounded-xl border border-zinc-800 gap-1">
                            {(['low', 'medium', 'high'] as Difficulty[]).map(diff => (
                              <button
                                key={diff}
                                onClick={() => setCompletion(habit.id, slot.id, diff)}
                                className={`px-3 py-1.5 rounded-lg text-[10px] uppercase font-black transition-all ${
                                  completion?.difficulty === diff 
                                    ? diff === 'low' ? 'bg-blue-500 text-zinc-950 shadow-[0_0_10px_rgba(59,130,246,0.3)]' : 
                                      diff === 'medium' ? 'bg-amber-400 text-zinc-950 shadow-[0_0_10px_rgba(251,191,36,0.3)]' : 
                                      'bg-rose-500 text-zinc-950 shadow-[0_0_10px_rgba(244,63,94,0.3)]'
                                    : 'text-zinc-600 hover:bg-zinc-800'
                                }`}
                              >
                                {diff}
                              </button>
                            ))}
                          </div>
                          <button onClick={() => removeTimeSlot(slot.id)} className="p-2 text-zinc-700 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {timeSlots.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-zinc-800 rounded-[2rem]">
                    <div className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center mb-4">
                      <Plus className="w-6 h-6 text-zinc-700" />
                    </div>
                    <p className="text-zinc-600 font-bold uppercase tracking-widest text-xs">Protocol Empty</p>
                    <p className="text-zinc-800 text-[10px] mt-1 italic text-center px-4">Add a habit from the sidebar and click "Schedule" to build your day.</p>
                  </div>
                )}
              </div>
            </section>
          </div>

          <div className="space-y-6">
            <section className="bg-zinc-900 border border-zinc-800 rounded-[2rem] p-6 shadow-2xl">
              <h3 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-600 mb-6">Master Habit List</h3>
              <div className="space-y-4">
                <div className="relative group">
                  <input 
                    type="text" 
                    placeholder="Create new protocol..." 
                    className="w-full bg-zinc-950 border border-zinc-800 p-4 rounded-2xl outline-none focus:border-emerald-500/50 text-sm font-medium pr-12 transition-all"
                    value={newHabitName}
                    onChange={(e) => setNewHabitName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addHabit()}
                  />
                  <button 
                    onClick={addHabit}
                    className="absolute right-2 top-2 p-2 bg-emerald-500 text-zinc-950 rounded-xl hover:bg-emerald-400 transition-colors"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar pr-2">
                  {habits.map(h => (
                    <div key={h.id} className="flex items-center justify-between p-3 rounded-xl bg-zinc-950/50 border border-transparent hover:border-zinc-800 group transition-all">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${h.color}`} />
                        <span className="text-sm font-bold text-zinc-300">{h.name}</span>
                      </div>
                      <button 
                        onClick={() => addTimeSlot(h.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 rounded-lg text-[10px] font-black uppercase text-emerald-500 hover:bg-emerald-500 hover:text-zinc-950 transition-all border border-emerald-500/20"
                      >
                        <Clock className="w-3 h-3" /> Schedule
                      </button>
                    </div>
                  ))}
                  {habits.length === 0 && (
                    <p className="text-center text-zinc-700 text-[10px] uppercase font-bold py-4 italic">No habits defined.</p>
                  )}
                </div>
              </div>
            </section>

            <section className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-[2rem] p-8 relative overflow-hidden">
              <Sparkles className="absolute -top-4 -right-4 w-24 h-24 text-indigo-500/10 rotate-12" />
              <div className="relative z-10">
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  <h3 className="font-black uppercase tracking-widest text-sm text-indigo-200">Gemini Insight</h3>
                </div>
                <p className="text-sm text-zinc-400 mb-6 leading-relaxed italic font-medium">
                  {aiSuggestion || "Ready to analyze your training patterns..."}
                </p>
                <button 
                  onClick={getAiBoost}
                  disabled={isAiLoading}
                  className="w-full bg-white text-zinc-950 py-3 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-indigo-400 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isAiLoading ? <div className="w-3 h-3 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" /> : 'Request Briefing'}
                </button>
              </div>
            </section>
          </div>
        </div>
      ) : (
        <div className="space-y-8 animate-in slide-in-from-bottom-4 duration-700">
          <section className="bg-zinc-900 border border-zinc-800 rounded-[2.5rem] p-10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent opacity-50" />
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
              <div>
                <h2 className="text-3xl font-black tracking-tighter">Performance Map</h2>
                <p className="text-zinc-500 text-sm mt-1 font-medium">Click any box below to log data for that specific day.</p>
              </div>
              <div className="flex gap-4">
                <div className="bg-zinc-950 p-5 rounded-[2rem] border border-zinc-800 min-w-[140px] shadow-lg">
                  <div className="text-[10px] font-black uppercase text-zinc-600 mb-2 tracking-[0.2em]">Activity Score</div>
                  <div className="text-3xl font-black text-emerald-400">{completions.length}</div>
                </div>
              </div>
            </header>
            <Heatmap 
              completions={getGlobalHeatmapData} 
              totalExpected={habits.length || 1} 
              onCellClick={handleCellClick}
            />
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
                <Settings2 className="w-5 h-5 text-zinc-500" /> Protocol Breakdown
              </h3>
              {habits.map(habit => {
                const stats = getHabitStats(habit.id);
                return (
                  <div key={habit.id} className="bg-zinc-900/40 border border-zinc-800 p-8 rounded-[2rem] space-y-6 hover:bg-zinc-900/60 transition-all group">
                    <div className="flex items-center justify-between">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-4">
                          <div className={`w-4 h-4 rounded-full ${habit.color} shadow-[0_0_15px_currentColor]`} />
                          <h4 className="text-xl font-black tracking-tight">{habit.name}</h4>
                        </div>
                        <div className="flex items-center gap-4 mt-2 ml-8">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Total Energy</span>
                            <span className="text-sm font-bold text-zinc-300 flex items-center gap-1.5">
                              <Timer className="w-3.5 h-3.5 text-zinc-500" /> {stats.totalHours.toFixed(1)} hrs
                            </span>
                          </div>
                          <div className="w-px h-6 bg-zinc-800" />
                          <div className="flex flex-col">
                            <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Avg daily spent</span>
                            <span className="text-sm font-bold text-zinc-300 flex items-center gap-1.5">
                              <TrendingUp className="w-3.5 h-3.5 text-zinc-500" /> {stats.avgHours.toFixed(1)} hrs/day
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <div className="text-xs font-black text-zinc-500 uppercase tracking-widest">Sessions</div>
                          <div className="text-lg font-mono font-bold">{stats.count}</div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-zinc-800 group-hover:text-zinc-600 transition-colors" />
                      </div>
                    </div>
                    <Heatmap 
                      completions={getTaskHeatmapData(habit.id)} 
                      intensityMap={getTaskIntensityMap(habit.id)}
                      totalExpected={1} 
                      size="sm" 
                      onCellClick={handleCellClick}
                    />
                  </div>
                );
              })}
              {habits.length === 0 && (
                <div className="bg-zinc-900/20 border border-dashed border-zinc-800 p-12 rounded-[2rem] flex flex-col items-center justify-center">
                  <BarChart3 className="w-8 h-8 text-zinc-800 mb-4" />
                  <p className="text-zinc-700 font-black uppercase text-xs tracking-widest">No stats available</p>
                </div>
              )}
            </div>

            <section className="space-y-6 sticky top-8">
              <div className="bg-zinc-900 border border-zinc-800 rounded-[2rem] p-8 h-fit">
                <h3 className="text-xl font-black mb-8 tracking-tight">Intensity Distribution</h3>
                <div className="space-y-8">
                  <div className="h-6 w-full bg-zinc-950 rounded-full flex overflow-hidden border border-zinc-800 p-1">
                    <div style={{ width: `${difficultyStats.low}%` }} className="h-full bg-blue-500 rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(59,130,246,0.3)]" />
                    <div style={{ width: `${difficultyStats.medium}%` }} className="h-full bg-amber-400 rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(251,191,36,0.3)] mx-1" />
                    <div style={{ width: `${difficultyStats.high}%` }} className="h-full bg-rose-500 rounded-full transition-all duration-1000 shadow-[0_0_15px_rgba(244,63,94,0.3)]" />
                  </div>
                  
                  <div className="space-y-6">
                    {[
                      { label: 'Low Intensity', color: 'bg-blue-500', count: difficultyStats.counts.low, pct: difficultyStats.low },
                      { label: 'Mid Intensity', color: 'bg-amber-400', count: difficultyStats.counts.medium, pct: difficultyStats.medium },
                      { label: 'High Intensity', color: 'bg-rose-500', count: difficultyStats.counts.high, pct: difficultyStats.high },
                    ].map(stat => (
                      <div key={stat.label} className="group flex items-center justify-between p-4 bg-zinc-950/50 rounded-2xl border border-zinc-800 hover:border-zinc-700 transition-all">
                        <div className="flex items-center gap-3">
                          <div className={`w-3 h-3 rounded-full ${stat.color} shadow-[0_0_8px_currentColor]`} />
                          <span className="text-sm font-bold text-zinc-400">{stat.label}</span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-xl font-black text-zinc-100">{Math.round(stat.pct)}%</span>
                          <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">{stat.count} sessions</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-[2rem] p-8 h-fit">
                <h3 className="text-xl font-black mb-6 tracking-tight flex items-center gap-2">
                  <Database className="w-5 h-5 text-emerald-500" /> Data Management
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-emerald-500/80 mb-4 bg-emerald-500/5 p-3 rounded-xl border border-emerald-500/10">
                    <ShieldCheck className="w-4 h-4" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Locally Persisted</span>
                  </div>

                  {/* Smart PWA Install Section */}
                  {!isInstalled && (
                    <div className="bg-zinc-950 border border-zinc-800 p-5 rounded-2xl space-y-4 mb-4 shadow-2xl relative overflow-hidden group">
                      <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500" />
                      <div className="flex items-center gap-2 text-zinc-100">
                        <Smartphone className="w-5 h-5 text-emerald-500" />
                        <span className="text-xs font-black uppercase tracking-widest">Install on Mobile</span>
                      </div>
                      
                      {deferredPrompt ? (
                        <button 
                          onClick={handleInstallClick}
                          className="w-full flex items-center justify-center gap-2 py-3 bg-emerald-500 text-zinc-950 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                        >
                          <DownloadCloud className="w-4 h-4" /> Install Now
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <div className="p-3 bg-zinc-900/50 rounded-xl border border-zinc-800/50">
                            <div className="flex items-center gap-2 mb-1">
                              <Share className="w-3 h-3 text-zinc-500" />
                              <span className="text-[9px] font-black text-zinc-400 uppercase tracking-tighter">iOS / Safari</span>
                            </div>
                            <p className="text-[10px] text-zinc-500 leading-tight">
                              Tap <span className="text-zinc-300 font-bold">Share</span> then <span className="text-zinc-300 font-bold">"Add to Home Screen"</span>
                            </p>
                          </div>
                          <div className="p-3 bg-zinc-900/50 rounded-xl border border-zinc-800/50">
                            <div className="flex items-center gap-2 mb-1">
                              <Settings2 className="w-3 h-3 text-zinc-500" />
                              <span className="text-[9px] font-black text-zinc-400 uppercase tracking-tighter">Android / Chrome</span>
                            </div>
                            <p className="text-[10px] text-zinc-500 leading-tight">
                              Tap <span className="text-zinc-300 font-bold">Menu (⋮)</span> then <span className="text-zinc-300 font-bold">"Install App"</span>
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  
                  <button 
                    onClick={exportData}
                    className="w-full flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-2xl hover:bg-zinc-800 transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <Download className="w-4 h-4 text-zinc-500 group-hover:text-emerald-500" />
                      <span className="text-sm font-bold">Backup Records</span>
                    </div>
                    <span className="text-[10px] text-zinc-600 font-black uppercase tracking-widest">JSON</span>
                  </button>

                  <div className="relative">
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={importData} 
                      className="hidden" 
                      accept=".json"
                    />
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-2xl hover:bg-zinc-800 transition-all group"
                    >
                      <div className="flex items-center gap-3">
                        <Upload className="w-4 h-4 text-zinc-500 group-hover:text-emerald-500" />
                        <span className="text-sm font-bold">Restore Backup</span>
                      </div>
                      <span className="text-[10px] text-zinc-600 font-black uppercase tracking-widest">LOAD</span>
                    </button>
                  </div>

                  <p className="text-[9px] text-zinc-600 italic mt-2 text-center leading-relaxed">
                    Data is stored in your browser. Use Export to save a file if you change devices.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
