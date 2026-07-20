import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Home, Box, ScanLine, Settings, FileText, Database } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { icon: Home, label: 'Home', path: '/' },
    { icon: Box, label: 'Inventory', path: '/inventory' },
    { icon: ScanLine, label: 'Scan', path: '/scan', primary: true },
    { icon: Database, label: 'Dataset', path: '/dataset' },
    { icon: Settings, label: 'Settings', path: '/settings' },
  ];

  return (
    <div className="flex justify-center items-center h-screen bg-zinc-100 dark:bg-zinc-950 sm:p-4">
      {/* Mobile constraint for desktop viewing to enforce the 'one-hand usage' design */}
      <div className="w-full max-w-md h-full sm:h-[850px] bg-zinc-50 dark:bg-black sm:rounded-[3rem] sm:shadow-2xl overflow-hidden relative sm:border-[8px] border-zinc-200 dark:border-zinc-800 flex flex-col safe-area-all" role="main">
        
        {/* Main Content Area */}
        <div className="flex-1 overflow-hidden relative safe-area-top safe-area-left safe-area-right" role="region" aria-label="Main content">
          <Outlet />
        </div>

        {/* Apple-style Bottom Navigation Bar */}
        <nav className="absolute bottom-0 left-0 right-0 z-50" role="navigation" aria-label="Main navigation">
          <div className="h-24 pb-6 px-6 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border-t border-zinc-200/50 dark:border-zinc-800/50 flex items-center justify-between safe-area-bottom safe-area-left safe-area-right">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              const Icon = item.icon;

              if (item.primary) {
                return (
                  <motion.button
                    key={item.path}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => navigate(item.path)}
                    className="relative -top-6 w-16 h-16 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-lg shadow-blue-600/30 border-4 border-zinc-50 dark:border-black"
                  >
                    <Icon size={28} strokeWidth={2.5} />
                  </motion.button>
                );
              }

              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className="flex flex-col items-center justify-center space-y-1 w-12"
                >
                  <Icon
                    size={24}
                    className={cn(
                      "transition-colors",
                      isActive 
                        ? "text-blue-600 dark:text-blue-500" 
                        : "text-zinc-400 dark:text-zinc-500"
                    )}
                  />
                  <span className={cn(
                    "text-[10px] font-medium transition-colors",
                    isActive 
                      ? "text-blue-600 dark:text-blue-500" 
                      : "text-zinc-400 dark:text-zinc-500"
                  )}>
                    {item.label}
                  </span>
                </button>
            );
          })}
          </div>
        </nav>
      </div>
    </div>
  );
}
