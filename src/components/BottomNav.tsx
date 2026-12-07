import React from 'react';
import { BellRing, ChefHat, Coins, ListChecks, Store } from 'lucide-react';
import { AppTab } from '../types';

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  alertHitCount: number;
  listCount: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChange,
  alertHitCount,
  listCount,
}) => {
  const items: { id: AppTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'kesfet', label: 'Keşfet', icon: <Store className="h-5 w-5" /> },
    { id: 'listem', label: 'Listem', icon: <ListChecks className="h-5 w-5" />, badge: listCount || undefined },
    { id: 'takipler', label: 'Takipler', icon: <BellRing className="h-5 w-5" />, badge: alertHitCount || undefined },
    { id: 'kumbaram', label: 'Kumbaram', icon: <Coins className="h-5 w-5" /> },
    { id: 'tarifler', label: 'Evdekiler', icon: <ChefHat className="h-5 w-5" /> },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-violet-100 bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-4xl items-center justify-around px-1 py-1.5">
        {items.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                active ? 'text-violet-700' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div className={`relative rounded-full px-3.5 py-0.5 transition ${active ? 'bg-violet-100' : ''}`}>
                {item.icon}
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
