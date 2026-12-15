import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Sparkles,
  Play,
  Clock,
  Flame,
  Check,
  Copy,
  Scissors,
  X,
  Download,
  CheckSquare,
  Square,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import { VideoInfo, ViralCut, AutoPostSettings, CutIntent, BatchRenderJob } from '../types';
import { fetchJson, authFetch, formatBackendErrorMessage } from '../utils/api';
import confetti from 'canvas-confetti';

interface AnalyzeTabProps {
  videoUrl: string;
  setVideoUrl: (url: string) => void;
  videoInfo: VideoInfo | null;
  setVideoInfo: (info: VideoInfo | null) => void;
  transcript: string;
  setTranscript: (text: string) => void;
  userPrompt: string;
  setUserPrompt: (prompt: string) => void;
  viralCuts: ViralCut[];
  setViralCuts: React.Dispatch<React.SetStateAction<ViralCut[]>>;
  onOpenCutInEditor: (cut: ViralCut) => void;
  autoPostSettings?: AutoPostSettings;
  onUpdateAutoPostSettings?: (newSettings: Partial<AutoPostSettings>) => void;
  onEnqueueCuts?: (cuts: ViralCut[]) => void;
  onEnqueueSingleCut?: (cut: ViralCut) => void;
  onNavigateToPublish?: () => void;
  queueCount?: number;
  onClearEditQueue?: () => void;
  onDeleteEditCut?: (cutId: string) => void;
}

const PRESET_VIDEOS = [
  {
    name: 'Os Sócios: Disciplina',
    url: 'https://www.youtube.com/watch?v=B57eOqeLVfc',
    prompt: 'focar em disciplina inabalável, foco contra distrações e rotina de alta performance',
  },
  {
    name: 'PrimoCast: Negócios',
    url: 'https://www.youtube.com/watch?v=2ZIpFytCSVc',
    prompt: 'focar em lições de riqueza, mentalidade e frases de alto impacto',
  },
  {
    name: 'Huberman: Foco Cerebral',
    url: 'https://www.youtube.com/watch?v=QmOF0crdyRU',
    prompt: 'focar em protocolos científicos rápidos de saúde e energia imediata',
  },
];

const CATEGORIES = [
  'Todos',
  'História',
  'Opinião',
  'Debate',
  'Polêmica',
  'Humor',
  'Educação',
  'Dica prática',
  'Reação',
  'Frase de impacto',
];

const INTENTS: { id: CutIntent; label: string }[] = [
  { id: 'viral_hook', label: 'Gancho' },
  { id: 'storytelling', label: 'História' },
  { id: 'controversy', label: 'Debate' },
  { id: 'comedy', label: 'Humor' },
  { id: 'educational', label: 'Educativo' },
  { id: 'motivational', label: 'Foco' },
];

const CUT_PRESETS = [5, 8, 12, 20, 30];

export const AnalyzeTab: React.FC<AnalyzeTabProps> = ({
  videoUrl,
  setVideoUrl,
  videoInfo,
  setVideoInfo,
  transcript,
  setTranscript,
  userPrompt,
  setUserPrompt,
  viralCuts,
  setViralCuts,
  onOpenCutInEditor,
  autoPostSettings,
  onEnqueueCuts,
  onNavigateToPublish,
  onDeleteEditCut,
}) => {
  const [cutsCount, setCutsCount] = useState<number>(8);
  const [customCutsInput, setCustomCutsInput] = useState<string>('8');
  const [cutIntent, setCutIntent] = useState<CutIntent>('viral_hook');
  const [isLoadingInfo, setIsLoadingInfo] = useState<boolean>(false);
  const [isLoadingTranscript, setIsLoadingTranscript] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [copiedCutId, setCopiedCutId] = useState<string | null>(null);
  const [transcriptNotice, setTranscriptNotice] = useState<string>('');
  const [queueNotice, setQueueNotice] = useState<{ count: number; message: string } | null>(null);

  // Selection, Details & Filtering State
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [expandedCutIds, setExpandedCutIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<'all' | 'selected' | 'rendered' | 'pending' | 'failed'>('all');
  const [sortBy, setSortBy] = useState<'time' | 'score' | 'duration'>('time');

  // Preview & Render Modal State (tracked by ID so modal stays live when render finishes)
  const [previewingCutId, setPreviewingCutId] = useState<string | null>(null);
  const [renderingCutIds, setRenderingCutIds] = useState<Set<string>>(new Set());

  // Batch Job State
  const [activeBatchJob, setActiveBatchJob] = useState<BatchRenderJob | null>(null);
  const [isPackagingZip, setIsPackagingZip] = useState<boolean>(false);
  const zipPollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const previewingCut = useMemo(
    () => (previewingCutId ? viralCuts.find((c) => c.id === previewingCutId) || null : null),
    [viralCuts, previewingCutId]
  );

  // Clear ZIP polling timer on unmount
  useEffect(() => {
    return () => {
      if (zipPollIntervalRef.current) {
        clearInterval(zipPollIntervalRef.current);
        zipPollIntervalRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    setCustomCutsInput(String(cutsCount));
  }, [cutsCount]);

  // Fetch video info
  const handleFetchVideoInfo = async (urlToFetch: string = videoUrl) => {
    if (!urlToFetch.trim()) return;
    setIsLoadingInfo(true);
    setStatusMessage('Carregando informações do vídeo...');
    try {
      const res = await fetchJson<any>('/api/video-info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToFetch }),
      });
      const data = res.data;
      if (res.ok && data) {
        setVideoInfo(data);
        setStatusMessage(`Vídeo carregado: ${data.title}`);
        if (!transcript) {
          handleFetchTranscript(urlToFetch);
        }
      } else {
        setStatusMessage(`Aviso: ${data?.error || res.error || 'Não foi possível carregar os dados do vídeo.'}`);
      }
    } catch {
      setStatusMessage('Erro ao conectar ao YouTube.');
    } finally {
      setIsLoadingInfo(false);
    }
  };

  // Fetch transcript
  const handleFetchTranscript = async (urlToFetch: string = videoUrl) => {
    if (!urlToFetch.trim()) return;
    setIsLoadingTranscript(true);
    setTranscriptNotice('');
    try {
      const res = await fetchJson<any>('/api/transcript', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToFetch }),
      });
      const data = res.data;
      if (res.ok && data?.transcript) {
        setTranscript(data.transcript);
        setStatusMessage(`Transcrição carregada (${data.count} falas).`);
      } else {
        setTranscriptNotice(
          data?.message ||
            res.error ||
            'Legendas automáticas indisponíveis; a IA distribuirá os cortes ao longo do vídeo.'
        );
      }
    } catch {
      setTranscriptNotice('Não foi possível obter a transcrição automática.');
    } finally {
      setIsLoadingTranscript(false);
    }
  };

  // Run AI Viral Cut Analysis
  const handleRunAnalysis = async () => {
    if (!videoUrl.trim()) {
      setStatusMessage('Insira o link de um vídeo do YouTube primeiro.');
      return;
    }

    const safeCount = Math.max(1, Math.min(30, cutsCount));
    setIsAnalyzing(true);
    setQueueNotice(null);
    setStatusMessage(`Analisando o vídeo para gerar ${safeCount} cortes...`);

    try {
      const res = await fetchJson<any>('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl,
          transcript,
          userPrompt,
          intent: cutIntent,
          videoTitle: videoInfo?.title,
          channelName: videoInfo?.author,
          cutsCount: safeCount,
        }),
      });

      const data = res.data;
      if (res.ok && data?.cuts && data.cuts.length > 0) {
        setViralCuts(data.cuts);
        setSelectedIds(new Set(data.cuts.map((c: ViralCut) => c.id)));
        setStatusMessage(`${data.cuts.length} cortes detectados com sucesso.`);

        if (autoPostSettings?.autoEnqueueOnGenerate && onEnqueueCuts) {
          onEnqueueCuts(data.cuts);
          setQueueNotice({
            count: data.cuts.length,
            message: `${data.cuts.length} cortes adicionados à fila de publicação.`,
          });
        }
      } else {
        setStatusMessage(`Erro na análise: ${data?.error || res.error || 'A IA não retornou cortes válidos.'}`);
      }
    } catch (err: any) {
      setStatusMessage(`Erro durante a análise: ${err.message}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Filter and Sort Cuts
  const filteredCuts = useMemo(() => {
    let list = [...viralCuts];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.hook.toLowerCase().includes(q) ||
          c.category?.toLowerCase().includes(q) ||
          c.hashtags.some((h) => h.toLowerCase().includes(q))
      );
    }

    if (selectedCategory !== 'Todos') {
      list = list.filter((c) => c.category?.toLowerCase() === selectedCategory.toLowerCase());
    }

    if (selectedStatusFilter === 'selected') {
      list = list.filter((c) => selectedIds.has(c.id));
    } else if (selectedStatusFilter === 'rendered') {
      list = list.filter((c) => c.renderStatus === 'completed');
    } else if (selectedStatusFilter === 'pending') {
      list = list.filter((c) => !c.renderStatus || c.renderStatus === 'pending');
    } else if (selectedStatusFilter === 'failed') {
      list = list.filter((c) => c.renderStatus === 'failed');
    }

    list.sort((a, b) => {
      if (sortBy === 'score') return b.viralityScore - a.viralityScore;
      if (sortBy === 'duration') return a.durationSeconds - b.durationSeconds;
      return a.startSeconds - b.startSeconds;
    });

    return list;
  }, [viralCuts, searchQuery, selectedCategory, selectedStatusFilter, sortBy, selectedIds]);

  const handleToggleSelect = (cutId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cutId)) next.delete(cutId);
      else next.add(cutId);
      return next;
    });
  };

  const handleToggleDetails = (cutId: string) => {
    setExpandedCutIds((prev) => {
      const next = new Set(prev);
      if (next.has(cutId)) next.delete(cutId);
      else next.add(cutId);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === viralCuts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(viralCuts.map((c) => c.id)));
    }
  };

  // Render Single Cut Directly (using functional state updater to prevent parallel race conditions)
  const handleRenderSingleCut = async (cut: ViralCut) => {
    setRenderingCutIds((prev) => new Set(prev).add(cut.id));
    try {
      const res = await authFetch(`/api/clips/${cut.id}/render`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl,
          startTime: cut.startTime,
          endTime: cut.endTime,
          format: cut.recommendedFormat || 'speaker_center',
          subtitleTheme: cut.subtitleTheme || 'none',
          title: cut.title,
          hook: cut.hook,
          framing: cut.framing,
          subtitles: cut.overlaySubtitlesSample,
          removeSilence: cut.removeSilence,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          formatBackendErrorMessage(errData.code, errData.error || `Erro HTTP ${res.status}`, errData.correlationId)
        );
      }

      const data = await res.json();
      setViralCuts((prev) =>
        prev.map((c) =>
          c.id === cut.id
            ? {
                ...c,
                renderStatus: 'completed',
                renderProgress: 100,
                renderError: undefined,
                previewUrl: data.previewUrl || `/api/clips/${cut.id}/preview`,
                downloadUrl: data.downloadUrl || `/api/clips/${cut.id}/download`,
                fileSize: data.fileSize,
              }
            : c
        )
      );
      setStatusMessage(`Corte "${cut.title.slice(0, 40)}" renderizado.`);
    } catch (err: any) {
      const errMsg = err?.message || 'Erro desconhecido';
      setStatusMessage(`Falha ao renderizar corte: ${errMsg}`);
      setViralCuts((prev) =>
        prev.map((c) =>
          c.id === cut.id
            ? {
                ...c,
                renderStatus: 'failed',
                renderError: errMsg,
              }
            : c
        )
      );
    } finally {
      setRenderingCutIds((prev) => {
        const next = new Set(prev);
        next.delete(cut.id);
        return next;
      });
    }
  };

  // Render Selected Cuts in Batch
  const handleRenderSelected = async () => {
    const targets = selectedIds.size > 0 ? viralCuts.filter((c) => selectedIds.has(c.id)) : viralCuts;
    if (targets.length === 0) {
      setStatusMessage('Selecione ao menos um corte para renderizar.');
      return;
    }

    try {
      const res = await authFetch('/api/batch/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cuts: targets,
          videoUrl,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.jobId) {
        setActiveBatchJob({
          id: data.jobId,
          type: 'render',
          status: 'rendering',
          progress: 5,
          currentStep: `Renderizando ${targets.length} cortes...`,
          totalItems: targets.length,
          completedItems: 0,
          failedItems: 0,
          itemIds: targets.map((c) => c.id),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      } else {
        throw new Error(
          formatBackendErrorMessage(data.code, data.error || 'Erro ao iniciar renderização em lote.', data.correlationId)
        );
      }
    } catch (err: any) {
      setStatusMessage(`Erro: ${err?.message || 'Falha ao iniciar renderização em lote.'}`);
    }
  };

  // Polling Batch Job Status (only keyed by id + status so interval does not tear down every 2s)
  const batchJobId = activeBatchJob?.id;
  const batchJobStatus = activeBatchJob?.status;

  useEffect(() => {
    if (
      !batchJobId ||
      !batchJobStatus ||
      batchJobStatus === 'completed' ||
      batchJobStatus === 'failed' ||
      batchJobStatus === 'cancelled'
    ) {
      return;
    }

    let stopped = false;
    const interval = setInterval(async () => {
      if (stopped) return;
      try {
        const res = await authFetch(`/api/batch/${batchJobId}`);
        if (res.ok) {
          const updated: BatchRenderJob = await res.json();
          setActiveBatchJob(updated);

          if (updated.status === 'completed') {
            stopped = true;
            clearInterval(interval);
            setViralCuts((prev) =>
              prev.map((c) => {
                if (!updated.itemIds.includes(c.id)) return c;
                const info = updated.clipData?.[c.id];
                if (info?.error) {
                  return {
                    ...c,
                    renderStatus: 'failed',
                    renderError: info.error,
                  };
                }
                return {
                  ...c,
                  renderStatus: 'completed',
                  renderError: undefined,
                  previewUrl: info?.previewUrl || `/api/clips/${c.id}/preview`,
                  downloadUrl: info?.downloadUrl || `/api/clips/${c.id}/download`,
                };
              })
            );
            confetti({ particleCount: 40, spread: 55, origin: { y: 0.65 } });
          } else if (updated.status === 'failed' || updated.status === 'cancelled') {
            stopped = true;
            clearInterval(interval);
            if (updated.error) {
              setStatusMessage(`Erro: ${updated.error}`);
            }
          }
        } else if (res.status === 404 || res.status === 401 || res.status === 403) {
          stopped = true;
          clearInterval(interval);
          const errData = await res.json().catch(() => ({}));
          const errMsg = formatBackendErrorMessage(errData.code, errData.error, errData.correlationId);
          setActiveBatchJob((prev) => (prev ? { ...prev, status: 'failed', error: errMsg } : null));
          setStatusMessage(`Erro: ${errMsg}`);
        }
      } catch {}
    }, 2000);

    return () => {
      stopped = true;
      clearInterval(interval);
    };
  }, [batchJobId, batchJobStatus]);

  // Smart ZIP Download: downloads selected cuts if any are checked, otherwise all
  const handleSmartZipDownload = async () => {
    const targets = selectedIds.size > 0 ? viralCuts.filter((c) => selectedIds.has(c.id)) : viralCuts;
    if (targets.length === 0) {
      setStatusMessage('Nenhum corte disponível para baixar.');
      return;
    }

    if (zipPollIntervalRef.current) {
      clearInterval(zipPollIntervalRef.current);
      zipPollIntervalRef.current = null;
    }

    setIsPackagingZip(true);
    setStatusMessage(`Preparando arquivo ZIP com ${targets.length} corte(s)...`);

    try {
      const res = await authFetch('/api/clips/bulk-download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cuts: targets,
          videoTitle: videoInfo?.title || 'cortes_virais',
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.jobId) {
        const zipJobId = data.jobId;
        zipPollIntervalRef.current = setInterval(async () => {
          try {
            const jobRes = await authFetch(`/api/batch/${zipJobId}`);
            if (jobRes.ok) {
              const jobData = await jobRes.json();
              if (jobData.status === 'completed') {
                if (zipPollIntervalRef.current) {
                  clearInterval(zipPollIntervalRef.current);
                  zipPollIntervalRef.current = null;
                }
                setIsPackagingZip(false);
                setStatusMessage('Pacote ZIP pronto. O download foi iniciado.');
                window.location.href = `/api/batch/${zipJobId}/download`;
              } else if (jobData.status === 'failed' || jobData.status === 'cancelled') {
                if (zipPollIntervalRef.current) {
                  clearInterval(zipPollIntervalRef.current);
                  zipPollIntervalRef.current = null;
                }
                setIsPackagingZip(false);
                setStatusMessage(
                  `Erro ao gerar ZIP: ${formatBackendErrorMessage(jobData.code, jobData.error, jobData.correlationId)}`
                );
              }
            } else {
              if (zipPollIntervalRef.current) {
                clearInterval(zipPollIntervalRef.current);
                zipPollIntervalRef.current = null;
              }
              setIsPackagingZip(false);
              const errData = await jobRes.json().catch(() => ({}));
              setStatusMessage(
                `Erro ao gerar ZIP: ${formatBackendErrorMessage(errData.code, errData.error, errData.correlationId)}`
              );
            }
          } catch (pollErr: any) {
            if (zipPollIntervalRef.current) {
              clearInterval(zipPollIntervalRef.current);
              zipPollIntervalRef.current = null;
            }
            setIsPackagingZip(false);
            setStatusMessage(`Erro ao verificar ZIP: ${pollErr?.message || 'Erro de rede'}`);
          }
        }, 1500);
      } else {
        throw new Error(
          formatBackendErrorMessage(data.code, data.error || 'Falha ao iniciar criação do ZIP.', data.correlationId)
        );
      }
    } catch (err: any) {
      setIsPackagingZip(false);
      setStatusMessage(`Erro ao gerar ZIP: ${err?.message || 'Falha ao criar ZIP.'}`);
    }
  };

  const handleCopyCaption = (cut: ViralCut) => {
    const textToCopy = `${cut.caption.youtube}\n\n${cut.hashtags.join(' ')}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedCutId(cut.id);
    setTimeout(() => setCopiedCutId(null), 2500);
  };

  const zipTargetCount = selectedIds.size > 0 ? selectedIds.size : viralCuts.length;

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Video Input & Analysis Config (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-white">Analisar Vídeo</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Cole o link do YouTube para a IA localizar os melhores trechos.
              </p>
            </div>

            {/* URL Input */}
            <div className="space-y-2">
              <label htmlFor="video-url-input" className="text-xs font-medium text-zinc-300 block">
                Link do YouTube
              </label>
              <div className="flex gap-2">
                <input
                  id="video-url-input"
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  onBlur={() => {
                    if (videoUrl.trim() && videoInfo?.videoUrl !== videoUrl.trim()) {
                      handleFetchVideoInfo();
                    }
                  }}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="flex-1 min-w-0 px-3 py-2 bg-[#0b0c12] border border-zinc-800 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition"
                />
                <button
                  type="button"
                  onClick={() => handleFetchVideoInfo()}
                  disabled={isLoadingInfo || !videoUrl.trim()}
                  className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {isLoadingInfo ? '...' : 'Carregar'}
                </button>
              </div>

              {/* Subtle example chips ONLY when URL is empty */}
              {!videoUrl.trim() && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-zinc-500">Exemplos:</span>
                  {PRESET_VIDEOS.map((preset, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setVideoUrl(preset.url);
                        setUserPrompt(preset.prompt);
                        handleFetchVideoInfo(preset.url);
                      }}
                      className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Video Metadata Preview */}
            {videoInfo && (
              <div className="flex gap-3 p-2.5 bg-[#0b0c12] border border-zinc-800 rounded-xl">
                <img
                  src={videoInfo.thumbnail}
                  alt={videoInfo.title}
                  className="w-20 h-14 object-cover rounded-lg border border-zinc-800 shrink-0"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.triedFallback) {
                      img.dataset.triedFallback = 'true';
                      img.src = `https://img.youtube.com/vi/${videoInfo.videoId}/0.jpg`;
                    }
                  }}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-medium text-violet-400 truncate">{videoInfo.author}</p>
                  <h4 className="text-xs font-semibold text-white line-clamp-2 leading-snug mt-0.5">
                    {videoInfo.title}
                  </h4>
                </div>
              </div>
            )}

            {/* Compact Segmented Selector for Cut Quantity (max 30) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-300">Quantidade de cortes</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={30}
                    aria-label="Quantidade exata de cortes"
                    value={customCutsInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomCutsInput(val);
                      const n = parseInt(val, 10);
                      if (!isNaN(n) && n >= 1) {
                        setCutsCount(Math.min(30, n));
                      }
                    }}
                    className="w-14 px-2 py-0.5 bg-[#0b0c12] border border-zinc-800 rounded-lg text-white font-semibold text-center text-xs tabular-nums"
                  />
                  <span className="text-[11px] text-zinc-500">máx. 30</span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1 p-1 bg-[#0b0c12] border border-zinc-800 rounded-xl">
                {CUT_PRESETS.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setCutsCount(num);
                      setCustomCutsInput(String(num));
                    }}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer tabular-nums ${
                      cutsCount === num
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Intent Pills */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-300 block">Estilo editorial</label>
              <div className="grid grid-cols-3 gap-1.5">
                {INTENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCutIntent(item.id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium transition border cursor-pointer ${
                      cutIntent === item.id
                        ? 'bg-violet-600/20 border-violet-500/60 text-violet-200'
                        : 'bg-[#0b0c12] hover:bg-zinc-800/70 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary Violet CTA */}
            <button
              type="button"
              onClick={handleRunAnalysis}
              disabled={isAnalyzing || !videoUrl.trim()}
              className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Detectando cortes...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Detectar Cortes</span>
                </>
              )}
            </button>

            {/* Status & Notices */}
            {(statusMessage || transcriptNotice || isLoadingTranscript) && (
              <div className="space-y-2 text-xs">
                {statusMessage && (
                  <div className="p-2.5 bg-[#0b0c12] border border-zinc-800 rounded-xl text-zinc-300">
                    {statusMessage}
                  </div>
                )}
                {isLoadingTranscript && (
                  <p className="text-[11px] text-zinc-400">Buscando legendas do vídeo...</p>
                )}
                {transcriptNotice && !isLoadingTranscript && (
                  <p className="text-[11px] text-zinc-500">{transcriptNotice}</p>
                )}
              </div>
            )}

            {queueNotice && (
              <div className="p-3 bg-emerald-950/30 border border-emerald-500/30 rounded-xl flex items-center justify-between gap-2 text-xs text-emerald-200">
                <span>{queueNotice.message}</span>
                {onNavigateToPublish && (
                  <button
                    type="button"
                    onClick={onNavigateToPublish}
                    className="text-emerald-300 hover:text-white underline font-medium shrink-0 cursor-pointer"
                  >
                    Ver fila
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Cuts List & Smart Batch Toolbar (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Toolbar */}
          <div className="p-4 bg-[#13141f] border border-zinc-800/90 rounded-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  disabled={viralCuts.length === 0}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 transition disabled:opacity-40 cursor-pointer"
                >
                  {selectedIds.size === viralCuts.length && viralCuts.length > 0 ? (
                    <CheckSquare className="w-4 h-4 text-violet-400" />
                  ) : (
                    <Square className="w-4 h-4 text-zinc-500" />
                  )}
                  <span>{selectedIds.size === viralCuts.length && viralCuts.length > 0 ? 'Desmarcar' : 'Selecionar todos'}</span>
                </button>

                <span className="text-xs text-zinc-400 tabular-nums">
                  {selectedIds.size > 0
                    ? `${selectedIds.size} de ${viralCuts.length} selecionados`
                    : `${viralCuts.length} ${viralCuts.length === 1 ? 'corte' : 'cortes'}`}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleRenderSelected}
                  disabled={viralCuts.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/80 text-zinc-100 text-xs font-medium transition disabled:opacity-40 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 text-violet-400" />
                  <span>Renderizar {selectedIds.size > 0 ? `(${selectedIds.size})` : 'Todos'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSmartZipDownload}
                  disabled={viralCuts.length === 0 || isPackagingZip}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-40 cursor-pointer"
                >
                  {isPackagingZip ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isPackagingZip
                      ? 'Gerando ZIP...'
                      : `Baixar ZIP (${zipTargetCount})`}
                  </span>
                </button>
              </div>
            </div>

            {/* Filter & Sort Row */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-3 border-t border-zinc-800/80">
              <div className="sm:col-span-5 relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrar cortes..."
                  aria-label="Filtrar cortes"
                  className="w-full pl-8 pr-3 py-1.5 bg-[#0b0c12] border border-zinc-800 rounded-lg text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500"
                />
              </div>

              <div className="sm:col-span-3">
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  aria-label="Filtrar por categoria"
                  className="w-full px-2.5 py-1.5 bg-[#0b0c12] border border-zinc-800 rounded-lg text-xs text-zinc-300"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'Todos' ? 'Todas categorias' : cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <select
                  value={selectedStatusFilter}
                  onChange={(e) => setSelectedStatusFilter(e.target.value as any)}
                  aria-label="Filtrar por status"
                  className="w-full px-2.5 py-1.5 bg-[#0b0c12] border border-zinc-800 rounded-lg text-xs text-zinc-300"
                >
                  <option value="all">Status: Todos</option>
                  <option value="selected">Marcados</option>
                  <option value="rendered">Prontos</option>
                  <option value="pending">Pendentes</option>
                  <option value="failed">Com erro</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Ordenar cortes"
                  className="w-full px-2.5 py-1.5 bg-[#0b0c12] border border-zinc-800 rounded-lg text-xs text-zinc-300"
                >
                  <option value="time">Ordem do vídeo</option>
                  <option value="score">Maior nota</option>
                  <option value="duration">Duração</option>
                </select>
              </div>
            </div>
          </div>

          {/* Active Batch Progress Banner */}
          {activeBatchJob && (
            <div className="p-4 bg-[#13141f] border border-violet-500/40 rounded-2xl space-y-2.5 animate-fadeIn">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-zinc-200">
                  <RefreshCw
                    className={`w-4 h-4 text-violet-400 ${
                      activeBatchJob.status === 'rendering' || activeBatchJob.status === 'queued' ? 'animate-spin' : ''
                    }`}
                  />
                  <span className="font-medium">{activeBatchJob.currentStep || 'Processando lote...'}</span>
                </div>
                <span className="font-mono font-semibold text-violet-300 tabular-nums">
                  {activeBatchJob.progress}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden">
                <div
                  className="h-full bg-violet-500 transition-all duration-300"
                  style={{ width: `${activeBatchJob.progress}%` }}
                />
              </div>
              {activeBatchJob.status === 'completed' && activeBatchJob.zipDownloadUrl && (
                <div className="flex justify-end pt-1">
                  <a
                    href={activeBatchJob.zipDownloadUrl}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar ZIP</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Empty State */}
          {viralCuts.length === 0 && !isAnalyzing && (
            <div className="bg-[#13141f]/60 border border-dashed border-zinc-800 rounded-2xl p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-400">
                <Scissors className="w-6 h-6 text-violet-400" />
              </div>
              <div className="max-w-sm mx-auto space-y-1">
                <h4 className="text-sm font-semibold text-white">Nenhum corte gerado ainda</h4>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Cole o link de um vídeo ao lado e clique em <strong className="text-zinc-200">Detectar Cortes</strong>.
                </p>
              </div>
            </div>
          )}

          {/* Loading Skeleton */}
          {isAnalyzing && (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="bg-[#13141f] border border-zinc-800 rounded-2xl p-5 space-y-3 animate-pulse"
                >
                  <div className="flex justify-between items-center">
                    <div className="h-4 w-52 bg-zinc-800 rounded" />
                    <div className="h-5 w-20 bg-zinc-800 rounded-full" />
                  </div>
                  <div className="h-3.5 w-full bg-zinc-800/70 rounded" />
                  <div className="h-3.5 w-2/3 bg-zinc-800/50 rounded" />
                </div>
              ))}
            </div>
          )}

          {/* Cuts Cards */}
          <div className="space-y-3">
            {filteredCuts.map((cut, index) => {
              const isSelected = selectedIds.has(cut.id);
              const isRendering = renderingCutIds.has(cut.id);
              const isRendered = cut.renderStatus === 'completed';
              const isFailed = cut.renderStatus === 'failed';
              const isCopied = copiedCutId === cut.id;
              const isExpanded = expandedCutIds.has(cut.id);

              return (
                <div
                  key={cut.id || index}
                  className={`bg-[#13141f] border rounded-2xl p-4 sm:p-5 transition-colors space-y-3.5 ${
                    isSelected ? 'border-violet-500/60' : 'border-zinc-800/90 hover:border-zinc-700'
                  }`}
                >
                  {/* Card Header: Checkbox + Title + Timecode + Score */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleSelect(cut.id)}
                        aria-label={isSelected ? `Desmarcar ${cut.title}` : `Selecionar ${cut.title}`}
                        className="mt-0.5 text-zinc-400 hover:text-violet-400 transition shrink-0 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-violet-400" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-600" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold text-white leading-snug">
                          {cut.title}
                        </h4>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-zinc-400">
                          <span className="inline-flex items-center gap-1 font-mono text-zinc-300">
                            <Clock className="w-3 h-3 text-zinc-500" />
                            {cut.startTime} – {cut.endTime} ({cut.durationSeconds}s)
                          </span>
                          <span className="inline-flex items-center gap-1 text-violet-300 font-semibold tabular-nums">
                            <Flame className="w-3 h-3 text-violet-400" />
                            {cut.viralityScore}%
                          </span>
                          {isRendered && (
                            <span className="px-1.5 py-0.25 rounded bg-emerald-500/15 text-emerald-300 font-medium">
                              Pronto
                            </span>
                          )}
                          {isRendering && (
                            <span className="px-1.5 py-0.25 rounded bg-violet-500/15 text-violet-300 font-medium">
                              Renderizando...
                            </span>
                          )}
                          {isFailed && (
                            <span className="px-1.5 py-0.25 rounded bg-red-500/15 text-red-300 font-medium">
                              Erro
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {onDeleteEditCut && (
                      <button
                        type="button"
                        onClick={() => onDeleteEditCut(cut.id)}
                        aria-label="Remover corte"
                        title="Remover corte"
                        className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-950/30 transition self-end sm:self-start cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Hook (concise) */}
                  <p className="text-xs text-zinc-300 bg-[#0b0c12] border border-zinc-800/80 rounded-xl px-3.5 py-2.5 leading-relaxed">
                    <span className="text-zinc-500 font-medium mr-1.5">Gancho:</span>
                    {cut.hook}
                  </p>

                  {/* Error details if failed */}
                  {isFailed && cut.renderError && (
                    <div className="flex items-start gap-2 text-xs text-red-300 bg-red-950/30 border border-red-500/30 rounded-xl px-3 py-2">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{cut.renderError}</span>
                    </div>
                  )}

                  {/* Collapsible Details (Payoff & Retention Analysis) */}
                  {isExpanded && (
                    <div className="space-y-2 pt-1 text-xs text-zinc-400 animate-fadeIn">
                      {cut.payoff && (
                        <div className="p-3 rounded-xl bg-[#0b0c12] border border-zinc-800/80">
                          <span className="text-[11px] font-semibold text-zinc-300 block mb-0.5">
                            Conclusão / Payoff
                          </span>
                          <p className="text-zinc-300 leading-relaxed">{cut.payoff}</p>
                        </div>
                      )}
                      {cut.viralityAnalysis && (
                        <div className="p-3 rounded-xl bg-[#0b0c12] border border-zinc-800/80">
                          <span className="text-[11px] font-semibold text-zinc-300 block mb-0.5">
                            Análise de retenção
                          </span>
                          <p className="text-zinc-400 leading-relaxed">{cut.viralityAnalysis}</p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Focused Actions Bar */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800/70">
                    <button
                      type="button"
                      onClick={() => onOpenCutInEditor(cut)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreviewingCutId(cut.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 text-zinc-300" />
                      <span>Prévia</span>
                    </button>

                    {isRendered ? (
                      <a
                        href={cut.downloadUrl || `/api/clips/${cut.id}/download`}
                        download
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar MP4</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRenderSingleCut(cut)}
                        disabled={isRendering}
                        aria-label="Renderizar este corte"
                        title="Renderizar MP4"
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition disabled:opacity-50 cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRendering ? 'animate-spin' : ''}`} />
                        <span>{isRendering ? 'Renderizando...' : 'Renderizar'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyCaption(cut)}
                      aria-label="Copiar legenda"
                      title={isCopied ? 'Legenda copiada' : 'Copiar legenda'}
                      className={`p-1.5 rounded-xl border text-xs transition cursor-pointer ${
                        isCopied
                          ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-300'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800'
                      }`}
                    >
                      {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleDetails(cut.id)}
                      className="ml-auto flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                    >
                      <span>{isExpanded ? 'Ocultar detalhes' : 'Ver detalhes'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Preview Modal */}
      {previewingCut && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Prévia: ${previewingCut.title}`}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
        >
          <div className="relative w-full max-w-md bg-[#13141f] border border-zinc-800 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-zinc-800">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-violet-400">Prévia do Corte</p>
                <h3 className="text-sm font-semibold text-white truncate mt-0.5">{previewingCut.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewingCutId(null)}
                aria-label="Fechar prévia"
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative aspect-[9/16] max-h-[460px] mx-auto rounded-xl overflow-hidden bg-black border border-zinc-800 flex items-center justify-center">
              {previewingCut.renderStatus === 'completed' || previewingCut.previewUrl ? (
                <video
                  src={previewingCut.previewUrl || `/api/clips/${previewingCut.id}/preview`}
                  controls
                  autoPlay
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="p-6 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-violet-600/15 border border-violet-500/30 text-violet-300 flex items-center justify-center mx-auto">
                    <Scissors className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-white">Corte ainda não renderizado</h4>
                    <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                      Renderize este corte para gerar o arquivo MP4 vertical 9:16.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={renderingCutIds.has(previewingCut.id)}
                    onClick={() => handleRenderSingleCut(previewingCut)}
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-semibold text-xs transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {renderingCutIds.has(previewingCut.id) && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{renderingCutIds.has(previewingCut.id) ? 'Renderizando...' : 'Renderizar Agora'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-zinc-400 font-mono">
                {previewingCut.startTime} – {previewingCut.endTime} ({previewingCut.durationSeconds}s)
              </span>

              <div className="flex items-center gap-2">
                {previewingCut.renderStatus === 'completed' && (
                  <a
                    href={previewingCut.downloadUrl || `/api/clips/${previewingCut.id}/download`}
                    download
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar MP4</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onOpenCutInEditor(previewingCut);
                    setPreviewingCutId(null);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Abrir no Editor
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
