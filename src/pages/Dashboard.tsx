import React from 'react';
import { PageTransition } from '../components/PageTransition';
import { Bell, Package, AlertTriangle, TrendingUp, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';
import { useInventoryStore } from '../store/inventoryStore';
import { useNavigate } from 'react-router-dom';

export function Dashboard() {
  const navigate = useNavigate();
  const { currentItems, snapshots } = useInventoryStore();

  const totalItems = currentItems.reduce((acc, item) => acc + item.qty, 0);
  const lowStockCount = currentItems.filter(item => item.qty < 20).length;

  const recentScans = snapshots.length > 0 ? [...snapshots].reverse().slice(0, 3) : [];

  return (
    <PageTransition className="px-6 pt-12 pb-32">
      <header className="flex justify-between items-end mb-8">
        <div>
          <p className="text-zinc-500 dark:text-zinc-400 font-medium text-sm mb-1 uppercase tracking-wider">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' })}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">Overview</h1>
        </div>
        <button className="w-10 h-10 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-full flex items-center justify-center text-zinc-900 dark:text-white shadow-sm">
          <Bell size={20} />
        </button>
      </header>

      {/* Hero Metric */}
      <div className="bg-blue-600 rounded-3xl p-6 text-white mb-6 shadow-lg shadow-blue-600/20 relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center space-x-2 mb-4 text-blue-100">
            <Package size={20} />
            <span className="font-medium">Total Inventory Items</span>
          </div>
          <h2 className="text-4xl font-bold tracking-tight mb-1">{totalItems}</h2>
          <div className="flex items-center space-x-1 text-sm font-medium text-blue-200">
            <TrendingUp size={16} />
            <span>Updated in real-time</span>
          </div>
        </div>
        <div className="absolute -right-10 -top-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 gap-4 mb-8">
        <div 
          onClick={() => navigate('/inventory')}
          className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm cursor-pointer"
        >
          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-3">
            <Package size={20} className="text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-zinc-900 dark:text-white mb-1">{currentItems.length}</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">Unique SKUs</p>
        </div>
        
        <div 
          onClick={() => navigate('/inventory')}
          className="bg-white dark:bg-zinc-900 p-5 rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-sm cursor-pointer"
        >
          <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mb-3">
            <AlertTriangle size={20} className="text-red-600 dark:text-red-400" />
          </div>
          <p className="text-2xl font-bold text-zinc-900 dark:text-white mb-1">{lowStockCount}</p>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">Low Stock</p>
        </div>
      </div>

      {/* Recent Activity */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-zinc-900 dark:text-white tracking-tight">Recent Scans</h3>
          <button onClick={() => navigate('/reports')} className="text-blue-600 text-sm font-medium">See All</button>
        </div>
        
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
          {recentScans.length === 0 ? (
            <div className="p-8 text-center text-zinc-500 dark:text-zinc-400">
              No recent scans. Head to the scanner to begin!
            </div>
          ) : (
            recentScans.map((scan, i) => (
              <motion.div 
                whileTap={{ backgroundColor: "rgba(0,0,0,0.05)" }}
                onClick={() => navigate('/reports')}
                key={scan.id} 
                className={cn(
                  "p-4 flex items-center justify-between cursor-pointer",
                  i !== recentScans.length - 1 && "border-b border-zinc-100 dark:border-zinc-800"
                )}
              >
                <div>
                  <p className="font-semibold text-zinc-900 dark:text-white text-base">Scan #{scan.id.slice(-4)}</p>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    {new Date(scan.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="font-medium text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800 px-3 py-1 rounded-full">
                    {scan.items.length} items
                  </span>
                  <ChevronRight size={18} className="text-zinc-400" />
                </div>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </PageTransition>
  );
}
