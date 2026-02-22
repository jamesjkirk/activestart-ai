import { useState, useEffect, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Dumbbell, 
  TrendingUp, 
  Target, 
  ChevronRight, 
  Plus, 
  History, 
  Sparkles,
  CheckCircle2,
  Info,
  ArrowUpRight,
  ChevronDown,
  BookOpen
} from 'lucide-react';
import { geminiService, WorkoutSuggestion } from './services/geminiService';

interface Exercise {
  id: number;
  name: string;
  muscle_group: string;
  description: string;
}

interface Log {
  id: number;
  exercise_id: number;
  exercise_name: string;
  weight: number;
  reps: number;
  date: string;
}

interface User {
  id: string;
  email: string;
  name: string;
  picture: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'workout' | 'history' | 'coach'>('dashboard');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [suggestions, setSuggestions] = useState<WorkoutSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [aiGoals, setAiGoals] = useState<{ shortTerm: string[]; longTerm: string[] }>({ shortTerm: [], longTerm: [] });
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [muscleFocus, setMuscleFocus] = useState<Record<string, number>>({});
  const [expandedExercise, setExpandedExercise] = useState<number | null>(null);

  useEffect(() => {
    checkAuth().finally(() => setIsInitialLoading(false));
  }, []);

  const checkAuth = async () => {
    try {
      const res = await fetch('/api/me');
      if (res.ok) {
        const userData = await res.json();
        if (userData) {
          setUser(userData);
          fetchData();
        }
      }
    } catch (error) {
      console.error('Auth check failed:', error);
    }
  };

  const handleLogin = async () => {
    const res = await fetch('/api/auth/url');
    const { url } = await res.json();
    window.open(url, 'google_auth', 'width=600,height=700');
  };

  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    setUser(null);
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        checkAuth();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    // Calculate muscle focus from logs
    const focus: Record<string, number> = {};
    logs.forEach(log => {
      const ex = exercises.find(e => e.id === log.exercise_id);
      if (ex?.muscle_group) {
        focus[ex.muscle_group] = (focus[ex.muscle_group] || 0) + 1;
      }
    });
    setMuscleFocus(focus);
  }, [logs, exercises]);

  const fetchData = async () => {
    try {
      const [exRes, logRes] = await Promise.all([
        fetch('/api/exercises'),
        fetch('/api/logs')
      ]);
      const exData = await exRes.json();
      const logData = await logRes.json();
      setExercises(exData);
      setLogs(logData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  const generateWorkout = async () => {
    setLoading(true);
    try {
      const workout = await geminiService.getDailyWorkout(
        'absolute beginner', 
        'build strength and learn form',
        logs.slice(0, 10), // Pass recent history
        exercises // Pass available exercises with muscle group info
      );
      setSuggestions(workout);
      setActiveTab('workout');
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const analyzeGoals = async () => {
    setLoading(true);
    try {
      const goals = await geminiService.getAIGoals(logs.slice(0, 10));
      setAiGoals(goals);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const logWorkout = async (exerciseId: number, weight: number, reps: number) => {
    await fetch('/api/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exercise_id: exerciseId, weight, reps })
    });
    fetchData();
  };

  if (isInitialLoading) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center">
        <div className="text-center space-y-4">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
          >
            <Dumbbell size={48} className="text-black/20 mx-auto" />
          </motion.div>
          <p className="text-sm text-black/40 font-medium tracking-widest uppercase">Initializing Protocol...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[2.5rem] p-12 shadow-2xl border border-black/5 text-center space-y-8">
          <div className="space-y-2">
            <h1 className="text-5xl font-light tracking-tighter">ActiveStart AI</h1>
            <p className="text-black/40 uppercase tracking-widest text-xs">Beginner Strength Protocol</p>
          </div>
          
          <div className="w-24 h-24 bg-black rounded-full flex items-center justify-center mx-auto shadow-xl">
            <Dumbbell size={40} className="text-white" />
          </div>

          <div className="space-y-4">
            <h2 className="text-xl font-medium">Welcome Back</h2>
            <p className="text-sm text-black/60 leading-relaxed">
              Connect your account to track your progress, get AI coaching, and follow your personalized protocol.
            </p>
          </div>

          <button 
            onClick={handleLogin}
            className="w-full bg-black text-white py-4 rounded-2xl font-medium hover:bg-black/80 transition-all flex items-center justify-center gap-3 shadow-lg"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5 grayscale invert" alt="Google" />
            Continue with Google
          </button>

          <p className="text-[10px] text-black/20 uppercase tracking-widest">
            Secure OAuth 2.0 Authentication
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#1A1A1A] font-sans pb-24">
      {/* Header */}
      <header className="bg-white border-b border-black/5 px-6 py-8">
        <div className="max-w-4xl mx-auto flex justify-between items-end">
          <div className="flex items-center gap-4">
            <img src={user.picture} className="w-12 h-12 rounded-full border border-black/5" alt={user.name} />
            <div>
              <h1 className="text-2xl font-light tracking-tight">ActiveStart AI</h1>
              <p className="text-xs text-black/40 uppercase tracking-widest">Protocol for {user.name.split(' ')[0]}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={handleLogout}
              className="text-xs text-black/20 hover:text-black/40 transition-colors uppercase tracking-widest font-bold mr-4"
            >
              Logout
            </button>
            <button 
              onClick={generateWorkout}
              disabled={loading}
              className="flex items-center gap-2 bg-black text-white px-4 py-2 rounded-full text-sm font-medium hover:bg-black/80 transition-colors disabled:opacity-50"
            >
              <Sparkles size={16} />
              {loading ? 'Generating...' : 'Daily Plan'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-8">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' && (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              {/* Stats Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-black/5">
                  <p className="text-xs font-semibold text-black/40 uppercase tracking-wider mb-1">Total Lifts</p>
                  <p className="text-4xl font-light">{logs.length}</p>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-black/5">
                  <p className="text-xs font-semibold text-black/40 uppercase tracking-wider mb-1">Muscle Focus</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {Object.entries(muscleFocus).map(([muscle, count]) => (
                      <span key={muscle} className="text-[10px] bg-black/5 px-2 py-0.5 rounded-full font-medium">
                        {muscle} ({count})
                      </span>
                    ))}
                    {Object.keys(muscleFocus).length === 0 && <p className="text-sm text-black/20 italic">No data</p>}
                  </div>
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-black/5">
                  <p className="text-xs font-semibold text-black/40 uppercase tracking-wider mb-1">Last Session</p>
                  <p className="text-xl font-medium">{logs.length > 0 ? new Date(logs[0].date).toLocaleDateString() : 'None'}</p>
                </div>
              </div>

              {/* Recent Activity */}
              <section>
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-lg font-medium">Recent Lifts</h2>
                  <button onClick={() => setActiveTab('history')} className="text-sm text-black/40 flex items-center gap-1">
                    View All <ChevronRight size={14} />
                  </button>
                </div>
                <div className="space-y-3">
                  {logs.slice(0, 3).map((log) => (
                    <div key={log.id} className="bg-white p-4 rounded-2xl flex justify-between items-center border border-black/5">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[#F5F5F5] rounded-full flex items-center justify-center">
                          <Dumbbell size={18} className="text-black/60" />
                        </div>
                        <div>
                          <p className="font-medium">{log.exercise_name}</p>
                          <p className="text-xs text-black/40">{new Date(log.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-mono font-medium">{log.weight}kg</p>
                        <p className="text-xs text-black/40">{log.reps} reps</p>
                      </div>
                    </div>
                  ))}
                  {logs.length === 0 && (
                    <div className="py-12 text-center bg-white rounded-3xl border border-dashed border-black/10">
                      <p className="text-black/40">No lifts recorded yet. Start your first session!</p>
                    </div>
                  )}
                </div>
              </section>
            </motion.div>
          )}

          {activeTab === 'workout' && (
            <motion.div 
              key="workout"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center">
                <h2 className="text-2xl font-light">Today's Session</h2>
                <span className="bg-black/5 px-3 py-1 rounded-full text-xs font-medium">AI Suggested</span>
              </div>

              {suggestions.length > 0 ? (
                <div className="space-y-4">
                  {suggestions.map((s, i) => (
                    <div key={i} className="bg-white rounded-3xl border border-black/5 overflow-hidden shadow-sm">
                      <div className="p-6 space-y-4">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="text-xl font-medium">{s.exerciseName}</h3>
                            <p className="text-sm text-black/40 mt-1">{s.reasoning}</p>
                          </div>
                          <div className="bg-black text-white px-3 py-1 rounded-lg font-mono text-sm">
                            {s.sets} x {s.reps}
                          </div>
                        </div>
                        
                        <div className="flex gap-2 pt-2">
                          <input 
                            type="number" 
                            placeholder="Weight (kg)" 
                            className="flex-1 bg-[#F5F5F5] border-none rounded-xl px-4 py-3 text-sm focus:ring-1 focus:ring-black"
                            id={`weight-${i}`}
                          />
                          <input 
                            type="number" 
                            placeholder="Reps" 
                            className="w-24 bg-[#F5F5F5] border-none rounded-xl px-4 py-3 text-sm focus:ring-1 focus:ring-black"
                            id={`reps-${i}`}
                          />
                          <button 
                            onClick={() => {
                              const w = (document.getElementById(`weight-${i}`) as HTMLInputElement).value;
                              const r = (document.getElementById(`reps-${i}`) as HTMLInputElement).value;
                              const ex = exercises.find(e => e.name.toLowerCase().includes(s.exerciseName.toLowerCase()));
                              if (w && r && ex) {
                                logWorkout(ex.id, parseFloat(w), parseInt(r));
                                (document.getElementById(`weight-${i}`) as HTMLInputElement).value = '';
                                (document.getElementById(`reps-${i}`) as HTMLInputElement).value = '';
                              }
                            }}
                            className="bg-black text-white p-3 rounded-xl hover:bg-black/80 transition-colors"
                          >
                            <Plus size={20} />
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Form Guide */}
                      <div className="border-t border-black/5">
                        <button 
                          onClick={() => setExpandedExercise(expandedExercise === i ? null : i)}
                          className="w-full px-6 py-4 flex items-center justify-between text-sm font-medium text-black/60 hover:bg-black/[0.02] transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <BookOpen size={16} />
                            <span>Form & Method Guide</span>
                          </div>
                          <motion.div
                            animate={{ rotate: expandedExercise === i ? 180 : 0 }}
                          >
                            <ChevronDown size={16} />
                          </motion.div>
                        </button>
                        
                        <AnimatePresence>
                          {expandedExercise === i && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="px-6 pb-6 space-y-4">
                                <div className="bg-[#F5F5F5] p-4 rounded-2xl space-y-3">
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-black/40 mb-2 flex items-center gap-1">
                                      <Info size={12} /> Pro Tips
                                    </p>
                                    <ul className="text-sm space-y-1">
                                      {s.tips.map((tip, ti) => (
                                        <li key={ti} className="flex items-start gap-2">
                                          <span className="text-black/20">•</span> {tip}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                  
                                  <div className="pt-2 border-t border-black/5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-black/40 mb-2 flex items-center gap-1">
                                      <Target size={12} /> Step-by-Step Method
                                    </p>
                                    <ol className="text-sm space-y-2 list-decimal list-inside">
                                      {s.method.map((step, si) => (
                                        <li key={si} className="text-black/80 leading-relaxed">
                                          {step}
                                        </li>
                                      ))}
                                    </ol>
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-20 text-center space-y-4">
                  <div className="w-16 h-16 bg-black/5 rounded-full flex items-center justify-center mx-auto">
                    <Sparkles size={32} className="text-black/20" />
                  </div>
                  <p className="text-black/40">Generate a daily plan to start your session</p>
                  <button 
                    onClick={generateWorkout}
                    className="bg-black text-white px-6 py-2 rounded-full font-medium"
                  >
                    Generate Now
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'coach' && (
            <motion.div 
              key="coach"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-8"
            >
              <div className="bg-black text-white p-8 rounded-[2rem] relative overflow-hidden">
                <div className="relative z-10">
                  <h2 className="text-3xl font-light mb-2">AI Coaching</h2>
                  <p className="text-white/60 text-sm max-w-xs">Personalized goals and best practices based on your lifting data.</p>
                  <button 
                    onClick={analyzeGoals}
                    disabled={loading}
                    className="mt-6 bg-white text-black px-6 py-2 rounded-full text-sm font-medium hover:bg-white/90 transition-colors"
                  >
                    {loading ? 'Analyzing...' : 'Refresh Goals'}
                  </button>
                </div>
                <Sparkles className="absolute -right-4 -bottom-4 text-white/5 w-48 h-48" />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <section className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-black/40 flex items-center gap-2">
                    <TrendingUp size={14} /> Short Term Goals
                  </h3>
                  <div className="space-y-3">
                    {aiGoals.shortTerm.length > 0 ? aiGoals.shortTerm.map((goal, i) => (
                      <div key={i} className="bg-white p-4 rounded-2xl border border-black/5 flex gap-3 items-start">
                        <CheckCircle2 size={18} className="text-black/20 mt-0.5" />
                        <p className="text-sm">{goal}</p>
                      </div>
                    )) : (
                      <p className="text-sm text-black/40 italic">No goals set yet. Click refresh to analyze your progress.</p>
                    )}
                  </div>
                </section>

                <section className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-black/40 flex items-center gap-2">
                    <History size={14} /> Balanced Training
                  </h3>
                  <div className="bg-white p-6 rounded-3xl border border-black/5">
                    <p className="text-sm text-black/60 mb-4">Muscle groups tracked in your history:</p>
                    <div className="space-y-3">
                      {exercises.reduce((acc: string[], ex) => {
                        if (ex.muscle_group && !acc.includes(ex.muscle_group)) acc.push(ex.muscle_group);
                        return acc;
                      }, []).map(muscle => {
                        const count = muscleFocus[muscle] || 0;
                        const isNeglected = count === 0;
                        return (
                          <div key={muscle} className="flex justify-between items-center">
                            <span className={`text-sm ${isNeglected ? 'text-red-500 font-medium' : 'text-black/80'}`}>
                              {muscle} {isNeglected && '(Neglected)'}
                            </span>
                            <div className="flex gap-1">
                              {[...Array(5)].map((_, i) => (
                                <div 
                                  key={i} 
                                  className={`w-2 h-2 rounded-full ${i < count ? 'bg-black' : 'bg-black/5'}`} 
                                />
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              </div>
            </motion.div>
          )}

          {activeTab === 'history' && (
            <motion.div 
              key="history"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <h2 className="text-2xl font-light">Lift History</h2>
              <div className="space-y-4">
                {logs.map((log) => (
                  <div key={log.id} className="bg-white p-6 rounded-3xl border border-black/5 flex justify-between items-center">
                    <div>
                      <h4 className="font-medium">{log.exercise_name}</h4>
                      <p className="text-xs text-black/40">{new Date(log.date).toLocaleDateString()} at {new Date(log.date).toLocaleTimeString()}</p>
                    </div>
                    <div className="flex gap-8 text-right">
                      <div>
                        <p className="text-xs text-black/40 uppercase tracking-tighter">Weight</p>
                        <p className="font-mono font-medium">{log.weight}kg</p>
                      </div>
                      <div>
                        <p className="text-xs text-black/40 uppercase tracking-tighter">Reps</p>
                        <p className="font-mono font-medium">{log.reps}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Navigation Bar */}
      <nav className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-white/80 backdrop-blur-xl border border-black/5 px-4 py-3 rounded-full shadow-2xl flex items-center gap-2 z-50">
        <NavButton 
          active={activeTab === 'dashboard'} 
          onClick={() => setActiveTab('dashboard')} 
          icon={<TrendingUp size={20} />} 
          label="Stats" 
        />
        <NavButton 
          active={activeTab === 'workout'} 
          onClick={() => setActiveTab('workout')} 
          icon={<Dumbbell size={20} />} 
          label="Lift" 
        />
        <NavButton 
          active={activeTab === 'coach'} 
          onClick={() => setActiveTab('coach')} 
          icon={<Sparkles size={20} />} 
          label="Coach" 
        />
        <NavButton 
          active={activeTab === 'history'} 
          onClick={() => setActiveTab('history')} 
          icon={<History size={20} />} 
          label="Logs" 
        />
      </nav>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2 rounded-full transition-all ${active ? 'bg-black text-white' : 'text-black/40 hover:bg-black/5'}`}
    >
      {icon}
      {active && <span className="text-sm font-medium">{label}</span>}
    </button>
  );
}
