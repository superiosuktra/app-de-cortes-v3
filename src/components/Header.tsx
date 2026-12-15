import React from 'react';
import { Flame, Compass, Sparkles, Scissors, Share2, Settings, LogOut } from 'lucide-react';
import { AutoSaveIndicator } from './AutoSaveIndicator';
import { AuthUser } from '../types';

interface HeaderProps {
  activeTab: 'trending' | 'analyze' | 'editor' | 'publish' | 'settings';
  setActiveTab: (tab: 'trending' | 'analyze' | 'editor' | 'publish' | 'settings') => void;
  cutsCount: number;
  savedCount: number;
  connectedApisCount?: number;
  queueCount?: number;
  isQueueActive?: boolean;
  lastSavedAt?: string | null;
  isSaving?: boolean;
  onManualSync?: () => void;
  user?: AuthUser | null;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  cutsCount,
  savedCount,
  connectedApisCount = 0,
  queueCount = 0,
  lastSavedAt = null,
  isSaving = false,
  onManualSync,
  user,
  onLogout,
}) => {
  const navItems: {
    id: 'trending' | 'analyze' | 'editor' | 'publish';
    step: string;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'trending',
      step: '1.',
      label: 'Tendências',
      shortLabel: 'Tendências',
      icon: <Compass className="w-4 h-4" />,
    },
    {
      id: 'analyze',
      step: '2.',
      label: 'Analisar',
      shortLabel: 'Analisar',
      icon: <Sparkles className="w-4 h-4" />,
      badge: cutsCount > 0 ? cutsCount : undefined,
    },
    {
      id: 'editor',
      step: '3.',
      label: 'Editar',
      shortLabel: 'Editar',
      icon: <Scissors className="w-4 h-4" />,
    },
    {
      id: 'publish',
      step: '4.',
      label: 'Publicar',
      shortLabel: 'Publicar',
      icon: <Share2 className="w-4 h-4" />,
      badge: queueCount > 0 ? queueCount : savedCount > 0 ? savedCount : undefined,
    },
  ];

  return (
    <header className="sticky top-0 z-40 bg-[#0b0c12]/90 backdrop-blur-md border-b border-zinc-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between py-2.5 lg:py-0 lg:h-16 gap-2.5">
          {/* Left: Compact Brand + Mobile Right Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab('trending')}
              className="flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <div className="w-9 h-9 rounded-xl bg-violet-600/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 text-violet-400" />
              </div>
              <span className="text-base font-bold tracking-tight text-white">
                ViralShorts <span className="text-violet-400 font-semibold">Studio</span>
              </span>
            </button>

            {/* Mobile Right Controls */}
            <div className="flex lg:hidden items-center gap-1.5">
              <AutoSaveIndicator lastSavedAt={lastSavedAt} isSaving={isSaving} onManualSync={onManualSync} />

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                aria-label="Configurações"
                title={`Configurações (${connectedApisCount}/4 redes conectadas)`}
                className={`relative p-2 rounded-lg border transition cursor-pointer ${
                  activeTab === 'settings'
                    ? 'bg-violet-600/20 text-violet-300 border-violet-500/50'
                    : 'bg-zinc-900 text-zinc-400 hover:text-white border-zinc-800'
                }`}
              >
                <Settings className="w-4 h-4" />
                {connectedApisCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500/90 text-zinc-950 text-[10px] font-bold flex items-center justify-center">
                    {connectedApisCount}
                  </span>
                )}
              </button>

              {user && onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sair da conta"
                  title={`Sair (${user.name})`}
                  className="p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-red-400 border border-zinc-800 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Center: 4-Step Workflow Navigation */}
          <nav
            aria-label="Etapas de criação"
            className="flex items-center gap-1 p-1 bg-[#13141e] border border-zinc-800/90 rounded-xl overflow-x-auto scrollbar-none"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-violet-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-zinc-500'}>{item.icon}</span>
                  <span className="hidden sm:inline">
                    <span className={isActive ? 'text-violet-200 mr-1' : 'text-zinc-500 mr-1'}>{item.step}</span>
                    {item.label}
                  </span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`ml-0.5 px-1.5 py-0.25 rounded-full text-[11px] font-semibold tabular-nums ${
                        isActive ? 'bg-white/20 text-white' : 'bg-zinc-800 text-zinc-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Desktop Status, Settings & Account */}
          <div className="hidden lg:flex items-center gap-2">
            <AutoSaveIndicator lastSavedAt={lastSavedAt} isSaving={isSaving} onManualSync={onManualSync} />

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              title={`Configurações (${connectedApisCount} de 4 redes conectadas)`}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-violet-600/20 text-white border-violet-500/60'
                  : 'bg-[#13141e] hover:bg-zinc-800/80 text-zinc-300 hover:text-white border-zinc-800'
              }`}
            >
              <Settings className="w-4 h-4 text-zinc-400" />
              <span>Configurações</span>
              <span
                className={`px-1.5 py-0.25 rounded-full text-[10px] font-semibold tabular-nums ${
                  connectedApisCount > 0
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                {connectedApisCount}/4
              </span>
            </button>

            {user && (
              <div className="flex items-center gap-1.5 pl-2 border-l border-zinc-800/90">
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  title={`${user.name} (${user.email})`}
                  className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-zinc-800/70 transition cursor-pointer"
                >
                  {user.picture ? (
                    <img
                      src={user.picture}
                      alt={user.name}
                      className="w-7 h-7 rounded-full object-cover border border-zinc-700"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-violet-600/25 border border-violet-500/40 flex items-center justify-center text-violet-200 text-xs font-semibold">
                      {user.name?.charAt(0)?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <span className="text-xs font-medium text-zinc-200 max-w-[100px] truncate">
                    {user.name}
                  </span>
                </button>

                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    aria-label="Sair da conta"
                    title="Sair da conta"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-950/30 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};