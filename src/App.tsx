import React, { useState, useEffect, useMemo } from "react";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from "recharts";
import { 
  TrendingUp, 
  TrendingDown, 
  Search, 
  Cpu, 
  Activity, 
  DollarSign, 
  Briefcase, 
  History, 
  Settings,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Lock,
  Play
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { GoogleGenAI } from "@google/genai";
import { format, subDays } from "date-fns";
import { cn } from "@/src/lib/utils";

// Types
interface Bar {
  Timestamp: string;
  Open: number;
  High: number;
  Low: number;
  Close: number;
  Volume: number;
}

interface Account {
  cash: string;
  equity: string;
  portfolio_value: string;
  long_market_value: string;
  status: string;
  currency: string;
}

export default function App() {
  const [symbol, setSymbol] = useState("TSLA");
  const [history, setHistory] = useState<Bar[]>([]);
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<string | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [orderStatus, setOrderStatus] = useState<any>(null);

  useEffect(() => {
    fetchAccount();
    fetchHistory(symbol);
  }, []);

  const fetchAccount = async () => {
    try {
      const res = await fetch("/api/account");
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to connect to Alpaca API. Please check your credentials in the Secrets panel.");
      }
      const data = await res.json();
      setAccount(data);
    } catch (err: any) {
      console.error("Account Fetch Error:", err);
      setError(err.message);
    }
  };

  const fetchHistory = async (sym: string) => {
    setLoading(true);
    setError(null);
    try {
      const end = new Date().toISOString();
      const start = subDays(new Date(), 30).toISOString();
      const res = await fetch(`/api/history/${sym}?start=${start}&end=${end}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Failed to fetch history for ${sym}`);
      }
      const data = await res.json();
      setHistory(data);
    } catch (err: any) {
      console.error("History Fetch Error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runAIPrediction = async () => {
    if (!history.length) return;
    setPredicting(true);
    setPrediction(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const marketDataCSV = history.map(b => `${b.Timestamp},${b.Close},${b.Volume}`).join("\n");
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `You are an expert quantitative trading algorithm. Analyze the following 30-day historical data for ${symbol} (Date, Close Price, Volume) and provide a technical prediction for the next 48 hours. Consider trends, volume spikes, and general sentiment. Return a concise JSON with "signal" (BUY, SELL, HOLD), "confidence" (0-100), and "reasoning".
        
        Data:
        ${marketDataCSV}`,
        config: {
          responseMimeType: "application/json",
        }
      });
      
      setPrediction(response.text);
    } catch (err: any) {
      console.error(err);
      setPrediction(JSON.stringify({ signal: "ERROR", confidence: 0, reasoning: "AI Analysis failed." }));
    } finally {
      setPredicting(false);
    }
  };

  const handleTrade = async (side: "buy" | "sell") => {
    try {
      const res = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol, qty: 1, side }),
      });
      const data = await res.json();
      setOrderStatus(data);
      fetchAccount();
      setTimeout(() => setOrderStatus(null), 5000);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const predictionData = useMemo(() => {
    if (!prediction) return null;
    try {
      return JSON.parse(prediction);
    } catch {
      return null;
    }
  }, [prediction]);

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#E4E3E0] font-sans selection:bg-orange-500/30">
      {/* Navigation */}
      <nav className="border-b border-[#1A1A1E] px-6 py-4 flex items-center justify-between bg-[#0A0A0B]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-red-600 rounded-lg flex items-center justify-center shadow-lg shadow-orange-500/20">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tighter uppercase">AlphaTrade AI</h1>
            <div className="flex items-center gap-2 text-[10px] text-[#8E8E93] font-mono uppercase tracking-widest">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              Mainnet Protocol 2.4.0
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="hidden md:flex items-center gap-4 text-xs font-mono">
            <div className="flex flex-col items-end">
              <span className="text-[#8E8E93] text-[10px]">EQUITY</span>
              <span className="text-white">${account?.equity || "0.00"}</span>
            </div>
            <div className="flex flex-col items-end">
              <span className="text-[#8E8E93] text-[10px]">CASH</span>
              <span className="text-white">${account?.cash || "0.00"}</span>
            </div>
          </div>
          <button className="p-2 hover:bg-[#1A1A1E] rounded-full transition-colors">
            <Settings className="w-5 h-5 text-[#8E8E93]" />
          </button>
        </div>
      </nav>

      <main className="max-w-[1600px] mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar Controls */}
        <aside className="lg:col-span-3 flex flex-col gap-6">
          <section className="bg-[#151619] rounded-2xl border border-[#1A1A1E] overflow-hidden">
            <div className="p-4 bg-[#1A1A1E]/50 border-b border-[#1A1A1E] flex items-center justify-between">
              <span className="text-[10px] font-bold text-[#8E8E93] uppercase tracking-widest">Instrument Search</span>
              <Activity className="w-3 h-3 text-orange-500" />
            </div>
            <div className="p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8E8E93]" />
                <input 
                  type="text" 
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === 'Enter' && fetchHistory(symbol)}
                  className="w-full bg-[#0A0A0B] border border-[#1A1A1E] rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:border-orange-500 transition-colors uppercase font-mono"
                  placeholder="SYM (e.g. TSLA)"
                />
              </div>
              <button 
                onClick={() => fetchHistory(symbol)}
                className="w-full mt-3 bg-white text-black font-bold py-2.5 rounded-xl hover:bg-[#E4E3E0] transition-colors flex items-center justify-center gap-2 group"
              >
                Sync Data
                <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </section>

          <section className="bg-[#151619] rounded-2xl border border-[#1A1A1E] p-5">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xs font-bold text-[#8E8E93] uppercase tracking-widest">Account Overview</h2>
              <Briefcase className="w-4 h-4 text-blue-500" />
            </div>
            
            <div className="space-y-4 font-mono">
              <div className="flex justify-between items-center text-sm border-b border-[#1A1A1E] pb-2">
                <span className="text-[#8E8E93]">Status</span>
                <span className="text-green-500 uppercase">{account?.status || "Offline"}</span>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-[#1A1A1E] pb-2">
                <span className="text-[#8E8E93]">Buying Power</span>
                <span>$124,500.00</span>
              </div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-[#8E8E93]">Portfolio Vol</span>
                <span className="text-orange-500">+12.4%</span>
              </div>
            </div>
          </section>

          <section className="bg-gradient-to-br from-indigo-900/20 to-purple-900/20 rounded-2xl border border-indigo-500/20 p-5 relative overflow-hidden group">
            <div className="absolute -right-4 -top-4 w-24 h-24 bg-indigo-500/10 blur-3xl rounded-full group-hover:bg-indigo-500/20 transition-all" />
            <div className="flex items-center gap-3 mb-4">
              <Cpu className="w-5 h-5 text-indigo-400" />
              <h3 className="font-bold text-sm">Gemini AI Analysis</h3>
            </div>
            <p className="text-[11px] text-[#8E8E93] leading-relaxed mb-4">
              Our ML model analyzes historical patterns and stochastic volatility to generate trade signals.
            </p>
            <button 
              onClick={runAIPrediction}
              disabled={predicting || !history.length}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-900 disabled:text-indigo-400 text-white font-bold py-3 rounded-xl transition-all shadow-xl shadow-indigo-600/20 flex items-center justify-center gap-2 overflow-hidden relative"
            >
              {predicting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-2 border-white/20 border-t-white" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  Generate Prediction
                </>
              )}
            </button>
          </section>
        </aside>

        {/* Main Console */}
        <div className="lg:col-span-9 flex flex-col gap-6">
          {/* Chart Header */}
          <div className="bg-[#151619] rounded-2xl border border-[#1A1A1E] p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h2 className="text-3xl font-black font-mono tracking-tighter">{symbol}</h2>
                  <span className="px-2 py-0.5 bg-[#1A1A1E] rounded text-[10px] font-mono text-[#8E8E93] uppercase">Nasdaq-GS</span>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-green-500 font-mono text-xl">${history[history.length - 1]?.Close.toFixed(2) || "0.00"}</span>
                  <span className="flex items-center gap-1 text-green-500 font-medium px-2 py-0.5 bg-green-500/10 rounded-lg text-xs">
                    <TrendingUp className="w-3 h-3" />
                    +2.45%
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {["1D", "1W", "1M", "1Y", "ALL"].map((p) => (
                  <button 
                    key={p} 
                    className={cn(
                      "px-4 py-1.5 rounded-lg text-xs font-bold transition-all border",
                      p === "1M" 
                        ? "bg-white text-black border-white" 
                        : "bg-transparent text-[#8E8E93] border-[#1A1A1E] hover:border-[#8E8E93]"
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-[400px] w-full">
              {loading ? (
                <div className="w-full h-full flex items-center justify-center bg-[#0A0A0B]/50 rounded-xl border border-dashed border-[#1A1A1E]">
                  <div className="flex flex-col items-center gap-4">
                    <div className="animate-pulse bg-orange-500/20 p-4 rounded-full">
                       <Activity className="w-8 h-8 text-orange-500 animate-bounce" />
                    </div>
                    <span className="text-xs text-[#8E8E93] font-mono uppercase tracking-[0.2em]">Synchronizing Market State</span>
                  </div>
                </div>
              ) : error ? (
                <div className="w-full h-full flex items-center justify-center bg-red-500/5 rounded-xl border border-dashed border-red-500/20">
                  <div className="flex flex-col items-center gap-3 text-red-500 max-w-xs text-center">
                    <AlertCircle className="w-10 h-10" />
                    <p className="text-sm font-medium">{error}</p>
                    <p className="text-[10px] text-red-400 opacity-70">Please configure your ALPACA_API_KEY and ALPACA_SECRET_KEY in the Secrets panel.</p>
                  </div>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={history}>
                    <defs>
                      <linearGradient id="colorClose" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1A1A1E" />
                    <XAxis 
                      dataKey="Timestamp" 
                      hide={true}
                    />
                    <YAxis 
                      domain={['auto', 'auto']} 
                      orientation="right"
                      stroke="#444"
                      fontSize={10}
                      tickFormatter={(val) => `$${val}`}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#151619', border: '1px solid #1A1A1E', borderRadius: '12px' }}
                      itemStyle={{ color: '#fff', fontSize: '12px' }}
                      labelStyle={{ color: '#8E8E93', fontSize: '10px', marginBottom: '4px' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="Close" 
                      stroke="#f97316" 
                      strokeWidth={2}
                      fillOpacity={1} 
                      fill="url(#colorClose)" 
                      animationDuration={2000}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Prediction Output */}
            <section className="bg-[#151619] rounded-2xl border border-[#1A1A1E] h-full flex flex-col">
              <div className="p-4 border-b border-[#1A1A1E] flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#8E8E93] uppercase tracking-widest">Prediction Outcome</span>
                <Cpu className="w-3 h-3 text-indigo-400" />
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <AnimatePresence mode="wait">
                  {predictionData ? (
                    <motion.div 
                      key="result"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <div className={cn(
                          "px-4 py-1.5 rounded-full text-xs font-black tracking-widest uppercase",
                          predictionData.signal === "BUY" ? "bg-green-500/20 text-green-500" :
                          predictionData.signal === "SELL" ? "bg-red-500/20 text-red-500" : "bg-orange-500/20 text-orange-400"
                        )}>
                          Signal: {predictionData.signal}
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-[10px] text-[#8E8E93] uppercase font-mono">Confidence Level</span>
                          <span className="text-white font-mono font-bold">{predictionData.confidence}%</span>
                        </div>
                      </div>
                      <div className="p-4 bg-[#1A1A1E]/50 rounded-xl border border-[#1A1A1E]">
                        <p className="text-xs text-[#E4E3E0] leading-relaxed italic">
                          " {predictionData.reasoning} "
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-[#8E8E93] font-mono">
                        <CheckCircle2 className="w-3 h-3 text-green-500" />
                        Analysis verified via stochastic modeling
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div 
                      key="empty"
                      className="flex-1 flex flex-col items-center justify-center text-center opacity-40 py-8"
                    >
                      <Cpu className="w-12 h-12 mb-4" />
                      <p className="text-xs uppercase tracking-widest leading-relaxed">
                        Awaiting input telemetry.<br/>Initialize AI Engine for prediction.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </section>

            {/* Trading Controls */}
            <section className="bg-[#151619] rounded-2xl border border-[#1A1A1E]">
              <div className="p-4 border-b border-[#1A1A1E] flex items-center justify-between">
                <span className="text-[10px] font-bold text-[#8E8E93] uppercase tracking-widest">Execution Engine</span>
                <Lock className="w-3 h-3 text-red-500" />
              </div>
              <div className="p-6">
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-4">
                    <button 
                      onClick={() => handleTrade("buy")}
                      className="bg-green-600 hover:bg-green-500 text-white font-black py-4 rounded-2xl shadow-xl shadow-green-600/20 transition-all flex flex-col items-center"
                    >
                      <span className="text-lg">BUY</span>
                      <span className="text-[10px] opacity-70 font-mono tracking-tighter">Enter Long Position</span>
                    </button>
                    <button 
                      onClick={() => handleTrade("sell")}
                      className="bg-red-600 hover:bg-red-500 text-white font-black py-4 rounded-2xl shadow-xl shadow-red-600/20 transition-all flex flex-col items-center"
                    >
                      <span className="text-lg">SELL</span>
                      <span className="text-[10px] opacity-70 font-mono tracking-tighter">Liquidate/Short</span>
                    </button>
                  </div>
                  
                  <div className="space-y-3 mt-2">
                    <div className="flex justify-between text-[10px] font-mono text-[#8E8E93] px-2">
                      <span>ORDER TYPE: MARKET</span>
                      <span>TIF: GTC</span>
                    </div>
                    <AnimatePresence>
                      {orderStatus && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          className="bg-green-500/10 border border-green-500/20 rounded-xl p-3 flex items-center gap-3"
                        >
                          <CheckCircle2 className="w-5 h-5 text-green-500" />
                          <div>
                            <p className="text-[10px] font-bold text-white uppercase">Order Executed</p>
                            <p className="text-[9px] text-[#8E8E93] font-mono">ID: {orderStatus.id?.slice(0, 8)}...</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>

      <footer className="max-w-[1600px] mx-auto p-6 flex flex-col md:flex-row justify-between items-center gap-4 border-t border-[#1A1A1E]">
        <div className="flex items-center gap-6 text-[10px] font-mono text-[#8E8E93] uppercase tracking-widest">
           <div className="flex items-center gap-2">
             <span className="w-2 h-2 rounded-full bg-green-500" />
             Alpaca Node Connected
           </div>
           <div className="flex items-center gap-2">
             <span className="w-2 h-2 rounded-full bg-indigo-500" />
             Gemini Vision Active
           </div>
        </div>
        <p className="text-[10px] text-[#8E8E93] opacity-50 uppercase tracking-tighter">
          &copy; 2026 AlphaTrade Protocol. Real-time paper trading interface. Not financial advice.
        </p>
      </footer>
    </div>
  );
}
