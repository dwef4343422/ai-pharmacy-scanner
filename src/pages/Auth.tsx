import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Activity } from 'lucide-react';
import { PageTransition } from '../components/PageTransition';

export function Splash() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      navigate('/login');
    }, 2000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="h-screen w-full bg-blue-600 flex flex-col items-center justify-center">
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="flex flex-col items-center"
      >
        <div className="w-24 h-24 bg-white rounded-3xl flex items-center justify-center shadow-2xl mb-6">
          <Activity size={48} className="text-blue-600" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white mb-2">ScanRx</h1>
        <p className="text-blue-200 font-medium tracking-wide">Enterprise Pharmacy AI</p>
      </motion.div>
    </div>
  );
}

export function Login() {
  const navigate = useNavigate();

  return (
    <PageTransition className="flex flex-col h-screen bg-zinc-50 dark:bg-black px-6 pb-6">
      <div className="flex-1 flex flex-col justify-center">
        <div className="w-16 h-16 bg-blue-600 rounded-2xl flex items-center justify-center mb-8 shadow-lg shadow-blue-600/20">
          <Activity size={32} className="text-white" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight text-zinc-900 dark:text-white mb-2">
          Welcome back
        </h1>
        <p className="text-lg text-zinc-500 dark:text-zinc-400 mb-10">
          Sign in to access your inventory.
        </p>

        <div className="space-y-4">
          <input
            type="email"
            placeholder="Work Email"
            className="w-full h-14 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-5 text-lg outline-none focus:ring-2 focus:ring-blue-600 dark:text-white transition-all"
          />
          <input
            type="password"
            placeholder="Password"
            className="w-full h-14 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-5 text-lg outline-none focus:ring-2 focus:ring-blue-600 dark:text-white transition-all"
          />
        </div>
      </div>

      <div className="pt-6">
        <motion.button
          whileTap={{ scale: 0.95 }}
          onClick={() => navigate('/')}
          className="w-full h-14 bg-blue-600 text-white text-lg font-semibold rounded-2xl shadow-lg shadow-blue-600/25 flex items-center justify-center"
        >
          Sign In
        </motion.button>
        <button className="w-full h-14 mt-2 text-zinc-500 dark:text-zinc-400 font-medium">
          Use Face ID
        </button>
      </div>
    </PageTransition>
  );
}
