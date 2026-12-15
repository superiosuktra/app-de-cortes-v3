import React, { useState, useRef, useEffect } from 'react';
import { CloudCheck, RefreshCw } from 'lucide-react';

interface AutoSaveIndicatorProps {
  lastSavedAt: string | null;
  isSaving?: boolean;
  onManualSync?: () => void;
}

export const AutoSaveIndicator: React.FC<AutoSaveIndicatorProps> = ({
  lastSavedAt,
  isSaving = false,
  onManualSync,
}) => {
  const [showPopover, setShowPopover] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showPopover) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowPopover(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showPopover]);

  const formattedTime = lastSavedAt
    ? new Date(lastSavedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={() => setShowPopover(true)}
      onMouseLeave={() => setShowPopover(false)}
    >
      <button
        type="button"
        onClick={() => setShowPopover((prev) => !prev)}
        aria-label={isSaving ? 'Salvando alterações' : 'Alterações salvas automaticamente'}
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition cursor-pointer"
      >
        {isSaving ? (
          <RefreshCw className="w-3.5 h-3.5 text-violet-400 animate-spin shrink-0" />
        ) : (
          <CloudCheck className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        )}
        <span className="hidden xl:inline font-medium">
          {isSaving ? 'Salvando...' : 'Salvo'}
        </span>
      </button>

      {showPopover && (
        <div
          role="tooltip"
          className="absolute right-0 top-full mt-2 z-50 w-64 p-3.5 bg-[#151621] border border-zinc-800 rounded-xl shadow-xl text-xs space-y-2.5 text-zinc-300 animate-fadeIn"
        >
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2">
            <span className="font-semibold text-white">Salvamento automático</span>
            <span className="text-[11px] text-zinc-400 font-mono">
              {isSaving ? 'Salvando...' : formattedTime ? `às ${formattedTime}` : 'Ativo'}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            Cortes, fila e conexões são sincronizados automaticamente com sua conta.
          </p>
          {onManualSync && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onManualSync();
              }}
              disabled={isSaving}
              className="w-full py-1.5 px-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium rounded-lg flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isSaving ? 'animate-spin' : ''}`} />
              <span>Sincronizar agora</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};