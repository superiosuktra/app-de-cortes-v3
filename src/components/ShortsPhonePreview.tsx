import React, { useState, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  Heart,
  MessageCircle,
  Share2,
  Disc3,
  Sparkles,
  Layout,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Bookmark,
  Send,
  MoreVertical,
  MoreHorizontal,
  Search,
  Music2,
  Camera,
  Film,
  Image as ImageIcon,
  Type,
} from 'lucide-react';
import { VideoFormat, SubtitleTheme, SocialPlatform } from '../types';

interface ShortsPhonePreviewProps {
  videoId?: string;
  videoUrl?: string;
  videoSrc?: string;
  thumbnailUrl?: string;
  startSeconds: number;
  endSeconds: number;
  format: VideoFormat;
  subtitleTheme?: SubtitleTheme;
  showSubtitles?: boolean;
  activeSpeaker?: string;
  overlayTitle?: string;
  partBadge?: string;
  hook?: string;
  subtitles?: string[];
  teaserOffsetSec?: number;
  teaserDurationSec?: number;
  teaserText?: string;
  retentionStrategyOption?: 1 | 2 | 3;
  initialPlatform?: SocialPlatform;
  onPlatformChange?: (platform: SocialPlatform) => void;
  channelName?: string;
  speaker1X?: number;
  speaker1Y?: number;
  speaker2X?: number;
  speaker2Y?: number;
  zoom?: number;
}

const RELIABLE_FALLBACK_VIDEO_ID = 'B57eOqeLVfc';

function normalizeCleanSubtitleChunks(rawList?: string[], fallbackHook?: string): string[] {
  const source = rawList && rawList.length > 0 ? rawList : [fallbackHook || 'PRESTE ATENÇÃO'];
  const allWords = source
    .join(' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/["'«»“”„]/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const chunks: string[] = [];
  let i = 0;
  while (i < allWords.length && chunks.length < 18) {
    const w1 = allWords[i].toUpperCase();
    const w2 = allWords[i + 1]?.toUpperCase() || '';
    const w3 = allWords[i + 2]?.toUpperCase() || '';
    if (w2 && w3 && (w1 + ' ' + w2 + ' ' + w3).length <= 15) {
      chunks.push(`${w1} ${w2} ${w3}`);
      i += 3;
    } else if (w2 && (w1 + ' ' + w2).length <= 16) {
      chunks.push(`${w1} ${w2}`);
      i += 2;
    } else {
      chunks.push(w1.slice(0, 16));
      i += 1;
    }
  }
  return chunks.length > 0 ? chunks : ['OLHA ISSO', 'PRESTE ATENÇÃO'];
}

export const ShortsPhonePreview: React.FC<ShortsPhonePreviewProps> = ({
  videoId,
  videoUrl,
  videoSrc,
  thumbnailUrl,
  startSeconds,
  endSeconds,
  format,
  subtitleTheme = 'clean',
  showSubtitles = false,
  activeSpeaker,
  overlayTitle = '',
  partBadge,
  hook,
  subtitles = ['ARMA PODEROSA', 'SEJA COMPETITIVO', 'NUNCA ACOMODE'],
  teaserOffsetSec = 24,
  teaserDurationSec = 4,
  teaserText = 'SER COMPETITIVO É UMA ARMA',
  initialPlatform = 'youtube',
  onPlatformChange,
  channelName = 'cortes_virais',
  speaker1X = 38,
  speaker1Y = 30,
  speaker2X = 62,
  speaker2Y = 30,
  zoom = 1.0,
}) => {
  const [platform, setPlatform] = useState<SocialPlatform>(initialPlatform);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [isSubtitleVisible, setIsSubtitleVisible] = useState<boolean>(showSubtitles);
  const [activeWordIndex, setActiveWordIndex] = useState<number>(0);
  const [isLiked, setIsLiked] = useState<boolean>(false);
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [previewMode, setPreviewMode] = useState<'embed' | 'poster'>('embed');
  const [showSafeZones, setShowSafeZones] = useState<boolean>(false);
  const [activeDynamicCam, setActiveDynamicCam] = useState<1 | 2>(2);
  const [isPlayingColdOpen, setIsPlayingColdOpen] = useState<boolean>(false);
  const duration = Math.max(1, endSeconds - startSeconds);

  // Sync subtitle visibility whenever showSubtitles prop changes (e.g. picking a theme in EditorTab)
  useEffect(() => {
    setIsSubtitleVisible(showSubtitles);
  }, [showSubtitles]);

  const cleanSubtitles = React.useMemo(
    () => normalizeCleanSubtitleChunks(subtitles, hook),
    [subtitles, hook]
  );

  const cleanTeaserChunks = React.useMemo(
    () => normalizeCleanSubtitleChunks([teaserText], hook),
    [teaserText, hook]
  );

  const resolvedPartBadge = React.useMemo(() => {
    if (partBadge) return partBadge.toUpperCase();
    const match = overlayTitle?.match(/PARTE\s*\d+(?:\s*-\s*FINAL)?/i);
    return match ? match[0].toUpperCase() : '';
  }, [partBadge, overlayTitle]);

  useEffect(() => {
    if (initialPlatform) {
      setPlatform(initialPlatform);
    }
  }, [initialPlatform]);

  // Automatic camera switcher for dynamic_reframe
  useEffect(() => {
    if (format !== 'dynamic_reframe') return;
    const camInterval = setInterval(() => {
      setActiveDynamicCam((prev) => (prev === 1 ? 2 : 1));
    }, 4500);
    return () => clearInterval(camInterval);
  }, [format]);

  // 4-second impact hook preview timer
  useEffect(() => {
    if (!isPlayingColdOpen) return;
    const timer = setTimeout(() => {
      setIsPlayingColdOpen(false);
    }, (teaserDurationSec || 4) * 1000);
    return () => clearTimeout(timer);
  }, [isPlayingColdOpen, teaserDurationSec]);

  // Stop the 950ms subtitle animation interval when subtitles are hidden or theme is 'none'
  useEffect(() => {
    if (!isSubtitleVisible || subtitleTheme === 'none') return;
    const activeList = isPlayingColdOpen ? cleanTeaserChunks : cleanSubtitles;
    if (!activeList || activeList.length === 0) return;
    const interval = setInterval(() => {
      setActiveWordIndex((prev) => (prev + 1) % activeList.length);
    }, 950);
    return () => clearInterval(interval);
  }, [isSubtitleVisible, subtitleTheme, cleanSubtitles, cleanTeaserChunks, isPlayingColdOpen]);

  const handleSetPlatform = (p: SocialPlatform) => {
    setPlatform(p);
    onPlatformChange?.(p);
  };

  let safeVideoId = videoId;
  if (!safeVideoId || safeVideoId === 'y7G5J2_7c5w' || safeVideoId === 'b5m4yBkJw58') {
    const match = videoUrl?.match(/(?:v=|\/v\/|embed\/|youtu\.be\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    safeVideoId = match?.[1] || RELIABLE_FALLBACK_VIDEO_ID;
  }

  const fallbackThumb =
    thumbnailUrl || `https://img.youtube.com/vi/${safeVideoId}/maxresdefault.jpg`;

  const effectiveStartSeconds = isPlayingColdOpen
    ? Math.min(endSeconds - 4, startSeconds + Math.max(8, teaserOffsetSec))
    : startSeconds;
  const effectiveEndSeconds = isPlayingColdOpen
    ? Math.min(endSeconds, effectiveStartSeconds + (teaserDurationSec || 4))
    : endSeconds;

  const primaryEmbedUrl = `https://www.youtube-nocookie.com/embed/${safeVideoId}?autoplay=1&mute=${
    isMuted ? '1' : '0'
  }&start=${effectiveStartSeconds}&end=${effectiveEndSeconds}&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1`;

  const mutedEmbedUrl = `https://www.youtube-nocookie.com/embed/${safeVideoId}?autoplay=1&mute=1&start=${effectiveStartSeconds}&end=${effectiveEndSeconds}&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1`;

  const getSmartCropIframeStyle = (
    focusX: number = 50,
    focusY: number = 30,
    zoomLevel: number = 1.0
  ): React.CSSProperties => {
    const clampedX = Math.max(18, Math.min(82, focusX));
    const clampedY = Math.max(20, Math.min(80, focusY));
    const safeZoom = Math.max(1.0, Math.min(1.25, zoomLevel));
    const heightPercent = Math.round(101 * safeZoom);
    // Respect vertical framing gently when zoomed in
    const maxOffsetY = (safeZoom - 1) * 28;
    const normalizedOffsetY = ((clampedY - 50) / 30) * maxOffsetY;
    const translateY = Math.max(42, Math.min(58, 50 + normalizedOffsetY));

    return {
      position: 'absolute',
      top: '50%',
      left: '50%',
      height: `${heightPercent}%`,
      width: 'auto',
      aspectRatio: '16 / 9',
      maxWidth: 'none',
      transform: `translate(-${clampedX}%, -${translateY}%)`,
      pointerEvents: 'none',
    };
  };

  const stats = {
    youtube: { likes: '184 mil', comments: '2.418' },
    tiktok: { likes: '428.5K', comments: '3,892', bookmarks: '78.4K', shares: '15.2K' },
    instagram: { likes: '92,4 mil', comments: '1.294', shares: '19,3 mil' },
    kwai: { likes: '349.2K', comments: '1,830', shares: '24.1K' },
  };

  const activeChunkList = isPlayingColdOpen ? cleanTeaserChunks : cleanSubtitles;
  const currentChunkText = activeChunkList[activeWordIndex % activeChunkList.length] || 'OLHA ISSO';
  const chunkWords = currentChunkText.split(' ');
  const firstWords = chunkWords.length > 1 ? chunkWords.slice(0, -1).join(' ') + ' ' : '';
  const highlightedWord = chunkWords[chunkWords.length - 1] || currentChunkText;

  return (
    <div className="relative flex flex-col items-center select-none animate-fadeIn">
      {/* Platform Selector */}
      <div className="mb-3 flex items-center gap-1 p-1 bg-[#13141f] border border-zinc-800 rounded-xl">
        {[
          { id: 'youtube' as const, label: 'Shorts' },
          { id: 'tiktok' as const, label: 'TikTok' },
          { id: 'instagram' as const, label: 'Reels' },
          { id: 'kwai' as const, label: 'Kwai' },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => handleSetPlatform(p.id)}
            className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
              platform === p.id
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Smartphone Chassis */}
      <div className="relative w-[290px] sm:w-[310px] h-[585px] sm:h-[620px] bg-[#090a0f] rounded-[42px] p-2.5 shadow-2xl border-[5px] border-zinc-800 ring-1 ring-white/10 overflow-hidden">
        {/* Notch */}
        <div className="absolute top-3.5 left-1/2 -translate-x-1/2 w-24 h-4 bg-black rounded-full z-40 flex items-center justify-between px-2.5">
          <div className="w-2 h-2 rounded-full bg-zinc-900 border border-zinc-700/60" />
          <div className="w-1.5 h-1.5 rounded-full bg-zinc-800" />
        </div>

        {/* 9:16 Screen */}
        <div className="relative w-full h-full rounded-[34px] overflow-hidden bg-black flex flex-col items-center justify-center">
          {/* Safe Zone Guides */}
          {showSafeZones && (
            <div className="absolute inset-0 z-40 pointer-events-none">
              <div className="absolute top-14 bottom-24 left-3 right-14 border-2 border-dashed border-emerald-400/70 rounded-xl flex flex-col justify-between p-2">
                <span className="px-1.5 py-0.5 rounded bg-emerald-950/90 text-emerald-300 text-[9px] font-mono w-fit">
                  Zona Segura • Câm 1: {speaker1X}% | Câm 2: {speaker2X}%
                </span>
                {activeSpeaker && (
                  <span className="px-1.5 py-0.5 rounded bg-black/80 text-zinc-300 text-[9px] font-mono w-fit">
                    Voz: {activeSpeaker}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Platform Top Headers */}
          {platform === 'youtube' && (
            <div className="absolute top-10 left-3 right-3 z-30 flex items-center justify-between text-white pointer-events-none drop-shadow">
              <div className="flex items-center gap-1.5">
                <span className="w-4 h-4 rounded bg-red-600 flex items-center justify-center text-[9px] font-black">
                  ▶
                </span>
                <span className="font-bold text-xs">Shorts</span>
                {resolvedPartBadge && (
                  <span className="ml-1 px-1.5 py-0.5 rounded bg-black/65 border border-white/15 text-[9px] font-semibold text-amber-300">
                    {resolvedPartBadge}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <Search className="w-4 h-4" />
                <MoreVertical className="w-4 h-4" />
              </div>
            </div>
          )}

          {platform === 'tiktok' && (
            <div className="absolute top-10 left-4 right-4 z-30 flex items-center justify-between text-white pointer-events-none drop-shadow">
              {resolvedPartBadge ? (
                <span className="px-1.5 py-0.5 rounded bg-black/65 border border-white/15 text-[8px] font-semibold text-amber-300">
                  {resolvedPartBadge}
                </span>
              ) : (
                <div className="w-4" />
              )}
              <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="text-zinc-400">Seguindo</span>
                <div className="relative">
                  <span className="text-white font-bold">Para Você</span>
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-0.5 bg-white rounded-full" />
                </div>
              </div>
              <Search className="w-4 h-4" />
            </div>
          )}

          {platform === 'instagram' && (
            <div className="absolute top-10 left-4 right-4 z-30 flex items-center justify-between text-white pointer-events-none drop-shadow">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold">Reels</span>
                {resolvedPartBadge && (
                  <span className="px-1.5 py-0.5 rounded bg-black/65 border border-white/15 text-[9px] font-semibold text-amber-300">
                    {resolvedPartBadge}
                  </span>
                )}
              </div>
              <Camera className="w-4 h-4" />
            </div>
          )}

          {platform === 'kwai' && (
            <div className="absolute top-10 left-4 right-4 z-30 flex items-center justify-between text-white pointer-events-none drop-shadow">
              <div className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-md bg-orange-500 flex items-center justify-center text-[10px] font-bold">
                  K
                </span>
                <span className="font-bold text-xs">Kwai</span>
              </div>
              <span className="text-xs font-bold text-amber-300">Para Você</span>
              <Search className="w-4 h-4" />
            </div>
          )}

          {/* Impact Hook Indicator Pill */}
          {isPlayingColdOpen && (
            <div className="absolute top-18 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-black text-[10px] font-bold shadow">
                Prévia de impacto (4s)
              </span>
            </div>
          )}

          {/* VIDEO LAYER */}
          {videoSrc ? (
            <div className="relative z-10 w-full h-full overflow-hidden bg-black flex flex-col items-center justify-center">
              <video
                key={videoSrc}
                src={videoSrc}
                autoPlay
                loop
                controls
                muted={isMuted}
                playsInline
                preload="metadata"
                className="w-full h-full object-contain bg-black"
              />
              <div className="absolute top-12 left-3 z-30 pointer-events-none">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/90 text-black text-[9px] font-bold">
                  Vídeo Renderizado
                </span>
              </div>
            </div>
          ) : previewMode === 'embed' ? (
            <>
              {format === 'vertical_blur' && (
                <div className="absolute inset-0 z-0 overflow-hidden">
                  <iframe
                    src={mutedEmbedUrl}
                    title="Background Blur"
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={getSmartCropIframeStyle(50, 30, 1.15)}
                    className="filter blur-xl opacity-55"
                    allow="autoplay; encrypted-media"
                  />
                </div>
              )}

              {format === 'split_screen' ? (
                <div className="relative z-10 w-full h-full flex flex-col">
                  {/* Top: Speaker 2 using speaker2X & speaker2Y */}
                  <div className="relative w-full h-1/2 overflow-hidden bg-black">
                    <iframe
                      src={primaryEmbedUrl}
                      title="Câmera 2 (Topo)"
                      referrerPolicy="strict-origin-when-cross-origin"
                      style={getSmartCropIframeStyle(speaker2X, speaker2Y, zoom)}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    />
                  </div>

                  <div className="relative w-full h-[2px] bg-black/90 z-20" />

                  {/* Bottom: Speaker 1 using speaker1X & speaker1Y */}
                  <div className="relative w-full h-1/2 overflow-hidden bg-black">
                    <iframe
                      src={mutedEmbedUrl}
                      title="Câmera 1 (Base)"
                      referrerPolicy="strict-origin-when-cross-origin"
                      style={getSmartCropIframeStyle(speaker1X, speaker1Y, zoom)}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    />
                  </div>
                </div>
              ) : format === 'dynamic_reframe' ? (
                <div className="relative z-10 w-full h-full overflow-hidden bg-black">
                  <iframe
                    src={primaryEmbedUrl}
                    title="Auto-Reframe Dinâmico"
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={{
                      ...getSmartCropIframeStyle(
                        activeDynamicCam === 2 ? speaker2X : speaker1X,
                        activeDynamicCam === 2 ? speaker2Y : speaker1Y,
                        zoom
                      ),
                      transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  />
                </div>
              ) : format === 'speaker_left' ? (
                <div className="relative z-10 w-full h-full overflow-hidden bg-black">
                  <iframe
                    src={primaryEmbedUrl}
                    title="Câmera 1"
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={getSmartCropIframeStyle(speaker1X, speaker1Y, zoom)}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  />
                </div>
              ) : format === 'speaker_right' ? (
                <div className="relative z-10 w-full h-full overflow-hidden bg-black">
                  <iframe
                    src={primaryEmbedUrl}
                    title="Câmera 2"
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={getSmartCropIframeStyle(speaker2X, speaker2Y, zoom)}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  />
                </div>
              ) : format === 'vertical_crop' || format === 'speaker_center' ? (
                <div className="relative z-10 w-full h-full overflow-hidden bg-black">
                  <iframe
                    src={primaryEmbedUrl}
                    title="Enquadramento Central 9:16"
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={getSmartCropIframeStyle(50, speaker1Y, zoom)}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  />
                </div>
              ) : (
                <div
                  className={`relative z-10 w-full overflow-hidden ${
                    format === 'square' ? 'aspect-square' : 'aspect-video'
                  }`}
                >
                  <iframe
                    src={primaryEmbedUrl}
                    title="Prévia do Vídeo"
                    referrerPolicy="strict-origin-when-cross-origin"
                    style={
                      format === 'square'
                        ? getSmartCropIframeStyle(50, 50, 1.05)
                        : { width: '100%', height: '100%' }
                    }
                    className="w-full h-full object-cover"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
              )}
            </>
          ) : (
            <div className="relative z-10 w-full h-full overflow-hidden bg-zinc-950 flex items-center justify-center">
              <img
                src={fallbackThumb}
                alt="Prévia em imagem"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/50 pointer-events-none" />
            </div>
          )}

          {/* SUBTITLES OVERLAY */}
          {isSubtitleVisible && subtitleTheme !== 'none' && activeChunkList.length > 0 && (
            <div
              className={`absolute left-4 right-14 z-30 pointer-events-none text-center flex items-center justify-center ${
                format === 'split_screen' ? 'top-1/2 -translate-y-1/2' : 'bottom-20'
              }`}
            >
              <div
                className={`px-3 py-1 rounded-xl ${
                  subtitleTheme === 'minimalist'
                    ? 'bg-transparent max-w-[230px]'
                    : subtitleTheme === 'submagic'
                    ? 'bg-black/80 border border-sky-400/40 max-w-[215px]'
                    : 'bg-black/65 backdrop-blur-sm max-w-[210px] border border-white/10'
                } mx-auto`}
              >
                <p
                  className={`font-bold text-xs sm:text-sm uppercase leading-tight text-white ${
                    subtitleTheme === 'minimalist' ? 'tracking-wider font-medium normal-case drop-shadow' : ''
                  }`}
                >
                  <span>{firstWords}</span>
                  <span
                    className={
                      isPlayingColdOpen
                        ? 'text-amber-300'
                        : subtitleTheme === 'beast'
                        ? 'text-emerald-400'
                        : subtitleTheme === 'cyberpunk'
                        ? 'text-cyan-300'
                        : subtitleTheme === 'hormozi'
                        ? 'text-yellow-300'
                        : subtitleTheme === 'submagic'
                        ? 'text-sky-300 font-black'
                        : subtitleTheme === 'minimalist'
                        ? 'text-white underline decoration-violet-400'
                        : 'text-white'
                    }
                  >
                    {highlightedWord}
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* PLATFORM HUD OVERLAYS (calm, no continuous spin/pulse noise) */}
          {platform === 'youtube' && (
            <>
              <div className="absolute right-2.5 bottom-16 z-30 flex flex-col items-center gap-3 text-white">
                <button
                  type="button"
                  onClick={() => setIsLiked(!isLiked)}
                  aria-label="Curtir"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <div className={`p-2 rounded-full ${isLiked ? 'bg-red-600' : 'bg-black/50'}`}>
                    <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-white' : ''}`} />
                  </div>
                  <span className="text-[10px] font-semibold drop-shadow">{stats.youtube.likes}</span>
                </button>
                <div className="p-2 rounded-full bg-black/50">
                  <ThumbsDown className="w-4 h-4" />
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <div className="p-2 rounded-full bg-black/50">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold drop-shadow">{stats.youtube.comments}</span>
                </div>
                <div className="p-2 rounded-full bg-black/50">
                  <Share2 className="w-4 h-4" />
                </div>
                <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center">
                  <Disc3 className="w-4 h-4 text-zinc-200" />
                </div>
              </div>

              <div className="absolute left-3 right-14 bottom-4 z-30 text-white pointer-events-none">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-6 h-6 rounded-full bg-red-600 flex items-center justify-center font-bold text-[11px]">
                    {channelName[0]?.toUpperCase() || 'C'}
                  </div>
                  <span className="text-xs font-semibold truncate">@{channelName}</span>
                  <button
                    type="button"
                    onClick={() => setIsSubscribed(!isSubscribed)}
                    className={`pointer-events-auto px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer ${
                      isSubscribed ? 'bg-zinc-800 text-zinc-300' : 'bg-white text-black'
                    }`}
                  >
                    {isSubscribed ? 'Inscrito' : 'Inscrever-se'}
                  </button>
                </div>
                <p className="text-[11px] text-zinc-100 line-clamp-2 leading-tight drop-shadow">
                  {hook || overlayTitle || 'Assista até o final #Shorts'}
                </p>
              </div>

              <div className="absolute bottom-0 left-0 right-0 h-1 bg-zinc-800/80 z-30">
                <div className="h-full bg-red-600 w-3/4" />
              </div>
            </>
          )}

          {platform === 'tiktok' && (
            <>
              <div className="absolute right-2.5 bottom-14 z-30 flex flex-col items-center gap-3 text-white">
                <button
                  type="button"
                  onClick={() => setIsLiked(!isLiked)}
                  aria-label="Curtir"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <div className="p-2 rounded-full bg-black/40">
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-pink-500 text-pink-500' : 'text-white'}`} />
                  </div>
                  <span className="text-[10px] font-semibold">{stats.tiktok.likes}</span>
                </button>
                <div className="flex flex-col items-center gap-0.5">
                  <div className="p-2 rounded-full bg-black/40">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold">{stats.tiktok.comments}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBookmarked(!isBookmarked)}
                  aria-label="Salvar"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <div className="p-2 rounded-full bg-black/40">
                    <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-yellow-400 text-yellow-400' : 'text-white'}`} />
                  </div>
                  <span className="text-[10px] font-semibold">{stats.tiktok.bookmarks}</span>
                </button>
                <div className="p-2 rounded-full bg-black/40">
                  <Share2 className="w-4 h-4" />
                </div>
                <div className="w-7 h-7 rounded-full bg-zinc-900 border border-zinc-700 flex items-center justify-center">
                  <Disc3 className="w-4 h-4" />
                </div>
              </div>

              <div className="absolute left-3 right-14 bottom-4 z-30 text-white pointer-events-none">
                <span className="text-xs font-bold block mb-0.5">@{channelName}</span>
                <p className="text-[11px] text-zinc-100 line-clamp-2 leading-tight">
                  {hook || overlayTitle || '#fyp #viral'}
                </p>
                <div className="flex items-center gap-1 mt-1 text-[10px] text-zinc-300">
                  <Music2 className="w-3 h-3" />
                  <span className="truncate">som original - @{channelName}</span>
                </div>
              </div>

              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/20 z-30">
                <div className="h-full bg-white w-2/3" />
              </div>
            </>
          )}

          {platform === 'instagram' && (
            <>
              <div className="absolute right-2.5 bottom-14 z-30 flex flex-col items-center gap-3 text-white">
                <button
                  type="button"
                  onClick={() => setIsLiked(!isLiked)}
                  aria-label="Curtir"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <div className="p-2 rounded-full bg-black/35">
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-red-500 text-red-500' : 'text-white'}`} />
                  </div>
                  <span className="text-[10px] font-semibold">{stats.instagram.likes}</span>
                </button>
                <div className="flex flex-col items-center gap-0.5">
                  <div className="p-2 rounded-full bg-black/35">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold">{stats.instagram.comments}</span>
                </div>
                <div className="p-2 rounded-full bg-black/35">
                  <Send className="w-4 h-4 -rotate-12" />
                </div>
                <div className="p-2 rounded-full bg-black/35">
                  <MoreHorizontal className="w-4 h-4" />
                </div>
              </div>

              <div className="absolute left-3 right-14 bottom-4 z-30 text-white pointer-events-none">
                <span className="text-xs font-semibold block mb-0.5">@{channelName}</span>
                <p className="text-[11px] text-zinc-100 line-clamp-2 leading-tight">
                  {hook || overlayTitle || 'Compartilhe com quem precisa ouvir isso.'}
                </p>
              </div>

              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/20 z-30">
                <div className="h-full bg-white w-3/5" />
              </div>
            </>
          )}

          {platform === 'kwai' && (
            <>
              <div className="absolute right-2.5 bottom-14 z-30 flex flex-col items-center gap-3 text-white">
                <button
                  type="button"
                  onClick={() => setIsLiked(!isLiked)}
                  aria-label="Curtir"
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                >
                  <div className="p-2 rounded-full bg-black/40">
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-orange-500 text-orange-500' : 'text-white'}`} />
                  </div>
                  <span className="text-[10px] font-semibold">{stats.kwai.likes}</span>
                </button>
                <div className="flex flex-col items-center gap-0.5">
                  <div className="p-2 rounded-full bg-black/40">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold">{stats.kwai.comments}</span>
                </div>
                <div className="p-2 rounded-full bg-black/40">
                  <Share2 className="w-4 h-4" />
                </div>
              </div>

              <div className="absolute left-3 right-14 bottom-4 z-30 text-white pointer-events-none">
                <span className="text-xs font-bold block mb-0.5 text-amber-300">@{channelName}</span>
                <p className="text-[11px] text-zinc-100 line-clamp-2 leading-tight">
                  {hook || overlayTitle || '#Kwai #Cortes'}
                </p>
              </div>

              <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/20 z-30">
                <div className="h-full bg-orange-500 w-2/3" />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Simplified Bottom Player Controls (NO duplicate framing adjuster!) */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 p-1.5 bg-[#13141f] border border-zinc-800 rounded-xl max-w-sm">
        <button
          type="button"
          onClick={() => setIsMuted(!isMuted)}
          aria-label={isMuted ? 'Ativar áudio' : 'Mutar áudio'}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs font-medium transition cursor-pointer"
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5 text-zinc-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
          <span>{isMuted ? 'Mudo' : 'Som'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPreviewMode(previewMode === 'embed' ? 'poster' : 'embed')}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-medium transition cursor-pointer"
          title="Alternar entre vídeo e imagem estática"
        >
          {previewMode === 'embed' ? <Film className="w-3.5 h-3.5 text-violet-400" /> : <ImageIcon className="w-3.5 h-3.5 text-zinc-400" />}
          <span>{previewMode === 'embed' ? 'Vídeo' : 'Capa'}</span>
        </button>

        <button
          type="button"
          onClick={() => setIsPlayingColdOpen(!isPlayingColdOpen)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            isPlayingColdOpen
              ? 'bg-amber-500 text-black'
              : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300'
          }`}
          title="Testar os 4 segundos de impacto inicial"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>4s iniciais</span>
        </button>

        <button
          type="button"
          onClick={() => setIsSubtitleVisible(!isSubtitleVisible)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            isSubtitleVisible && subtitleTheme !== 'none'
              ? 'bg-violet-600/25 text-violet-200 border border-violet-500/40'
              : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400'
          }`}
          title="Mostrar ou ocultar prévia das legendas"
        >
          <Type className="w-3.5 h-3.5" />
          <span>Legenda</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSafeZones(!showSafeZones)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            showSafeZones
              ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/40'
              : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400'
          }`}
          title="Mostrar zona segura"
        >
          <Layout className="w-3.5 h-3.5" />
          <span>Guias</span>
        </button>

        <span className="text-[11px] text-zinc-500 font-mono px-1.5 tabular-nums">
          {duration}s
        </span>
      </div>
    </div>
  );
};
