import React, { useState, useEffect } from 'react';
import {
  Clock,
  Play,
  Pause,
  Trash2,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Youtube,
  Instagram,
  Settings2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Sparkles,
  Eye,
  Key,
  Bot,
  FastForward,
  Check,
} from 'lucide-react';
import { QueueItem, AutoPostSettings, PlatformCredentials } from '../types';

export interface AutoBotStatus {
  isRunning: boolean;
  step: 0 | 1 | 2 | 3 | 4;
  message: string;
  chosenVideoTitle?: string;
  chosenVideoUrl?: string;
  cutsGenerated?: number;
  logs: string[];
}

interface AutoPostQueueManagerProps {
  queue: QueueItem[];
  settings: AutoPostSettings;
  onUpdateSettings: (newSettings: Partial<AutoPostSettings>) => void;
  onUpdateItem: (id: string, updates: Partial<QueueItem>) => void;
  onDeleteItem: (id: string) => void;
  onClearCompleted: () => void;
  onClearAll: () => void;
  onPostItemNow: (id: string) => Promise<void>;
  onTriggerNextNow: () => Promise<void>;
  onToggleQueueActive: (active: boolean) => void;
  credentials: PlatformCredentials;
  onOpenApiModal: () => void;
  onSwitchToDemoAndPost?: (id: string) => Promise<void>;
  onStartAutoBot?: (customNiche?: string) => Promise<void>;
  autoBotStatus?: AutoBotStatus | null;
  onSkipWaitAndPostNow?: (id?: string) => Promise<void>;
  onRescheduleEvery5Minutes?: () => void;
}

export const AutoPostQueueManager: React.FC<AutoPostQueueManagerProps> = ({
  queue,
  settings,
  onUpdateSettings,
  onDeleteItem,
  onClearCompleted,
  onClearAll,
  onPostItemNow,
  onToggleQueueActive,
  credentials,
  onOpenApiModal,
  onSwitchToDemoAndPost,
  onStartAutoBot,
  autoBotStatus,
  onSkipWaitAndPostNow,
  onRescheduleEvery5Minutes,
}) => {
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [isProcessingManual, setIsProcessingManual] = useState<string | null>(null);
  const [botNiche, setBotNiche] = useState<string>('Podcasts & Cortes Virais em Alta');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);

  const pendingItems = queue.filter((i) => i.status === 'pending');
  const postingItems = queue.filter((i) => i.status === 'posting');
  const publishedItems = queue.filter((i) => i.status === 'published');
  const hasPending = pendingItems.length > 0;
  const nextItem = pendingItems[0];

  // Run the 1-second ticker ONLY while there are pending items waiting in the queue
  useEffect(() => {
    if (!hasPending) return;
    setNowMs(Date.now());
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(interval);
  }, [hasPending]);

  const getCountdownInfo = (isoString: string) => {
    try {
      const targetMs = new Date(isoString).getTime();
      const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
      const mins = Math.floor(diffSec / 60);
      const secs = diffSec % 60;
      const digital = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      const timeStr = new Date(isoString).toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const totalWindowSec = (settings.intervalMinutes || 5) * 60;
      const progressPct = Math.min(100, Math.max(5, 100 - (diffSec / totalWindowSec) * 100));

      return { diffSec, digital, timeStr, progressPct, isDue: diffSec <= 0 };
    } catch {
      return { diffSec: 0, digital: '00:00', timeStr: '--:--', progressPct: 100, isDue: true };
    }
  };

  const handlePostNow = async (id: string) => {
    setIsProcessingManual(id);
    try {
      if (onSkipWaitAndPostNow) {
        await onSkipWaitAndPostNow(id);
      } else {
        await onPostItemNow(id);
      }
    } finally {
      setIsProcessingManual(null);
    }
  };

  const getPublishedUrl = (item: QueueItem): string | null => {
    const accountUrl = item.publishedAccounts?.find((a) => a.videoUrl)?.videoUrl;
    if (accountUrl) return accountUrl;
    if (item.publishedVideoUrl) return item.publishedVideoUrl;
    if (item.publishedVideoId) return `https://youtube.com/shorts/${item.publishedVideoId}`;
    return null;
  };

  const nextCountdown = nextItem ? getCountdownInfo(nextItem.scheduledFor) : null;
  const botHasError = Boolean(
    autoBotStatus &&
      !autoBotStatus.isRunning &&
      (autoBotStatus.message?.includes('❌') || autoBotStatus.message?.includes('⚠️'))
  );
  const showBotProgress = Boolean(autoBotStatus && (autoBotStatus.isRunning || botHasError));

  return (
    <div className="space-y-5">
      {/* Consolidated Calm Header Card: Bot + Queue Status & Controls */}
      <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-white">Fila de Publicação Automática</h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                  settings.isActive
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                }`}
              >
                {settings.isActive ? 'Ativa' : 'Pausada'}
              </span>
            </div>

            {/* Compact Inline Metrics */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
              <span>
                Na fila: <strong className="text-white tabular-nums">{pendingItems.length}</strong>
              </span>
              <span>
                Publicados: <strong className="text-emerald-400 tabular-nums">{publishedItems.length}</strong>
              </span>
              <span>
                Intervalo: <strong className="text-zinc-200 tabular-nums">{settings.intervalMinutes} min</strong>
              </span>
            </div>
          </div>

          {/* Unified Controls Row */}
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={botNiche}
              onChange={(e) => setBotNiche(e.target.value)}
              disabled={autoBotStatus?.isRunning}
              aria-label="Nicho para o modo automático"
              className="px-3 py-2 rounded-xl bg-[#0b0c12] border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-violet-500"
            >
              <option value="Podcasts & Cortes Virais em Alta">Podcasts em Alta</option>
              <option value="Finanças Investimentos Riqueza Podcast">Finanças & Negócios</option>
              <option value="Neurociência Dopamina Disciplina Podcast">Produtividade & Foco</option>
              <option value="Inteligência Artificial Tecnologia Futuro Podcast">IA & Tecnologia</option>
              <option value="Histórias Curiosidades Polêmicas Podcast">Curiosidades & Debates</option>
            </select>

            {onStartAutoBot && (
              <button
                type="button"
                disabled={Boolean(autoBotStatus?.isRunning)}
                onClick={() => onStartAutoBot(botNiche)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs transition disabled:opacity-50 cursor-pointer"
              >
                {autoBotStatus?.isRunning ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Bot className="w-3.5 h-3.5" />
                )}
                <span>{autoBotStatus?.isRunning ? 'Executando...' : 'Iniciar Bot'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleQueueActive(!settings.isActive)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                settings.isActive
                  ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200'
                  : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
              }`}
            >
              {settings.isActive ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Retomar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition cursor-pointer ${
                showSettings
                  ? 'bg-violet-600/20 border-violet-500/50 text-violet-200'
                  : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300'
              }`}
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Configurar</span>
              {showSettings ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* 4-Step Bot Progress Tracker & Logs — ONLY shown when running or finished with error */}
        {showBotProgress && autoBotStatus && (
          <div className="pt-4 border-t border-zinc-800/80 space-y-3 animate-fadeIn">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              {[
                { step: 1, title: '1. Escolher vídeo' },
                { step: 2, title: '2. Enquadramento IA' },
                { step: 3, title: '3. Gerar cortes' },
                { step: 4, title: '4. Agendar & publicar' },
              ].map((s) => {
                const currentStep = autoBotStatus.step || 0;
                const isDone = currentStep > s.step || (currentStep === 4 && !autoBotStatus.isRunning && !botHasError);
                const isCurrent = autoBotStatus.isRunning && currentStep === s.step;

                return (
                  <div
                    key={s.step}
                    className={`px-3 py-2 rounded-xl border flex items-center gap-2 text-xs ${
                      isCurrent
                        ? 'bg-violet-600/15 border-violet-500/50 text-white'
                        : isDone
                        ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                        : 'bg-[#0b0c12] border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : isCurrent ? (
                      <RefreshCw className="w-3.5 h-3.5 text-violet-400 animate-spin shrink-0" />
                    ) : (
                      <span className="w-3.5 h-3.5 text-center text-[11px] shrink-0">{s.step}</span>
                    )}
                    <span className="font-medium truncate">{s.title}</span>
                  </div>
                );
              })}
            </div>

            <div
              className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                botHasError
                  ? 'bg-red-950/30 border-red-500/40 text-red-200'
                  : 'bg-[#0b0c12] border-zinc-800 text-zinc-300'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                <span>{autoBotStatus.message}</span>
                {autoBotStatus.chosenVideoTitle && (
                  <span className="text-[11px] text-zinc-400 truncate max-w-sm">
                    Vídeo: {autoBotStatus.chosenVideoTitle}
                  </span>
                )}
              </div>
              {autoBotStatus.logs.length > 0 && (
                <div className="space-y-0.5 text-[11px] text-zinc-400 font-mono">
                  {autoBotStatus.logs.slice(-3).map((l, idx) => (
                    <div key={idx}>{l}</div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Settings Drawer */}
        {showSettings && (
          <div className="pt-4 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-3 gap-4 animate-fadeIn">
            <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoEnqueueOnGenerate}
                  onChange={(e) => onUpdateSettings({ autoEnqueueOnGenerate: e.target.checked })}
                  className="w-4 h-4 mt-0.5 accent-violet-500 cursor-pointer"
                />
                <div>
                  <span className="text-xs font-semibold text-white block">Enfileirar ao analisar</span>
                  <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                    Envia novos cortes automaticamente para a fila de publicação.
                  </p>
                </div>
              </label>
            </div>

            <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-2">
              <label htmlFor="queue-interval-select" className="text-xs font-semibold text-zinc-200 block">
                Intervalo entre postagens
              </label>
              <select
                id="queue-interval-select"
                value={settings.intervalMinutes}
                onChange={(e) => onUpdateSettings({ intervalMinutes: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white"
              >
                <option value={1}>A cada 1 minuto</option>
                <option value={3}>A cada 3 minutos</option>
                <option value={5}>A cada 5 minutos</option>
                <option value={10}>A cada 10 minutos</option>
                <option value={15}>A cada 15 minutos</option>
                <option value={30}>A cada 30 minutos</option>
                <option value={60}>A cada 1 hora</option>
              </select>
              {onRescheduleEvery5Minutes && pendingItems.length > 0 && (
                <button
                  type="button"
                  onClick={onRescheduleEvery5Minutes}
                  className="text-[11px] text-violet-400 hover:text-violet-300 font-medium cursor-pointer"
                >
                  Reagendar fila (5 em 5 min)
                </button>
              )}
            </div>

            <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-200">Redes de destino</span>
                <button
                  type="button"
                  onClick={onOpenApiModal}
                  className="text-[11px] text-violet-400 hover:text-violet-300 font-medium cursor-pointer"
                >
                  Configurar
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-xs">
                {[
                  {
                    key: 'youtube' as const,
                    label: 'YouTube',
                    checked: settings.targetPlatforms.youtube,
                    connected: Boolean(credentials.youtube.accessToken || credentials.youtube.refreshToken),
                  },
                  {
                    key: 'instagram' as const,
                    label: 'Instagram',
                    checked: settings.targetPlatforms.instagram,
                    connected: Boolean(credentials.instagram.accessToken),
                  },
                  {
                    key: 'tiktok' as const,
                    label: 'TikTok',
                    checked: settings.targetPlatforms.tiktok,
                    connected: Boolean(credentials.tiktok.accessToken),
                  },
                  {
                    key: 'kwai' as const,
                    label: 'Kwai',
                    checked: settings.targetPlatforms.kwai ?? true,
                    connected: Boolean(credentials.kwai?.accessToken),
                  },
                ].map((net) => (
                  <label key={net.key} className="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={net.checked}
                      onChange={(e) =>
                        onUpdateSettings({
                          targetPlatforms: { ...settings.targetPlatforms, [net.key]: e.target.checked },
                        })
                      }
                      className="accent-violet-500"
                    />
                    <span className={`w-1.5 h-1.5 rounded-full ${net.connected ? 'bg-emerald-400' : 'bg-zinc-600'}`} />
                    <span>{net.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Next Scheduled Post Countdown Banner */}
      {(nextItem || postingItems.length > 0) && (
        <div className="bg-[#13141f] border border-violet-500/40 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="px-3.5 py-2 rounded-xl bg-[#0b0c12] border border-zinc-800 text-center min-w-[92px] shrink-0">
                <span className="text-[10px] font-medium uppercase text-zinc-400 block">
                  {postingItems.length > 0 ? 'Enviando' : 'Próximo'}
                </span>
                <span className="text-xl font-bold font-mono text-white tabular-nums">
                  {postingItems.length > 0 ? '...' : nextCountdown?.digital || '00:00'}
                </span>
              </div>

              <div className="min-w-0">
                <p className="text-[11px] text-violet-300 font-medium">
                  {postingItems.length > 0
                    ? 'Publicando agora'
                    : `Agendado para ${nextCountdown?.timeStr || '--:--'}`}
                </p>
                <h4 className="text-sm font-semibold text-white truncate mt-0.5">
                  {postingItems[0]?.cutTitle || nextItem?.cutTitle}
                </h4>
                <p className="text-xs text-zinc-400 truncate">
                  {postingItems[0]?.videoTitle || nextItem?.videoTitle} •{' '}
                  {postingItems[0]?.startTime || nextItem?.startTime}–{postingItems[0]?.endTime || nextItem?.endTime}
                </p>
              </div>
            </div>

            {nextItem && (
              <button
                type="button"
                onClick={() => handlePostNow(nextItem.id)}
                disabled={Boolean(isProcessingManual) || postingItems.length > 0}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs transition disabled:opacity-50 shrink-0 cursor-pointer"
              >
                <FastForward className="w-4 h-4" />
                <span>{isProcessingManual === nextItem.id ? 'Publicando...' : 'Publicar Agora'}</span>
              </button>
            )}
          </div>

          {nextItem && nextCountdown && postingItems.length === 0 && (
            <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-violet-500 transition-all duration-1000"
                style={{ width: `${nextCountdown.progressPct}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* Queue Items List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
            <Clock className="w-4 h-4 text-zinc-400" />
            <span>Itens na fila ({queue.length})</span>
          </h4>

          <div className="flex items-center gap-2">
            {publishedItems.length > 0 && (
              <button
                type="button"
                onClick={onClearCompleted}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition cursor-pointer"
              >
                Limpar publicados ({publishedItems.length})
              </button>
            )}

            {queue.length > 0 && (
              !confirmClearAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-300 text-xs font-medium transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar fila</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-red-950/50 border border-red-500/40 px-2.5 py-1 rounded-lg">
                  <span className="text-[11px] font-medium text-red-200">Limpar tudo?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClearAll(false);
                    }}
                    className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[11px] cursor-pointer"
                  >
                    Não
                  </button>
                </div>
              )
            )}
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="bg-[#13141f]/60 border border-dashed border-zinc-800 rounded-2xl p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-violet-400">
              <Bot className="w-6 h-6" />
            </div>
            <div className="max-w-sm mx-auto space-y-1">
              <h4 className="text-sm font-semibold text-white">Fila vazia</h4>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Clique em <strong className="text-zinc-200">Iniciar Bot</strong> acima ou adicione cortes pelo Editor para agendar publicações.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {queue.map((item, index) => {
              const isExpanded = expandedItemId === item.id;
              const isPosting = isProcessingManual === item.id || item.status === 'posting';
              const countdown = item.status === 'pending' ? getCountdownInfo(item.scheduledFor) : null;
              const publishedUrl = getPublishedUrl(item);

              return (
                <div
                  key={item.id}
                  className={`bg-[#13141f] border rounded-2xl p-4 space-y-3 transition-colors ${
                    item.status === 'posting'
                      ? 'border-violet-500/60'
                      : item.status === 'published'
                      ? 'border-emerald-500/30'
                      : item.status === 'failed'
                      ? 'border-red-500/35'
                      : 'border-zinc-800/90'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 font-semibold text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-white truncate">{item.cutTitle}</h4>
                        <p className="text-xs text-zinc-400 truncate mt-0.5">
                          {item.videoTitle} • <span className="font-mono">{item.startTime}–{item.endTime}</span> ({item.durationSeconds}s)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.status === 'pending' && countdown && (
                        <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-amber-500/10 border border-amber-500/30 text-amber-300 tabular-nums">
                          {countdown.digital} ({countdown.timeStr})
                        </span>
                      )}
                      {item.status === 'posting' && (
                        <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-violet-500/15 border border-violet-500/30 text-violet-300">
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          <span>Publicando...</span>
                        </span>
                      )}
                      {item.status === 'published' && (
                        <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Publicado</span>
                        </span>
                      )}
                      {item.status === 'failed' && (
                        <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-red-500/10 border border-red-500/30 text-red-300">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Falhou</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Platforms + Item Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-zinc-800/70 text-xs">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {item.platforms.map((p) => (
                        <span
                          key={p}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0b0c12] border border-zinc-800 text-[11px] text-zinc-300 capitalize"
                        >
                          {p === 'youtube' && <Youtube className="w-3 h-3 text-red-400" />}
                          {p === 'instagram' && <Instagram className="w-3 h-3 text-pink-400" />}
                          {p === 'tiktok' && <span className="text-cyan-400 font-bold text-[10px]">TT</span>}
                          {p === 'kwai' && <span className="text-orange-400 font-bold text-[10px]">KW</span>}
                          <span>{p}</span>
                        </span>
                      ))}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isExpanded ? 'Ocultar' : 'Detalhes'}</span>
                      </button>

                      {item.status === 'published' && publishedUrl && (
                        <a
                          href={publishedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Abrir vídeo</span>
                        </a>
                      )}

                      {item.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() => handlePostNow(item.id)}
                          disabled={isPosting}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          <span>{isPosting ? 'Enviando...' : 'Publicar agora'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label="Remover da fila"
                        title="Remover da fila"
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 text-zinc-400 hover:text-red-400 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Failure Recovery Box */}
                  {item.status === 'failed' && (
                    <div className="p-3 bg-red-950/25 border border-red-500/30 rounded-xl space-y-2.5 text-xs text-red-200">
                      <p className="text-zinc-200 leading-relaxed">
                        {item.error || 'Erro ao enviar para a rede social. Verifique sua conexão.'}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePostNow(item.id)}
                          disabled={Boolean(isPosting)}
                          className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Tentar novamente</span>
                        </button>

                        {onSwitchToDemoAndPost && (
                          <button
                            type="button"
                            onClick={() => onSwitchToDemoAndPost(item.id)}
                            disabled={Boolean(isPosting)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-medium text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Usar modo teste</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={onOpenApiModal}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-medium text-xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <Key className="w-3.5 h-3.5" />
                          <span>Configurar redes</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Expandable Caption & Logs */}
                  {isExpanded && (
                    <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-3 text-xs animate-fadeIn">
                      {item.status === 'published' && publishedUrl && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-800">
                          <span className="text-emerald-300 font-medium">
                            Publicado em {item.publishedAccounts?.[0]?.account || 'sua conta'}
                          </span>
                          <a
                            href={publishedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-violet-400 hover:text-violet-300 font-medium"
                          >
                            <span>Abrir publicação</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      )}

                      <div>
                        <span className="font-medium text-zinc-300 block mb-1">Legenda</span>
                        <p className="text-zinc-400 whitespace-pre-wrap leading-relaxed bg-[#13141f] p-2.5 rounded-lg border border-zinc-800">
                          {item.caption.youtube}
                          {'\n\n'}
                          {item.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}
                        </p>
                      </div>

                      {item.logs && item.logs.length > 0 && (
                        <div>
                          <span className="font-medium text-zinc-400 text-[11px] block mb-1">Histórico</span>
                          <div className="space-y-1 font-mono text-[11px] text-zinc-400 bg-black/50 p-2.5 rounded-lg border border-zinc-800">
                            {item.logs.map((log, lidx) => (
                              <div key={lidx}>{log}</div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
