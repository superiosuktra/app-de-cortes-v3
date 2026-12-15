import React, { useState, useEffect, useRef } from 'react';
import { Search, Flame, Play, Clock, Check, ArrowRight, RefreshCw, Bot, Link2 } from 'lucide-react';
import { TrendingVideo } from '../types';
import { CURATED_TRENDING_VIDEOS } from '../mockData';
import { fetchJson } from '../utils/api';

interface TrendingTabProps {
  onSelectVideo: (url: string) => void;
  onStartAutoBot?: (customNiche?: string) => Promise<void>;
  isAutoBotRunning?: boolean;
}

const NICHES = [
  { id: 'geral', label: 'Todos' },
  { id: 'financas', label: 'Finanças' },
  { id: 'neurociencia', label: 'Produtividade' },
  { id: 'truecrime', label: 'Casos Reais' },
  { id: 'ia_tech', label: 'IA & Tech' },
  { id: 'humor', label: 'Humor' },
];

export const TrendingTab: React.FC<TrendingTabProps> = ({
  onSelectVideo,
  onStartAutoBot,
  isAutoBotRunning,
}) => {
  const [selectedNiche, setSelectedNiche] = useState<string>('geral');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [videos, setVideos] = useState<TrendingVideo[]>(CURATED_TRENDING_VIDEOS);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [previewVideoId, setPreviewVideoId] = useState<string | null>(null);
  const hasMountedRef = useRef<boolean>(false);

  useEffect(() => {
    if (hasMountedRef.current) return;
    hasMountedRef.current = true;
    handleAutoExplore('geral');
  }, []);

  const handleAutoExplore = async (nicheId: string = selectedNiche) => {
    setIsLoading(true);
    try {
      const res = await fetchJson<any>('/api/trending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ niche: nicheId }),
      });
      const data = res.data;
      if (res.ok && data?.trending && Array.isArray(data.trending) && data.trending.length > 0) {
        setVideos(data.trending);
      }
    } catch (err) {
      console.error('Error fetching trending:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsLoading(true);
    try {
      const res = await fetchJson<any>('/api/trending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ niche: searchQuery.trim() }),
      });
      const data = res.data;
      if (res.ok && data?.trending && data.trending.length > 0) {
        setVideos(data.trending);
      }
    } catch (err) {
      console.error('Error searching:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2500);
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Compact Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-800/80">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Encontrar Vídeos
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Escolha um vídeo ou podcast em alta para detectar os melhores cortes automaticamente.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onStartAutoBot && (
            <button
              type="button"
              onClick={() => onStartAutoBot(selectedNiche)}
              disabled={isAutoBotRunning}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-100 font-medium text-xs transition disabled:opacity-50 cursor-pointer"
            >
              <Bot className={`w-4 h-4 text-violet-400 ${isAutoBotRunning ? 'animate-spin' : ''}`} />
              <span>{isAutoBotRunning ? 'Bot executando...' : 'Modo Automático'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleAutoExplore(selectedNiche)}
            disabled={isLoading}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'Atualizando...' : 'Atualizar'}</span>
          </button>
        </div>
      </div>

      {/* Neat Single Row: Niche Filter Chips + Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 scrollbar-none">
          {NICHES.map((niche) => (
            <button
              key={niche.id}
              type="button"
              onClick={() => {
                setSelectedNiche(niche.id);
                handleAutoExplore(niche.id);
              }}
              className={`whitespace-nowrap px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                selectedNiche === niche.id
                  ? 'bg-violet-600 text-white'
                  : 'bg-[#13141f] text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 border border-zinc-800'
              }`}
            >
              {niche.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleManualSearch} className="flex items-center gap-2 w-full lg:w-96 shrink-0">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar tema ou podcast..."
              aria-label="Buscar tema ou podcast"
              className="w-full pl-9 pr-3 py-2 bg-[#13141f] border border-zinc-800 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-violet-500 transition"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 hover:text-white font-medium text-xs transition disabled:opacity-50 cursor-pointer"
          >
            Buscar
          </button>
        </form>
      </div>

      {/* Video Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {videos.map((vid, idx) => {
          const isCopied = copiedUrl === vid.url;
          const isPreviewing = previewVideoId === vid.videoId;

          return (
            <article
              key={`${vid.videoId}-${idx}`}
              className="group flex flex-col bg-[#13141f] border border-zinc-800/90 hover:border-zinc-700 rounded-2xl overflow-hidden transition-colors"
            >
              {/* Thumbnail / Inline Preview */}
              <div className="relative aspect-video bg-black overflow-hidden">
                {isPreviewing ? (
                  <iframe
                    src={`https://www.youtube.com/embed/${vid.videoId}?autoplay=1&modestbranding=1`}
                    title={vid.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <>
                    <img
                      src={`https://img.youtube.com/vi/${vid.videoId}/hqdefault.jpg`}
                      alt={vid.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.dataset.triedFallback) {
                          target.dataset.triedFallback = 'true';
                          target.src = `https://img.youtube.com/vi/${vid.videoId}/0.jpg`;
                        } else {
                          target.src =
                            'data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%22480%22%20height%3D%22360%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%3E%3Crect%20width%3D%22100%25%22%20height%3D%22100%25%22%20fill%3D%22%23181824%22%2F%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20fill%3D%22%23a1a1aa%22%20font-size%3D%2216%22%20text-anchor%3D%22middle%22%20dy%3D%22.3em%22%3E%E2%96%B6%20V%C3%ADdeo%20em%20Alta%3C%2Ftext%3E%3C%2Fsvg%3E';
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />

                    <button
                      type="button"
                      onClick={() => setPreviewVideoId(vid.videoId)}
                      aria-label={`Assistir prévia de ${vid.title}`}
                      className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity bg-black/40 cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-lg">
                        <Play className="w-5 h-5 fill-white ml-0.5" />
                      </div>
                    </button>

                    {/* Calm Score Badge */}
                    <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-sm border border-zinc-700/70 flex items-center gap-1">
                      <Flame className="w-3 h-3 text-violet-400" />
                      <span className="text-[11px] font-semibold text-zinc-100 tabular-nums">
                        {vid.viralityScore}%
                      </span>
                    </div>

                    {/* Duration Badge */}
                    {vid.duration && (
                      <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-black/75 backdrop-blur-sm text-zinc-200 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-zinc-400" />
                        <span>{vid.duration}</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Card Body */}
              <div className="flex-1 p-4 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-violet-400 truncate">
                    {vid.channel}
                  </p>

                  <h3 className="text-sm font-semibold text-white line-clamp-2 leading-snug">
                    {vid.title}
                  </h3>

                  <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                    {vid.reason}
                  </p>

                  {vid.suggestedThemes && vid.suggestedThemes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {vid.suggestedThemes.slice(0, 3).map((theme, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-zinc-900 text-zinc-400 border border-zinc-800"
                        >
                          #{theme}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Focused Actions */}
                <div className="pt-3 border-t border-zinc-800/80 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectVideo(vid.url)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition cursor-pointer"
                  >
                    <span>Criar Cortes</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopyLink(vid.url)}
                    aria-label={isCopied ? 'Link copiado' : 'Copiar link do vídeo'}
                    title={isCopied ? 'Link copiado!' : 'Copiar link'}
                    className={`p-2 rounded-xl border text-xs transition cursor-pointer ${
                      isCopied
                        ? 'bg-emerald-950/50 border-emerald-500/50 text-emerald-300'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800'
                    }`}
                  >
                    {isCopied ? <Check className="w-4 h-4" /> : <Link2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};