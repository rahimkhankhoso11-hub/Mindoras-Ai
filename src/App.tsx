/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, GraduationCap, Briefcase, UserCircle, Sparkles, Loader2, Trash2, LogIn, UserPlus, LogOut, CheckCircle2, CreditCard, ShieldCheck, Phone } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { getGeminiResponse } from './services/geminiService';
import LiveCall from './components/LiveCall';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface Message {
  role: 'user' | 'model';
  content: string;
}

interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  isPremium: boolean;
}

const INITIAL_MESSAGE = "Hello! I'm **Mindoras AI**. How can I help you today? Whether it's a math problem, starting a business, or freelancing tips, I'm here for you! ✨";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', content: INITIAL_MESSAGE }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showAuth, setShowAuth] = useState<'login' | 'signup' | null>(null);
  const [showPricing, setShowPricing] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [showLiveCall, setShowLiveCall] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<{ name: string, price: number } | null>(null);
  const [authForm, setAuthForm] = useState({ email: '', password: '', firstName: '', lastName: '' });
  const [authError, setAuthError] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const checkUser = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok) {
          const data = await res.json();
          setUser(data);
        }
      } catch (err) {
        console.error('Auth check failed');
      }
    };
    checkUser();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = showAuth === 'login' ? '/api/auth/login' : '/api/auth/signup';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data);
        setShowAuth(null);
        setAuthForm({ email: '', password: '', firstName: '', lastName: '' });
      } else {
        setAuthError(data.error || 'Authentication failed');
      }
    } catch (err) {
      setAuthError('Something went wrong');
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setMessages([{ role: 'model', content: INITIAL_MESSAGE }]);
  };

  const handlePaymentSubmit = async (transactionId: string) => {
    if (!selectedPlan) return;
    try {
      const res = await fetch('/api/payments/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: selectedPlan.price,
          method: 'EasyPaisa/JazzCash',
          phone: '03278386353',
          transactionId
        }),
      });
      if (res.ok) {
        setUser(prev => prev ? { ...prev, isPremium: true } : null);
        setShowPayment(false);
        setSelectedPlan(null);
        alert(`Payment successful! You are now subscribed to the ${selectedPlan.name}.`);
      }
    } catch (err) {
      alert('Payment failed');
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;
    if (!user) {
      setShowAuth('login');
      return;
    }

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const history = messages.map(msg => ({
        role: msg.role,
        parts: [{ text: msg.content }]
      }));

      const response = await getGeminiResponse(userMessage, history);
      setMessages(prev => [...prev, { role: 'model', content: response || "I'm sorry, I couldn't generate a response." }]);
    } catch (error) {
      console.error('Error:', error);
      setMessages(prev => [...prev, { role: 'model', content: "Oops! Something went wrong. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([{ role: 'model', content: INITIAL_MESSAGE }]);
  };

  const categories = [
    { icon: GraduationCap, label: 'Education', color: 'text-blue-500', bg: 'bg-blue-50' },
    { icon: Briefcase, label: 'Business', color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { icon: UserCircle, label: 'Freelancing', color: 'text-purple-500', bg: 'bg-purple-50' },
  ];

  return (
    <div className="flex flex-col h-screen bg-slate-50 font-sans text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-800 leading-tight">Mindoras AI</h1>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Powered by Rahim Khan</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setShowLiveCall(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition-colors border border-indigo-200"
              >
                <Phone size={14} />
                Live Call
              </button>
              {!user.isPremium && (
                <button 
                  onClick={() => setShowPricing(true)}
                  className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-600 rounded-lg text-xs font-bold hover:bg-amber-100 transition-colors border border-amber-200"
                >
                  <Sparkles size={14} />
                  Go Premium
                </button>
              )}
              <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg border border-slate-200">
                <div className="w-5 h-5 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center text-[10px] font-bold">
                  {user.firstName[0]}
                </div>
                <span className="text-xs font-semibold text-slate-700 hidden sm:inline">{user.firstName} {user.lastName}</span>
                {user.isPremium && <ShieldCheck size={14} className="text-indigo-600" />}
              </div>
              <button 
                onClick={handleLogout}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                title="Logout"
              >
                <LogOut size={18} />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setShowAuth('login')}
                className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
              >
                Login
              </button>
              <button 
                onClick={() => setShowAuth('signup')}
                className="px-4 py-2 text-sm font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Sign Up
              </button>
            </div>
          )}
          <button 
            onClick={clearChat}
            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
            title="Clear Chat"
          >
            <Trash2 size={20} />
          </button>
        </div>
      </header>

      {/* Main Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6 max-w-4xl mx-auto w-full">
        <AnimatePresence initial={false}>
          {messages.map((msg, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn(
                "flex w-full",
                msg.role === 'user' ? "justify-end" : "justify-start"
              )}
            >
              <div className={cn(
                "max-w-[85%] md:max-w-[75%] rounded-2xl px-4 py-3 shadow-sm",
                msg.role === 'user' 
                  ? "bg-indigo-600 text-white rounded-tr-none" 
                  : "bg-white border border-slate-200 text-slate-800 rounded-tl-none"
              )}>
                <div className={cn(
                  "prose prose-sm max-w-none",
                  msg.role === 'user' ? "prose-invert" : "prose-slate"
                )}>
                  <Markdown>{msg.content}</Markdown>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-none px-4 py-3 shadow-sm flex items-center gap-2">
              <Loader2 className="animate-spin text-indigo-600" size={18} />
              <span className="text-sm text-slate-500 font-medium">Mindoras is thinking...</span>
            </div>
          </motion.div>
        )}
        <div ref={messagesEndRef} />
      </main>

      {/* Quick Actions / Categories */}
      {messages.length <= 2 && !isLoading && (
        <div className="px-6 pb-4 max-w-4xl mx-auto w-full">
          <div className="grid grid-cols-3 gap-3">
            {categories.map((cat) => (
              <button
                key={cat.label}
                onClick={() => setInput(`Tell me more about ${cat.label.toLowerCase()}...`)}
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-xl border border-slate-200 transition-all hover:shadow-md hover:-translate-y-1",
                  cat.bg
                )}
              >
                <cat.icon className={cn("mb-1", cat.color)} size={20} />
                <span className="text-xs font-semibold text-slate-700">{cat.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Area */}
      <footer className="bg-white border-t border-slate-200 p-4 md:p-6 sticky bottom-0">
        <form 
          onSubmit={handleSubmit}
          className="max-w-4xl mx-auto flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={user ? "Ask me anything..." : "Please login to chat..."}
            className="flex-1 bg-slate-100 border-none rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 transition-all outline-none"
            disabled={isLoading}
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className={cn(
              "p-3 rounded-xl transition-all shadow-lg flex items-center justify-center",
              !input.trim() || isLoading 
                ? "bg-slate-200 text-slate-400 cursor-not-allowed" 
                : "bg-indigo-600 text-white hover:bg-indigo-700 active:scale-95 shadow-indigo-200"
            )}
          >
            <Send size={20} />
          </button>
        </form>
        <p className="text-[10px] text-center text-slate-400 mt-3 font-medium">
          Mindoras AI can make mistakes. Check important info.
        </p>
      </footer>

      {/* Auth Modal */}
      <AnimatePresence>
        {showAuth && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-8">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-slate-800">
                    {showAuth === 'login' ? 'Welcome Back' : 'Create Account'}
                  </h2>
                  <button onClick={() => setShowAuth(null)} className="text-slate-400 hover:text-slate-600">
                    <Trash2 size={20} />
                  </button>
                </div>
                <form onSubmit={handleAuth} className="space-y-4">
                  {showAuth === 'signup' && (
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">First Name</label>
                        <input 
                          type="text" 
                          required
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                          value={authForm.firstName}
                          onChange={e => setAuthForm({...authForm, firstName: e.target.value})}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Last Name</label>
                        <input 
                          type="text" 
                          required
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                          value={authForm.lastName}
                          onChange={e => setAuthForm({...authForm, lastName: e.target.value})}
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email Address</label>
                    <input 
                      type="email" 
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                      value={authForm.email}
                      onChange={e => setAuthForm({...authForm, email: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Password</label>
                    <input 
                      type="password" 
                      required
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                      value={authForm.password}
                      onChange={e => setAuthForm({...authForm, password: e.target.value})}
                    />
                  </div>
                  {authError && <p className="text-red-500 text-xs font-medium">{authError}</p>}
                  <button 
                    type="submit"
                    className="w-full bg-indigo-600 text-white font-bold py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                  >
                    {showAuth === 'login' ? 'Login' : 'Sign Up'}
                  </button>
                </form>
                <p className="text-center text-sm text-slate-500 mt-6">
                  {showAuth === 'login' ? "Don't have an account? " : "Already have an account? "}
                  <button 
                    onClick={() => setShowAuth(showAuth === 'login' ? 'signup' : 'login')}
                    className="text-indigo-600 font-bold hover:underline"
                  >
                    {showAuth === 'login' ? 'Sign Up' : 'Login'}
                  </button>
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Pricing Modal */}
      <AnimatePresence>
        {showPricing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl overflow-hidden"
            >
              <div className="p-8">
                <div className="flex justify-between items-center mb-8">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800">Choose Your Plan</h2>
                    <p className="text-sm text-slate-500">Free chatting is allowed for all users. Upgrade for premium features.</p>
                  </div>
                  <button onClick={() => setShowPricing(false)} className="text-slate-400 hover:text-slate-600">
                    <Trash2 size={20} />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Education Plan */}
                  <div className="border border-slate-200 rounded-2xl p-6 flex flex-col bg-white hover:border-indigo-200 transition-colors">
                    <h3 className="text-lg font-bold text-slate-800 mb-1">Education Plan</h3>
                    <p className="text-xs text-slate-500 mb-4">Best for students</p>
                    <div className="flex items-baseline gap-1 mb-6">
                      <span className="text-2xl font-bold text-slate-900">Rs. 300</span>
                      <span className="text-slate-500 text-xs">/ month</span>
                    </div>
                    <ul className="space-y-3 mb-8 flex-1">
                      {['Academic Help', 'Math Solver', 'Study Tips', 'Free Chatting'].map((feat) => (
                        <li key={feat} className="flex items-center gap-2 text-xs text-slate-600">
                          <CheckCircle2 size={14} className="text-indigo-500" />
                          {feat}
                        </li>
                      ))}
                    </ul>
                    <button 
                      onClick={() => { setSelectedPlan({ name: 'Education Plan', price: 300 }); setShowPricing(false); setShowPayment(true); }}
                      className="w-full bg-slate-100 text-slate-800 font-bold py-2.5 rounded-xl hover:bg-slate-200 transition-all"
                    >
                      Select Plan
                    </button>
                  </div>

                  {/* Freelancer Plan */}
                  <div className="border-2 border-indigo-600 rounded-2xl p-6 flex flex-col relative bg-indigo-50/30">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">
                      Most Popular
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-1">Freelancer Plan</h3>
                    <p className="text-xs text-slate-500 mb-4">For digital workers</p>
                    <div className="flex items-baseline gap-1 mb-6">
                      <span className="text-2xl font-bold text-slate-900">Rs. 500</span>
                      <span className="text-slate-500 text-xs">/ month</span>
                    </div>
                    <ul className="space-y-3 mb-8 flex-1">
                      {['Gig Reviews', 'Upwork/Fiverr Tips', 'Proposal Writing', 'Free Chatting'].map((feat) => (
                        <li key={feat} className="flex items-center gap-2 text-xs text-slate-600">
                          <CheckCircle2 size={14} className="text-indigo-600" />
                          {feat}
                        </li>
                      ))}
                    </ul>
                    <button 
                      onClick={() => { setSelectedPlan({ name: 'Freelancer Plan', price: 500 }); setShowPricing(false); setShowPayment(true); }}
                      className="w-full bg-indigo-600 text-white font-bold py-2.5 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                    >
                      Select Plan
                    </button>
                  </div>

                  {/* Business Plan */}
                  <div className="border border-slate-200 rounded-2xl p-6 flex flex-col bg-white hover:border-indigo-200 transition-colors">
                    <h3 className="text-lg font-bold text-slate-800 mb-1">Business Plan</h3>
                    <p className="text-xs text-slate-500 mb-4">For entrepreneurs</p>
                    <div className="flex items-baseline gap-1 mb-6">
                      <span className="text-2xl font-bold text-slate-900">Rs. 1000</span>
                      <span className="text-slate-500 text-xs">/ month</span>
                    </div>
                    <ul className="space-y-3 mb-8 flex-1">
                      {['Business Strategy', 'Marketing Plans', 'Financial Advice', 'Free Chatting'].map((feat) => (
                        <li key={feat} className="flex items-center gap-2 text-xs text-slate-600">
                          <CheckCircle2 size={14} className="text-indigo-500" />
                          {feat}
                        </li>
                      ))}
                    </ul>
                    <button 
                      onClick={() => { setSelectedPlan({ name: 'Business Plan', price: 1000 }); setShowPricing(false); setShowPayment(true); }}
                      className="w-full bg-slate-100 text-slate-800 font-bold py-2.5 rounded-xl hover:bg-slate-200 transition-all"
                    >
                      Select Plan
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Payment Modal */}
      <AnimatePresence>
        {showPayment && selectedPlan && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-8">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800">Payment Details</h2>
                    <p className="text-xs text-slate-500">Subscribing to {selectedPlan.name}</p>
                  </div>
                  <button onClick={() => { setShowPayment(false); setSelectedPlan(null); }} className="text-slate-400 hover:text-slate-600">
                    <Trash2 size={20} />
                  </button>
                </div>
                <div className="bg-slate-50 rounded-2xl p-6 mb-6 border border-slate-200">
                  <p className="text-sm font-medium text-slate-600 mb-4 text-center">
                    Please send <span className="font-bold text-slate-900">Rs. {selectedPlan.price}</span> from <span className="font-bold">EasyPaisa, JazzCash, or Card</span> to my <span className="font-bold text-indigo-600">SadaPay</span> account:
                  </p>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                      <span className="text-xs font-bold text-slate-400 uppercase">Bank Name</span>
                      <span className="text-sm font-bold text-indigo-600">SadaPay</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                      <span className="text-xs font-bold text-slate-400 uppercase">Account Number</span>
                      <span className="text-lg font-bold text-slate-900 tracking-wider">03278386353</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-white rounded-xl border border-slate-100 shadow-sm">
                      <span className="text-xs font-bold text-slate-400 uppercase">Account Name</span>
                      <span className="text-sm font-bold text-slate-900">Rahim Khan</span>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Transaction ID</label>
                    <input 
                      type="text" 
                      placeholder="Enter 12-digit ID"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                      id="tid-input"
                    />
                  </div>
                  <button 
                    onClick={() => {
                      const tid = (document.getElementById('tid-input') as HTMLInputElement).value;
                      if (tid.length < 8) return alert('Please enter a valid Transaction ID');
                      handlePaymentSubmit(tid);
                    }}
                    className="w-full bg-emerald-600 text-white font-bold py-3 rounded-xl hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
                  >
                    <CreditCard size={18} />
                    Confirm Payment
                  </button>
                </div>
                <p className="text-[10px] text-center text-slate-400 mt-4">
                  Your account will be upgraded instantly after confirmation.
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Live Call Modal */}
      <AnimatePresence>
        {showLiveCall && (
          <LiveCall 
            onClose={() => setShowLiveCall(false)} 
            isPremium={user?.isPremium || false} 
          />
        )}
      </AnimatePresence>
    </div>
  );
}

const Logo = () => (
  <div className="relative w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200 overflow-hidden group">
    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500 to-violet-700 opacity-100" />
    <Sparkles size={24} className="relative z-10 group-hover:scale-110 transition-transform duration-300" />
    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 rounded-full border-2 border-white z-20 shadow-sm" />
  </div>
);
