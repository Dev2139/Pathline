import React, { useEffect, useState } from 'react';
import { Bell, RefreshCw } from 'lucide-react';
import { agentApi } from '../services/agentApi';
import type { AgentNavTab } from '../components/layout/AgentShell';

interface NotificationsPageProps {
  onNavigate: (tab: AgentNavTab) => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({ onNavigate }) => {
  const [items, setItems] = useState<Awaited<ReturnType<typeof agentApi.getNotifications>>>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await agentApi.getNotifications();
      setItems(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#101828]">Notifications</h2>
          <p className="text-xs text-[#667085]">Live assignment offers and operational updates.</p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 text-xs font-semibold text-[#101828]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white p-8 text-center">
          <Bell className="mx-auto h-7 w-7 text-[#667085]" />
          <p className="mt-2 text-sm font-bold text-[#101828]">No Notifications</p>
          <p className="mt-1 text-xs text-[#667085]">New offers and assignment updates will appear here.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E7EB] rounded-2xl border border-[#E5E7EB] bg-white">
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onNavigate(n.tab)}
              className="flex w-full items-start justify-between gap-3 p-4 text-left transition hover:bg-[#FFFBEB]"
            >
              <div>
                <span className="inline-block rounded-md bg-[#FFF5CC] px-2 py-0.5 text-[10px] font-bold text-[#A66A00]">
                  {n.category}
                </span>
                <p className="mt-1 text-sm font-bold text-[#101828]">{n.title}</p>
                <p className="mt-0.5 text-xs text-[#667085]">{n.message}</p>
              </div>
              <span className="shrink-0 text-[11px] text-[#667085]">
                {new Date(n.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
