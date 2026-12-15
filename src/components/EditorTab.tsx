import React, { useState, useEffect, useMemo } from 'react';
import {
  Scissors,
  Smartphone,
  RotateCcw,
  Sparkles,
  Download,
  Terminal,
  Check,
  Copy,
  AlertTriangle,
  ArrowRight,
  Sliders,
  FileText,
  Bookmark,
  Zap,
  Trash2,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Crop,
  Type,
} from 'lucide-react';
import { VideoInfo, ViralCut, VideoFormat, SavedCut, SubtitleTheme } from '../types';
import { ShortsPhonePreview } from './ShortsPhonePreview';
import { FORMAT_OPTIONS, SUBTITLE_THEMES } from '../mockData';
import { authFetch } from '../utils/api';
import confetti from 'canvas-confetti';

interface EditorTabProps {
  videoUrl: string;
  videoInfo: VideoInfo | null;
  viralCuts: ViralCut[];
  selectedCut: ViralCut | null;
  setSelectedCut: (cut: ViralCut | null) => void;
  onSaveCut: (cut: SavedCut) => void;
  onNavigateToPublish: (cut: ViralCut) => void;
  onEnqueueCut?: (cut: ViralCut) => void;
  onClearEditQueue?: () => void;
  onDeleteEditCut?: (cutId: string) => void;
  onAddManualCut?: (cut?: Partial<ViralCut>) => void;
  onRestoreDefaultCuts?: () => void;
}

const POPULAR_FORMAT_IDS: VideoFormat[] = [
  'split_screen',
  'dynamic_reframe',
  'speaker_center',
  'vertical_blur',
];

function parseTimeToSeconds(timeStr: string): number {
  const clean = (timeStr || '').replace(/[\[\]\s]/g, '');
  const parts = clean.split(':').map((p) => parseInt(p, 10));
  if (parts.some((n) => isNaN(n))) return 0;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function formatSecondsToMMSS(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const remS = s % 60;
  return `${m.toString().padStart(2, '0')}:${remS.toString().padStart(2, '0')}`;
}

export const EditorTab: React.FC<EditorTabProps> = ({
  videoUrl,
  videoInfo,
  viralCuts,
  selectedCut,
  setSelectedCut,
  onSaveCut,
  onNavigateToPublish,
  onEnqueueCut,
  onClearEditQueue,
  onDeleteEditCut,
  onAddManualCut,
  onRestoreDefaultCuts,
}) => {
  const [editorSubTab, setEditorSubTab] = useState<'cut' | 'framing' | 'style'>('cut');
  const [showAllFormats, setShowAllFormats] = useState<boolean>(false);
  const [showFineTuneSliders, setShowFineTuneSliders] = useState<boolean>(false);
  const [showFfmpegAccordion, setShowFfmpegAccordion] = useState<boolean>(false);

  const [startTime, setStartTime] = useState<string>('00:15');
  const [endTime, setEndTime] = useState<string>('01:00');
  const [format, setFormat] = useState<VideoFormat>('speaker_center');
  const [subtitleTheme, setSubtitleTheme] = useState<SubtitleTheme>('none');
  const [overlayTitle, setOverlayTitle] = useState<string>('Momento em destaque');
  const [customHook, setCustomHook] = useState<string>('');
  const [ffmpegCommand, setFfmpegCommand] = useState<string>('');
  const [isCopiedCommand, setIsCopiedCommand] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [isRenderingCut, setIsRenderingCut] = useState<boolean>(false);
  const [renderProgressMsg, setRenderProgressMsg] = useState<string>('');
  const [renderError, setRenderError] = useState<string>('');
  const [confirmClearEditQueue, setConfirmClearEditQueue] = useState<boolean>(false);
  const [removeSilence, setRemoveSilence] = useState<boolean>(false);

  // Framing State
  const [speaker1X, setSpeaker1X] = useState<number>(38);
  const [speaker1Y, setSpeaker1Y] = useState<number>(30);
  const [speaker2X, setSpeaker2X] = useState<number>(62);
  const [speaker2Y, setSpeaker2Y] = useState<number>(30);
  const [zoom, setZoom] = useState<number>(1.0);
  const [aiInsight, setAiInsight] = useState<string>(
    'Enquadramento 9:16 calibrado automaticamente. Clique no quadro para ajustar a posição.'
  );
  const [isAnalyzingFraming, setIsAnalyzingFraming] = useState<boolean>(false);
  const [activeCameraTarget, setActiveCameraTarget] = useState<1 | 2>(2);
  const [activeSceneFrameIdx, setActiveSceneFrameIdx] = useState<1 | 2 | 3>(2);

  const videoId =
    videoInfo?.videoId ||
    videoUrl.match(/(?:v=|\/v\/|embed\/|youtu\.be\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/)?.[1] ||
    '';

  // Sync editor state whenever selectedCut changes
  useEffect(() => {
    if (selectedCut) {
      setStartTime(selectedCut.startTime);
      setEndTime(selectedCut.endTime);
      setOverlayTitle(selectedCut.title || 'Momento em destaque');
      setCustomHook(selectedCut.hook || '');
      setFormat(selectedCut.recommendedFormat || 'speaker_center');
      setSubtitleTheme(selectedCut.subtitleTheme || 'none');
      setRemoveSilence(Boolean(selectedCut.removeSilence));
      if (selectedCut.framing) {
        setSpeaker1X(selectedCut.framing.speaker1X ?? 38);
        setSpeaker1Y(selectedCut.framing.speaker1Y ?? 30);
        setSpeaker2X(selectedCut.framing.speaker2X ?? 62);
        setSpeaker2Y(selectedCut.framing.speaker2Y ?? 30);
        setZoom(selectedCut.framing.zoom ?? 1.0);
        if (selectedCut.framing.aiInsight) {
          setAiInsight(selectedCut.framing.aiInsight);
        }
      }
    }
  }, [selectedCut]);

  const startSec = parseTimeToSeconds(startTime);
  const endSec = parseTimeToSeconds(endTime);
  const duration = Math.max(0, endSec - startSec);
  const isTooLong = duration > 180;
  const isOptimal = duration >= 25 && duration <= 90;

  // Detect whether current editor values differ from selectedCut (so cached downloadUrl isn't reused stale)
  const isDirty = useMemo(() => {
    if (!selectedCut) return true;
    const origFraming = selectedCut.framing;
    return (
      startTime !== selectedCut.startTime ||
      endTime !== selectedCut.endTime ||
      format !== (selectedCut.recommendedFormat || 'speaker_center') ||
      subtitleTheme !== (selectedCut.subtitleTheme || 'none') ||
      overlayTitle !== (selectedCut.title || '') ||
      Boolean(removeSilence) !== Boolean(selectedCut.removeSilence) ||
      speaker1X !== (origFraming?.speaker1X ?? 38) ||
      speaker1Y !== (origFraming?.speaker1Y ?? 30) ||
      speaker2X !== (origFraming?.speaker2X ?? 62) ||
      speaker2Y !== (origFraming?.speaker2Y ?? 30) ||
      zoom !== (origFraming?.zoom ?? 1.0)
    );
  }, [
    selectedCut,
    startTime,
    endTime,
    format,
    subtitleTheme,
    overlayTitle,
    removeSilence,
    speaker1X,
    speaker1Y,
    speaker2X,
    speaker2Y,
    zoom,
  ]);

  // Helper that merges ALL current editor edits into a complete ViralCut
  const getEditedCut = (): ViralCut => {
    const framingConfig = {
      speaker1X,
      speaker1Y,
      speaker2X,
      speaker2Y,
      zoom,
      detectedFacesCount: selectedCut?.framing?.detectedFacesCount,
      aiInsight,
    };

    if (selectedCut) {
      return {
        ...selectedCut,
        title: overlayTitle,
        startTime,
        endTime,
        startSeconds: startSec,
        endSeconds: endSec,
        durationSeconds: duration,
        hook: customHook || selectedCut.hook || overlayTitle,
        recommendedFormat: format,
        subtitleTheme,
        framing: framingConfig,
        removeSilence,
      };
    }

    return {
      id: `cut-${Date.now()}`,
      title: overlayTitle,
      startTime,
      endTime,
      startSeconds: startSec,
      endSeconds: endSec,
      durationSeconds: duration,
      viralityScore: 94,
      hook: customHook || overlayTitle,
      payoff: 'Conclusão forte',
      neuromarketingTrigger: 'Curiosidade',
      viralityAnalysis: 'Trecho personalizado no editor 9:16',
      recommendedFormat: format,
      subtitleTheme,
      framing: framingConfig,
      removeSilence,
      caption: {
        youtube: `${overlayTitle}\n\nAssista até o fim! #Shorts`,
        instagram: `${overlayTitle}\n\nComente sua opinião abaixo!`,
        tiktok: `${overlayTitle} #fyp #viral`,
      },
      hashtags: ['Shorts', 'Viral', 'Podcasts'],
    };
  };

  // Trigger AI Vision face framing detection
  const handleDetectAiFraming = async () => {
    setIsAnalyzingFraming(true);
    try {
      const res = await authFetch('/api/analyze-framing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl: videoUrl || `https://www.youtube.com/watch?v=${videoId}`,
          videoId,
          videoTitle: videoInfo?.title || overlayTitle,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.speaker1X === 'number') setSpeaker1X(data.speaker1X);
        if (typeof data.speaker1Y === 'number') setSpeaker1Y(data.speaker1Y);
        if (typeof data.speaker2X === 'number') setSpeaker2X(data.speaker2X);
        if (typeof data.speaker2Y === 'number') setSpeaker2Y(data.speaker2Y);
        if (typeof data.zoom === 'number') setZoom(data.zoom);
        if (data.recommendedFormat) setFormat(data.recommendedFormat as VideoFormat);
        if (data.aiInsight) setAiInsight(data.aiInsight);
      }
    } catch (err) {
      console.warn('Falha ao detectar enquadramento:', err);
    } finally {
      setIsAnalyzingFraming(false);
    }
  };

  const handleDownloadRealCut = async () => {
    // Only reuse cached rendered file if editor parameters have NOT been modified
    if (selectedCut?.downloadUrl && !isDirty) {
      const a = document.createElement('a');
      a.href = selectedCut.downloadUrl;
      a.download = `${(overlayTitle || 'corte_viral').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30)}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }

    setIsRenderingCut(true);
    setRenderError('');
    setRenderProgressMsg('Renderizando corte em 1080p...');
    try {
      const res = await authFetch('/api/download-youtube-cut', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoUrl: videoUrl || `https://www.youtube.com/watch?v=${videoId}`,
          startTime,
          endTime,
          format,
          subtitleTheme,
          title: overlayTitle,
          hook: customHook,
          subtitles: selectedCut?.overlaySubtitlesSample,
          teaserOffsetSec: selectedCut?.teaserOffsetSec,
          teaserDurationSec: selectedCut?.teaserDurationSec || 4,
          teaserText: selectedCut?.teaserText,
          partBadge: selectedCut?.partBadge,
          framing: {
            speaker1X,
            speaker1Y,
            speaker2X,
            speaker2Y,
            zoom,
          },
          removeSilence,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Erro HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(overlayTitle || 'corte_viral').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30)}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      confetti({ particleCount: 40, spread: 55, origin: { y: 0.7 } });
      setRenderError('');
    } catch (err: any) {
      setRenderError(`Erro ao renderizar corte: ${err.message}`);
    } finally {
      setIsRenderingCut(false);
      setRenderProgressMsg('');
    }
  };

  // Generate FFmpeg command
  useEffect(() => {
    const s1x = Number((speaker1X / 100).toFixed(3));
    const s1y = Number((speaker1Y / 100).toFixed(3));
    const s2x = Number((speaker2X / 100).toFixed(3));
    const s2y = Number((speaker2Y / 100).toFixed(3));
    const z = Number(zoom.toFixed(2));
    const fullCh = `trunc(ih/${z}/2)*2`;
    const fullCw = `trunc(ih/${z}*9/16/2)*2`;
    const splitCh = `trunc(ih/${z}/2)*2`;
    const splitCw = `trunc(ih/${z}*9/8/2)*2`;

    let filter = '';
    if (format === 'split_screen') {
      filter = `-filter_complex "[0:v]crop=${splitCw}:${splitCh}:clip(iw*${s2x}-ow/2\\,0\\,iw-ow):clip(ih*${s2y}-oh/2\\,0\\,ih-oh),scale=1080:960:flags=lanczos[top];[0:v]crop=${splitCw}:${splitCh}:clip(iw*${s1x}-ow/2\\,0\\,iw-ow):clip(ih*${s1y}-oh/2\\,0\\,ih-oh),scale=1080:960:flags=lanczos[bot];[top][bot]vstack=inputs=2,drawbox=x=0:y=959:w=1080:h=2:color=black@0.8:t=fill,setsar=1[v]" -map "[v]" -map 0:a?`;
    } else if (format === 'dynamic_reframe') {
      filter = `-filter_complex "[0:v]crop=${fullCw}:${fullCh}:if(lt(mod(t\\,10)\\,5)\\,clip(iw*${s2x}-ow/2\\,0\\,iw-ow)\\,clip(iw*${s1x}-ow/2\\,0\\,iw-ow)):if(lt(mod(t\\,10)\\,5)\\,clip(ih*${s2y}-oh/2\\,0\\,ih-oh)\\,clip(ih*${s1y}-oh/2\\,0\\,ih-oh)),scale=1080:1920:flags=lanczos,setsar=1[v]" -map "[v]" -map 0:a?`;
    } else if (format === 'speaker_left') {
      filter = `-vf "crop=${fullCw}:${fullCh}:clip(iw*${s1x}-ow/2\\,0\\,iw-ow):clip(ih*${s1y}-oh/2\\,0\\,ih-oh),scale=1080:1920:flags=lanczos,setsar=1"`;
    } else if (format === 'speaker_right') {
      filter = `-vf "crop=${fullCw}:${fullCh}:clip(iw*${s2x}-ow/2\\,0\\,iw-ow):clip(ih*${s2y}-oh/2\\,0\\,ih-oh),scale=1080:1920:flags=lanczos,setsar=1"`;
    } else if (format === 'vertical_crop' || format === 'speaker_center') {
      filter = `-vf "crop=${fullCw}:${fullCh}:(iw-ow)/2:clip(ih*0.30-oh/2\\,0\\,ih-oh),scale=1080:1920:flags=lanczos,setsar=1"`;
    } else if (format === 'vertical_blur') {
      filter = `-filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=30:5[bg];[0:v]scale=1080:-2:flags=lanczos[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1[v]" -map "[v]" -map 0:a?`;
    } else if (format === 'square') {
      filter = `-vf "crop=min(iw\\,ih):min(iw\\,ih),scale=1080:1080:flags=lanczos,setsar=1"`;
    } else {
      filter = `-c:v copy`;
    }

    const cleanTitle = overlayTitle.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30) || 'corte_viral';
    const cmd = `yt-dlp -f "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080]/best" --download-sections "*${startTime}-${endTime}" "${videoUrl || 'https://www.youtube.com/watch?v=' + videoId}" -o "raw.mp4" && ffmpeg -i "raw.mp4" ${filter} -af "highpass=f=80,loudnorm=I=-14:TP=-1.5:LRA=11" -c:v libx264 -preset fast -crf 18 -b:v 6500k -maxrate 9000k -bufsize 14000k -c:a aac -b:a 192k -movflags +faststart "${cleanTitle}.mp4" && rm "raw.mp4"`;
    setFfmpegCommand(cmd);
  }, [startTime, endTime, format, overlayTitle, videoUrl, videoId, speaker1X, speaker1Y, speaker2X, speaker2Y, zoom]);

  const handleAdjustStart = (deltaSeconds: number) => {
    const newSec = Math.max(0, startSec + deltaSeconds);
    setStartTime(formatSecondsToMMSS(newSec));
  };

  const handleAdjustEnd = (deltaSeconds: number) => {
    const newSec = Math.max(startSec + 5, endSec + deltaSeconds);
    setEndTime(formatSecondsToMMSS(newSec));
  };

  const handleCopyCommand = () => {
    navigator.clipboard.writeText(ffmpegCommand);
    setIsCopiedCommand(true);
    setTimeout(() => setIsCopiedCommand(false), 2500);
  };

  const handleSaveToLibrary = () => {
    const edited = getEditedCut();
    const newSavedCut: SavedCut = {
      id: `cut-${Date.now()}`,
      videoTitle: videoInfo?.title || 'Vídeo do YouTube',
      videoUrl: videoUrl || `https://www.youtube.com/watch?v=${videoId}`,
      cutTitle: edited.title,
      startTime: edited.startTime,
      endTime: edited.endTime,
      durationSeconds: edited.durationSeconds,
      format: edited.recommendedFormat,
      viralityScore: edited.viralityScore,
      caption: edited.caption?.youtube || `${edited.title}\n\n#Shorts #Viral`,
      hashtags: edited.hashtags || ['Shorts', 'Viral', 'Podcast'],
      createdAt: new Date().toLocaleDateString('pt-BR'),
    };

    onSaveCut(newSavedCut);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2500);
  };

  const handleDownloadSrt = () => {
    const rawChunks =
      selectedCut?.overlaySubtitlesSample && selectedCut.overlaySubtitlesSample.length > 0
        ? selectedCut.overlaySubtitlesSample
        : ['PRESTE ATENÇÃO', 'ESTE MOMENTO', 'MUDOU TUDO', overlayTitle.slice(0, 20)];

    const chunkDuration = Math.max(1.5, duration / rawChunks.length);
    let srtContent = '';

    rawChunks.forEach((chunk, index) => {
      const chunkStart = index * chunkDuration;
      const chunkEnd = Math.min(duration, (index + 1) * chunkDuration);

      const formatSrtTime = (seconds: number) => {
        const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
        const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
        const s = Math.floor(seconds % 60).toString().padStart(2, '0');
        const ms = Math.floor((seconds % 1) * 1000).toString().padStart(3, '0');
        return `${h}:${m}:${s},${ms}`;
      };

      srtContent += `${index + 1}\n${formatSrtTime(chunkStart)} --> ${formatSrtTime(chunkEnd)}\n${chunk}\n\n`;
    });

    const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const cleanTitle = (overlayTitle || 'legendas').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 25);
    a.download = `${cleanTitle}.srt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportPremiereXml = async () => {
    setRenderError('');
    try {
      const res = await authFetch('/api/export-xml', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: overlayTitle,
          videoTitle: videoInfo?.title || 'Podcast',
          videoUrl,
          startTime,
          endTime,
          durationSeconds: duration,
          hook: customHook || selectedCut?.hook,
          payoff: selectedCut?.payoff,
          partBadge: selectedCut?.partBadge,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Falha ao exportar XML (HTTP ${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const cleanTitle = (overlayTitle || 'corte_viral').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30);
      a.download = `${cleanTitle}_premiere.xml`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setRenderError(err?.message || 'Não foi possível exportar o arquivo XML.');
    }
  };

  const visibleFormats = useMemo(() => {
    if (showAllFormats) return FORMAT_OPTIONS;
    return FORMAT_OPTIONS.filter(
      (opt) => POPULAR_FORMAT_IDS.includes(opt.id as VideoFormat) || opt.id === format
    );
  }, [showAllFormats, format]);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Compact Editing Queue Bar */}
      <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-violet-400" />
            <span className="text-xs font-semibold text-white">
              Fila de Edição ({viralCuts.length})
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onAddManualCut && (
              <button
                type="button"
                onClick={() =>
                  onAddManualCut({
                    title: overlayTitle || `Corte manual #${viralCuts.length + 1}`,
                    startTime,
                    endTime,
                    recommendedFormat: format,
                    subtitleTheme,
                    hook: customHook || 'Trecho selecionado manualmente no editor',
                  })
                }
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo corte</span>
              </button>
            )}

            {viralCuts.length > 0 && onClearEditQueue && (
              !confirmClearEditQueue ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearEditQueue(true)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 hover:border-red-500/40 text-zinc-400 hover:text-red-300 text-xs font-medium transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-red-950/50 border border-red-500/40 px-2.5 py-1 rounded-xl">
                  <span className="text-[11px] font-medium text-red-200">Remover {viralCuts.length}?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearEditQueue();
                      setConfirmClearEditQueue(false);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    Sim
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearEditQueue(false)}
                    className="px-2 py-0.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              )
            )}
          </div>
        </div>

        {viralCuts.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {viralCuts.map((cut, idx) => {
              const isSelected = selectedCut?.id === cut.id;
              return (
                <div
                  key={cut.id || idx}
                  className={`flex-shrink-0 rounded-xl text-xs font-medium transition flex items-center border ${
                    isSelected
                      ? 'bg-violet-600 text-white border-violet-500'
                      : 'bg-[#0b0c12] hover:bg-zinc-800/80 text-zinc-300 border-zinc-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCut(cut)}
                    className="px-3 py-2 flex items-center gap-2 text-left cursor-pointer"
                  >
                    <span className="text-[11px] opacity-75 tabular-nums">{idx + 1}.</span>
                    <span className="truncate max-w-[170px]">{cut.title}</span>
                    <span className="text-[11px] font-mono opacity-75">
                      {cut.startTime}–{cut.endTime}
                    </span>
                  </button>
                  {onDeleteEditCut && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteEditCut(cut.id);
                      }}
                      aria-label={`Remover ${cut.title}`}
                      className={`mr-1.5 p-1 rounded-lg transition cursor-pointer ${
                        isSelected
                          ? 'hover:bg-black/20 text-white/80 hover:text-white'
                          : 'hover:bg-red-950/50 text-zinc-500 hover:text-red-400'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 px-3.5 rounded-xl bg-[#0b0c12] border border-zinc-800 text-xs text-zinc-400">
            <span>Ajuste os tempos abaixo ou analise um vídeo para preencher a fila.</span>
            {onRestoreDefaultCuts && (
              <button
                type="button"
                onClick={onRestoreDefaultCuts}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Carregar exemplo</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Main Grid: Controls (7 cols) + Preview (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
            {/* Header + Duration Pill */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-white">Editor do Corte</h2>
                <p className="text-xs text-zinc-400 mt-0.5">Ajuste duração, enquadramento e legenda antes de publicar.</p>
              </div>

              <div
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 tabular-nums ${
                  isTooLong
                    ? 'bg-red-950/40 border-red-500/40 text-red-300'
                    : isOptimal
                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                    : 'bg-amber-950/40 border-amber-500/40 text-amber-300'
                }`}
              >
                <span>{duration}s</span>
                {isTooLong && <AlertTriangle className="w-3.5 h-3.5 text-red-400" />}
              </div>
            </div>

            {/* 3 Clean Sub-tabs */}
            <div role="tablist" aria-label="Opções do editor" className="grid grid-cols-3 gap-1 p-1 bg-[#0b0c12] border border-zinc-800 rounded-xl">
              {[
                { id: 'cut' as const, label: 'Corte & Formato', icon: <Scissors className="w-3.5 h-3.5" /> },
                { id: 'framing' as const, label: 'Enquadramento', icon: <Crop className="w-3.5 h-3.5" /> },
                { id: 'style' as const, label: 'Estilo & Áudio', icon: <Type className="w-3.5 h-3.5" /> },
              ].map((tab) => {
                const active = editorSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEditorSubTab(tab.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                    }`}
                  >
                    {tab.icon}
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {isTooLong && (
              <div className="flex items-start gap-2.5 p-3 bg-red-950/30 border border-red-500/40 rounded-xl text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <p>
                  Este trecho tem mais de 3 minutos ({duration}s). Recomendamos menos de 90s para YouTube Shorts, Reels e TikTok.
                </p>
              </div>
            )}

            {/* SUB-TAB 1: CORTE & FORMATO */}
            {editorSubTab === 'cut' && (
              <div className="space-y-5 animate-fadeIn">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-2">
                    <label htmlFor="start-time-input" className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                      <span>Início</span>
                      <span className="text-[11px] text-zinc-500 font-mono">MM:SS</span>
                    </label>
                    <input
                      id="start-time-input"
                      type="text"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      placeholder="00:15"
                      className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-sm font-mono font-semibold text-white text-center"
                    />
                    <div className="grid grid-cols-4 gap-1">
                      {[-5, -1, 1, 5].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() => handleAdjustStart(delta)}
                          className="py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition cursor-pointer"
                        >
                          {delta > 0 ? `+${delta}s` : `${delta}s`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-2">
                    <label htmlFor="end-time-input" className="text-xs font-medium text-zinc-300 flex items-center justify-between">
                      <span>Fim</span>
                      <span className="text-[11px] text-zinc-500 font-mono">MM:SS</span>
                    </label>
                    <input
                      id="end-time-input"
                      type="text"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      placeholder="01:00"
                      className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-sm font-mono font-semibold text-white text-center"
                    />
                    <div className="grid grid-cols-4 gap-1">
                      {[-5, -1, 1, 5].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() => handleAdjustEnd(delta)}
                          className="py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition cursor-pointer"
                        >
                          {delta > 0 ? `+${delta}s` : `${delta}s`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Format Selector (4 popular by default + toggle) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-300">Formato do vídeo</span>
                    <button
                      type="button"
                      onClick={() => setShowAllFormats((prev) => !prev)}
                      className="text-xs text-violet-400 hover:text-violet-300 font-medium cursor-pointer"
                    >
                      {showAllFormats ? 'Mostrar menos' : `Ver mais formatos (${FORMAT_OPTIONS.length})`}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {visibleFormats.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFormat(opt.id as VideoFormat)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          format === opt.id
                            ? 'bg-violet-600/15 border-violet-500 text-white'
                            : 'bg-[#0b0c12] border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-white truncate">{opt.label}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 shrink-0">
                            {opt.aspect}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 line-clamp-2 leading-snug">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: ENQUADRAMENTO */}
            {editorSubTab === 'framing' && (
              <div className="space-y-4 animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-zinc-400">
                    Clique na imagem 16:9 para posicionar a câmera ou use a detecção automática.
                  </p>
                  <button
                    type="button"
                    onClick={handleDetectAiFraming}
                    disabled={isAnalyzingFraming}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className={`w-3.5 h-3.5 ${isAnalyzingFraming ? 'animate-spin' : ''}`} />
                    <span>{isAnalyzingFraming ? 'Detectando...' : 'Auto-detectar rostos'}</span>
                  </button>
                </div>

                {/* Camera target & Scene frame selectors */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveCameraTarget(1)}
                      className={`px-2.5 py-1 rounded-lg font-medium border transition cursor-pointer ${
                        activeCameraTarget === 1
                          ? 'bg-cyan-950/60 border-cyan-500/70 text-cyan-200'
                          : 'bg-[#0b0c12] border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Câmera 1 ({speaker1X}%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveCameraTarget(2)}
                      className={`px-2.5 py-1 rounded-lg font-medium border transition cursor-pointer ${
                        activeCameraTarget === 2
                          ? 'bg-amber-950/60 border-amber-500/70 text-amber-200'
                          : 'bg-[#0b0c12] border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Câmera 2 ({speaker2X}%)
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {[1, 2, 3].map((frameNum) => (
                      <button
                        key={frameNum}
                        type="button"
                        onClick={() => setActiveSceneFrameIdx(frameNum as 1 | 2 | 3)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                          activeSceneFrameIdx === frameNum
                            ? 'bg-zinc-700 text-white'
                            : 'bg-[#0b0c12] text-zinc-400 hover:text-white border border-zinc-800'
                        }`}
                      >
                        Quadro {frameNum}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interactive 16:9 Frame Monitor */}
                <div
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const clickX = Math.round(((e.clientX - rect.left) / rect.width) * 100);
                    const clickY = Math.round(((e.clientY - rect.top) / rect.height) * 100);
                    const clampedX = Math.max(15, Math.min(85, clickX));
                    const clampedY = Math.max(20, Math.min(80, clickY));
                    if (activeCameraTarget === 1) {
                      setSpeaker1X(clampedX);
                      setSpeaker1Y(clampedY);
                    } else {
                      setSpeaker2X(clampedX);
                      setSpeaker2Y(clampedY);
                    }
                  }}
                  className="relative w-full aspect-video rounded-xl overflow-hidden border border-zinc-700 hover:border-violet-500/70 cursor-crosshair bg-black select-none"
                  title="Clique sobre o rosto para centralizar a câmera selecionada"
                >
                  <img
                    src={`https://img.youtube.com/vi/${videoId}/${activeSceneFrameIdx}.jpg`}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.triedFallback) {
                        img.dataset.triedFallback = 'true';
                        img.src =
                          videoInfo?.thumbnail || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
                      }
                    }}
                    alt="Quadro 16:9 do vídeo"
                    className="w-full h-full object-cover opacity-90"
                  />

                  {/* Camera 1 Crop Box */}
                  <div
                    style={{
                      left: `${speaker1X}%`,
                      top: `${speaker1Y}%`,
                      width: `${Math.round(38 / zoom)}%`,
                      height: `${Math.round(76 / zoom)}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute border-2 rounded-lg pointer-events-none transition-all duration-150 p-1 ${
                      activeCameraTarget === 1
                        ? 'border-cyan-400 bg-cyan-400/15 z-20'
                        : 'border-cyan-400/60 bg-cyan-400/5 z-10'
                    }`}
                  >
                    <span className="px-1.5 py-0.5 rounded bg-black/80 text-cyan-300 text-[10px] font-semibold">
                      Câm 1
                    </span>
                  </div>

                  {/* Camera 2 Crop Box */}
                  <div
                    style={{
                      left: `${speaker2X}%`,
                      top: `${speaker2Y}%`,
                      width: `${Math.round(38 / zoom)}%`,
                      height: `${Math.round(76 / zoom)}%`,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute border-2 rounded-lg pointer-events-none transition-all duration-150 p-1 ${
                      activeCameraTarget === 2
                        ? 'border-amber-400 bg-amber-400/15 z-20'
                        : 'border-amber-400/60 bg-amber-400/5 z-10'
                    }`}
                  >
                    <span className="px-1.5 py-0.5 rounded bg-black/80 text-amber-300 text-[10px] font-semibold">
                      Câm 2
                    </span>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500 mr-1">Predefinições:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSpeaker1X(50);
                      setSpeaker1Y(30);
                      setSpeaker2X(50);
                      setSpeaker2Y(30);
                      setZoom(1.0);
                      setFormat('speaker_center');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition cursor-pointer"
                  >
                    Solo centralizado
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpeaker1X(38);
                      setSpeaker1Y(30);
                      setSpeaker2X(62);
                      setSpeaker2Y(30);
                      setZoom(1.0);
                      setFormat('split_screen');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition cursor-pointer"
                  >
                    Mesa dupla (38/62)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpeaker1X(38);
                      setSpeaker1Y(30);
                      setSpeaker2X(62);
                      setSpeaker2Y(30);
                      setZoom(1.0);
                      setFormat('dynamic_reframe');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-medium text-zinc-300 transition cursor-pointer"
                  >
                    Auto-reframe IA
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFineTuneSliders((prev) => !prev)}
                    className="ml-auto flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 font-medium cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>{showFineTuneSliders ? 'Ocultar ajuste fino' : 'Ajuste fino'}</span>
                  </button>
                </div>

                {/* Collapsible Manual Sliders */}
                {showFineTuneSliders && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl animate-fadeIn">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Câmera 1 — Horizontal (X)</span>
                        <span className="font-mono text-zinc-200">{speaker1X}%</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={85}
                        value={speaker1X}
                        onChange={(e) => setSpeaker1X(Number(e.target.value))}
                        className="w-full accent-violet-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Câmera 1 — Vertical (Y)</span>
                        <span className="font-mono text-zinc-200">{speaker1Y}%</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        value={speaker1Y}
                        onChange={(e) => setSpeaker1Y(Number(e.target.value))}
                        className="w-full accent-violet-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Câmera 2 — Horizontal (X)</span>
                        <span className="font-mono text-zinc-200">{speaker2X}%</span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={85}
                        value={speaker2X}
                        onChange={(e) => setSpeaker2X(Number(e.target.value))}
                        className="w-full accent-violet-500 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Câmera 2 — Vertical (Y)</span>
                        <span className="font-mono text-zinc-200">{speaker2Y}%</span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={80}
                        value={speaker2Y}
                        onChange={(e) => setSpeaker2Y(Number(e.target.value))}
                        className="w-full accent-violet-500 cursor-pointer"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <div className="flex justify-between text-[11px] text-zinc-400">
                        <span>Zoom</span>
                        <span className="font-mono text-zinc-200">{zoom.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={1.0}
                        max={1.6}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => setZoom(Number(e.target.value))}
                        className="w-full accent-violet-500 cursor-pointer"
                      />
                    </div>
                  </div>
                )}

                {aiInsight && (
                  <p className="text-[11px] text-zinc-400 bg-[#0b0c12] border border-zinc-800/80 rounded-xl px-3 py-2">
                    {aiInsight}
                  </p>
                )}
              </div>
            )}

            {/* SUB-TAB 3: ESTILO & ÁUDIO */}
            {editorSubTab === 'style' && (
              <div className="space-y-5 animate-fadeIn">
                {/* Subtitle Theme Selector */}
                <div className="space-y-2">
                  <span className="text-xs font-medium text-zinc-300 block">Estilo das legendas</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SUBTITLE_THEMES.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => setSubtitleTheme(th.id as SubtitleTheme)}
                        className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center gap-1 cursor-pointer ${
                          subtitleTheme === th.id
                            ? 'bg-violet-600/15 border-violet-500 text-white'
                            : 'bg-[#0b0c12] border-zinc-800 hover:border-zinc-700 text-zinc-300'
                        }`}
                      >
                        <div
                          className="w-4 h-4 rounded-full border border-black/40 flex items-center justify-center"
                          style={{ backgroundColor: th.color }}
                        >
                          {subtitleTheme === th.id && (
                            <span className="text-[9px] text-black font-black">✓</span>
                          )}
                        </div>
                        <span className="text-[11px] font-semibold text-white line-clamp-1">{th.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Plain-Portuguese Impact Preview + Title Input */}
                <div className="p-4 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">Prévia de impacto (4s iniciais)</span>
                    {selectedCut?.partBadge && (
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px] font-semibold">
                        {selectedCut.partBadge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Os 4 segundos mais marcantes do corte (
                    <span className="font-mono text-zinc-300">
                      {selectedCut?.teaserStartTime || startTime} – {selectedCut?.teaserEndTime || endTime}
                    </span>
                    ) abrem o vídeo para aumentar a retenção.
                  </p>

                  <div className="space-y-1.5">
                    <label htmlFor="cut-title-input" className="text-xs font-medium text-zinc-300 block">
                      Título do vídeo (usado na publicação)
                    </label>
                    <input
                      id="cut-title-input"
                      type="text"
                      value={overlayTitle}
                      onChange={(e) => setOverlayTitle(e.target.value)}
                      placeholder="Ex: O segredo da disciplina diária..."
                      className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-sm font-medium text-white placeholder-zinc-500"
                    />
                  </div>
                </div>

                {/* Remove Silence Toggle */}
                <div className="p-4 bg-[#0b0c12] border border-zinc-800 rounded-xl flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-white block">Remover silêncios</span>
                    <p className="text-xs text-zinc-400">
                      Corta pausas longas automaticamente para deixar a fala mais dinâmica.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={removeSilence}
                    onClick={() => setRemoveSilence((prev) => !prev)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition shrink-0 cursor-pointer ${
                      removeSilence
                        ? 'bg-violet-600 text-white'
                        : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {removeSilence ? 'Ativado' : 'Desativado'}
                  </button>
                </div>
              </div>
            )}

            {/* Render / Export Error */}
            {renderError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-red-200 text-xs flex items-center justify-between gap-2"
              >
                <span>{renderError}</span>
                <button
                  type="button"
                  onClick={() => setRenderError('')}
                  aria-label="Fechar aviso"
                  className="text-red-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Clean Actions Bar */}
            <div className="pt-4 border-t border-zinc-800/80 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const edited = getEditedCut();
                    setSelectedCut(edited);
                    onNavigateToPublish(edited);
                  }}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition cursor-pointer"
                >
                  <span>Avançar para Publicar</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleDownloadRealCut}
                  disabled={isRenderingCut}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{isRenderingCut ? renderProgressMsg || 'Renderizando...' : 'Baixar MP4'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveToLibrary}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
                >
                  {isSaved ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Bookmark className="w-3.5 h-3.5 text-zinc-400" />}
                  <span>{isSaved ? 'Salvo' : 'Salvar'}</span>
                </button>

                {onEnqueueCut && (
                  <button
                    type="button"
                    onClick={() => {
                      const edited = getEditedCut();
                      setSelectedCut(edited);
                      onEnqueueCut(edited);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-violet-400" />
                    <span>+ Fila</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDownloadSrt}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-zinc-400" />
                  <span>.SRT</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportPremiereXml}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-zinc-400" />
                  <span>XML Premiere</span>
                </button>
              </div>
            </div>
          </div>

          {/* Collapsed Advanced Accordion: Comando FFmpeg */}
          <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowFfmpegAccordion((prev) => !prev)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-medium text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-zinc-500" />
                <span>Avançado: Comando FFmpeg</span>
              </span>
              {showFfmpegAccordion ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showFfmpegAccordion && (
              <div className="px-5 pb-4 pt-1 border-t border-zinc-800/80 space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-zinc-400">
                    Para renderizar localmente com yt-dlp e FFmpeg:
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyCommand}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium transition cursor-pointer"
                  >
                    {isCopiedCommand ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopiedCommand ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>

                <div className="p-3 bg-[#090a10] rounded-xl border border-zinc-800 font-mono text-[11px] text-zinc-300 overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">
                  {ffmpegCommand}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Interactive 9:16 Preview (5 cols) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-sm flex items-center justify-between mb-3 px-1">
            <span className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-violet-400" />
              Prévia Vertical 9:16
            </span>
            <span className="text-[11px] text-zinc-500 font-mono">
              {startTime} – {endTime}
            </span>
          </div>

          <ShortsPhonePreview
            videoId={videoId}
            videoUrl={videoUrl}
            videoSrc={!isDirty ? selectedCut?.previewUrl : undefined}
            thumbnailUrl={videoInfo?.thumbnail}
            channelName={videoInfo?.author || 'cortes_virais'}
            startSeconds={startSec}
            endSeconds={endSec}
            format={format}
            subtitleTheme={subtitleTheme}
            showSubtitles={subtitleTheme !== 'none'}
            activeSpeaker={selectedCut?.activeSpeaker}
            overlayTitle={overlayTitle}
            partBadge={selectedCut?.partBadge}
            hook={customHook}
            subtitles={selectedCut?.overlaySubtitlesSample || ['ARMA PODEROSA', 'SEJA COMPETITIVO', 'NUNCA ACOMODE']}
            teaserOffsetSec={selectedCut?.teaserOffsetSec}
            teaserDurationSec={selectedCut?.teaserDurationSec || 4}
            teaserText={selectedCut?.teaserText}
            retentionStrategyOption={selectedCut?.retentionStrategyOption || 3}
            speaker1X={speaker1X}
            speaker1Y={speaker1Y}
            speaker2X={speaker2X}
            speaker2Y={speaker2Y}
            zoom={zoom}
          />
        </div>
      </div>
    </div>
  );
};
