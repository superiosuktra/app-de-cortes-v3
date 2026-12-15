import React, { useState, useEffect } from 'react';
import {
  Share2,
  Sparkles,
  Send,
  Copy,
  Check,
  Clock,
  Trash2,
  Download,
  Bookmark,
  ExternalLink,
  Youtube,
  Instagram,
  Key,
  Zap,
  UploadCloud,
  FileVideo,
  Smartphone,
  Settings,
} from 'lucide-react';
import { ViralCut, SavedCut, QueueItem, AutoPostSettings, PlatformCredentials, VideoInfo, SocialPlatform } from '../types';
import { ShortsPhonePreview } from './ShortsPhonePreview';
import { AutoPostQueueManager, AutoBotStatus } from './AutoPostQueueManager';
import { fetchJson, authFetch, formatBackendErrorMessage } from '../utils/api';
import confetti from 'canvas-confetti';

interface PublisherTabProps {
  currentCut: ViralCut | null;
  savedCuts: SavedCut[];
  onDeleteSavedCut: (id: string) => void;
  onClearAllSavedCuts?: () => void;
  onLoadSavedCut: (cut: SavedCut) => void;
  queue: QueueItem[];
  autoPostSettings: AutoPostSettings;
  onUpdateAutoPostSettings: (settings: Partial<AutoPostSettings>) => void;
  onUpdateQueueItem: (id: string, updates: Partial<QueueItem>) => void;
  onDeleteQueueItem: (id: string) => void;
  onClearCompletedQueue: () => void;
  onClearAllQueue: () => void;
  onPostQueueItemNow: (id: string) => Promise<void>;
  onTriggerNextQueueNow: () => Promise<void>;
  onToggleQueueActive: (active: boolean) => void;
  onEnqueueCurrentCut: (cut: ViralCut) => void;
  credentials: PlatformCredentials;
  onSaveCredentials?: (newCreds: PlatformCredentials) => void;
  onSwitchToDemoAndPost?: (id: string) => Promise<void>;
  videoUrl?: string;
  videoInfo?: VideoInfo | null;
  onStartAutoBot?: (customNiche?: string) => Promise<void>;
  autoBotStatus?: AutoBotStatus;
  onSkipWaitAndPostNow?: (id?: string) => Promise<void>;
  onRescheduleEvery5Minutes?: () => void;
  onNavigateToTab?: (tab: 'trending' | 'analyze' | 'editor' | 'publish' | 'settings') => void;
}

export const PublisherTab: React.FC<PublisherTabProps> = ({
  currentCut,
  savedCuts,
  onDeleteSavedCut,
  onClearAllSavedCuts,
  onLoadSavedCut,
  queue,
  autoPostSettings,
  onUpdateAutoPostSettings,
  onUpdateQueueItem,
  onDeleteQueueItem,
  onClearCompletedQueue,
  onClearAllQueue,
  onPostQueueItemNow,
  onTriggerNextQueueNow,
  onToggleQueueActive,
  onEnqueueCurrentCut,
  credentials,
  onSaveCredentials,
  onSwitchToDemoAndPost,
  videoUrl,
  videoInfo,
  onStartAutoBot,
  autoBotStatus,
  onSkipWaitAndPostNow,
  onRescheduleEvery5Minutes,
  onNavigateToTab,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'queue' | 'manual'>(
    queue.length > 0 ? 'queue' : 'manual'
  );
  const [platform, setPlatform] = useState<string>('YouTube Shorts');
  const [tone, setTone] = useState<string>('Magnético & Viral');
  const [title, setTitle] = useState<string>('Esse Momento Mudou Tudo #Shorts');
  const [caption, setCaption] = useState<string>('');
  const [privacy, setPrivacy] = useState<string>('private');
  const [accessToken, setAccessToken] = useState<string>('');
  const [tokens, setTokens] = useState<{ youtube: string; instagram: string; tiktok: string; kwai?: string }>({
    youtube: '',
    instagram: '',
    tiktok: '',
    kwai: '',
  });
  const [isGeneratingCaption, setIsGeneratingCaption] = useState<boolean>(false);
  const [isPosting, setIsPosting] = useState<boolean>(false);
  const [postStatus, setPostStatus] = useState<string>('');
  const [publishedVideoUrl, setPublishedVideoUrl] = useState<string | null>(null);
  const [isCopiedCaption, setIsCopiedCaption] = useState<boolean>(false);
  const [isCopiedTitle, setIsCopiedTitle] = useState<boolean>(false);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [isDownloadingCut, setIsDownloadingCut] = useState<boolean>(false);
  const [rightPanelTab, setRightPanelTab] = useState<'preview' | 'library'>('preview');
  const [previewPlatform, setPreviewPlatform] = useState<SocialPlatform>('youtube');
  const [confirmClearLibrary, setConfirmClearLibrary] = useState<boolean>(false);
  const [showManualTokens, setShowManualTokens] = useState<boolean>(false);

  useEffect(() => {
    if (autoBotStatus?.isRunning) {
      setActiveSubTab('queue');
    }
  }, [autoBotStatus?.isRunning]);

  // Listen for Google OAuth popup completion (both event names) with strict origin check
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.data && (event.data.type === 'GOOGLE_AUTH_SUCCESS' || event.data.type === 'GOOGLE_OAUTH_SUCCESS')) {
        authFetch('/api/settings/credentials')
          .then((r) => r.json())
          .then((res) => {
            if (res.credentials && onSaveCredentials) {
              onSaveCredentials({ ...credentials, ...res.credentials });
              setPostStatus('✅ Canal YouTube conectado com sucesso!');
            }
          })
          .catch(() => {});
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [credentials, onSaveCredentials]);

  useEffect(() => {
    if (platform === 'YouTube Shorts') setPreviewPlatform('youtube');
    else if (platform === 'TikTok') setPreviewPlatform('tiktok');
    else if (platform === 'Instagram Reels') setPreviewPlatform('instagram');
    else if (platform === 'Kwai') setPreviewPlatform('kwai');
  }, [platform]);

  useEffect(() => {
    try {
      localStorage.removeItem('viral_shorts_platform_tokens_v1');
    } catch {}

    const loadedTokens = {
      youtube: credentials?.youtube?.accessToken || '',
      instagram: credentials?.instagram?.accessToken || '',
      tiktok: credentials?.tiktok?.accessToken || '',
      kwai: credentials?.kwai?.accessToken || '',
    };
    setTokens(loadedTokens);
    if (loadedTokens.youtube) setAccessToken(loadedTokens.youtube);
  }, [credentials]);

  const handleSaveTokens = (newTokens: { youtube: string; instagram: string; tiktok: string; kwai?: string }) => {
    setTokens(newTokens);
    if (platform === 'YouTube Shorts') setAccessToken(newTokens.youtube);
    if (platform === 'Instagram Reels') setAccessToken(newTokens.instagram);
    if (platform === 'TikTok') setAccessToken(newTokens.tiktok);
    if (platform === 'Kwai') setAccessToken(newTokens.kwai || '');

    if (onSaveCredentials && credentials) {
      const updatedCreds: PlatformCredentials = {
        ...credentials,
        youtube: {
          ...credentials.youtube,
          accessToken: newTokens.youtube,
          status: newTokens.youtube ? 'connected' : credentials.youtube?.status || 'disconnected',
        },
        instagram: {
          ...credentials.instagram,
          accessToken: newTokens.instagram,
          status: newTokens.instagram ? 'connected' : credentials.instagram?.status || 'disconnected',
        },
        tiktok: {
          ...credentials.tiktok,
          accessToken: newTokens.tiktok,
          status: newTokens.tiktok ? 'connected' : credentials.tiktok?.status || 'disconnected',
        },
        kwai: {
          accessToken: newTokens.kwai || '',
          status: newTokens.kwai ? 'connected' : credentials.kwai?.status || 'disconnected',
          accountName: credentials.kwai?.accountName || '@kwai_criador_pro',
        },
      };
      onSaveCredentials(updatedCreds);
    }
  };

  useEffect(() => {
    if (platform === 'YouTube Shorts') setAccessToken(tokens.youtube);
    else if (platform === 'Instagram Reels') setAccessToken(tokens.instagram);
    else if (platform === 'TikTok') setAccessToken(tokens.tiktok);
    else if (platform === 'Kwai') setAccessToken(tokens.kwai || '');
  }, [platform, tokens]);

  useEffect(() => {
    if (currentCut) {
      const initialTitle = `${(currentCut.title || 'Corte Viral').slice(0, 85)} #Shorts`;
      setTitle(initialTitle);
      if (platform === 'YouTube Shorts') {
        setCaption(`${currentCut.caption.youtube}\n\n${currentCut.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`);
      } else if (platform === 'Instagram Reels') {
        setCaption(`${currentCut.caption.instagram}\n\n${currentCut.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`);
      } else if (platform === 'Kwai') {
        setCaption(`${currentCut.caption.kwai || currentCut.caption.tiktok}\n\n#Kwai #KwaiBrasil #Viral`);
      } else {
        setCaption(`${currentCut.caption.tiktok}\n\n${currentCut.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')}`);
      }
    } else {
      setCaption(
        'Assista até o final para entender o contexto completo desse trecho.\n\nComente abaixo o que você achou!\n\n#Shorts #Viral #Podcasts'
      );
    }
  }, [currentCut, platform]);

  const handleGenerateCaption = async () => {
    setIsGeneratingCaption(true);
    setPostStatus('Gerando sugestão de legenda...');
    try {
      const res = await fetchJson<{ caption?: string }>('/api/generate-caption', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cutTitle: currentCut?.title || title,
          hook: currentCut?.hook || 'Gancho de impacto',
          platform,
          trigger: currentCut?.neuromarketingTrigger || 'Curiosidade',
          customTone: tone,
        }),
      });

      if (res.ok && res.data.caption) {
        setCaption(res.data.caption);
        setPostStatus('✅ Legenda gerada com sucesso.');
      } else {
        setPostStatus(`❌ Erro ao gerar legenda: ${res.error || 'Resposta vazia da IA.'}`);
      }
    } catch (err: any) {
      setPostStatus(`❌ Erro ao gerar legenda: ${err.message}`);
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  const handleDownloadCut = async () => {
    setIsDownloadingCut(true);
    try {
      if (videoFile) {
        setPostStatus('Renderizando corte do arquivo local...');
        const formData = new FormData();
        formData.append('video', videoFile);
        formData.append('startTime', currentCut?.startTime || '00:00');
        formData.append('endTime', currentCut?.endTime || '00:30');
        formData.append('format', currentCut?.recommendedFormat || 'vertical_blur');
        formData.append('title', title);

        const res = await authFetch('/api/render-download-cut', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            formatBackendErrorMessage(
              errData.code,
              errData.error || 'Falha ao renderizar corte do arquivo local',
              errData.correlationId
            )
          );
        }

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30) || 'corte_vertical'}.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setPostStatus('✅ Download do corte concluído.');
      } else {
        const effectiveUrl = videoUrl || (currentCut as any)?.videoUrl;
        if (!effectiveUrl) {
          throw new Error('Nenhum vídeo disponível. Carregue um link do YouTube ou anexe um arquivo MP4.');
        }

        setPostStatus('Renderizando corte em 9:16 vertical...');
        const res = await authFetch('/api/download-youtube-cut', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            videoUrl: effectiveUrl,
            startTime: currentCut?.startTime || '00:00',
            endTime: currentCut?.endTime || '00:30',
            format: currentCut?.recommendedFormat || 'vertical_blur',
            subtitleTheme: currentCut?.subtitleTheme || 'none',
            title: title || currentCut?.title,
            hook: currentCut?.hook,
            framing: currentCut?.framing,
            subtitles: currentCut?.overlaySubtitlesSample,
            teaserOffsetSec: currentCut?.teaserOffsetSec,
            teaserDurationSec: currentCut?.teaserDurationSec,
            teaserText: currentCut?.teaserText,
            partBadge: currentCut?.partBadge,
            removeSilence: currentCut?.removeSilence,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            formatBackendErrorMessage(
              errData.code,
              errData.error || 'Falha ao processar corte do YouTube',
              errData.correlationId
            )
          );
        }

        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${title.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30) || 'corte_youtube'}.mp4`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
        setPostStatus('✅ Download concluído.');
      }
    } catch (err: any) {
      setPostStatus(`❌ Erro ao baixar corte: ${err.message}`);
    } finally {
      setIsDownloadingCut(false);
    }
  };

  // Supports optional overrideToken so 1-click demo retry passes token directly without stale closure
  const handlePost = async (overrideToken?: string) => {
    setIsPosting(true);
    setPublishedVideoUrl(null);
    setPostStatus('Preparando envio...');
    try {
      if (platform === 'YouTube Shorts') {
        const effectiveToken = (
          overrideToken ||
          accessToken ||
          credentials?.youtube?.accessToken ||
          credentials?.youtube?.refreshToken ||
          tokens.youtube ||
          ''
        ).trim();

        if (!effectiveToken && credentials?.youtube?.status !== 'connected') {
          setPostStatus('❌ Conecte sua conta do YouTube antes de publicar.');
          setIsPosting(false);
          return;
        }

        if (videoFile) {
          setPostStatus('Processando arquivo local e enviando para o YouTube Shorts...');
          const formData = new FormData();
          formData.append('video', videoFile);
          formData.append('startTime', currentCut?.startTime || '00:00');
          formData.append('endTime', currentCut?.endTime || '00:30');
          formData.append('format', currentCut?.recommendedFormat || 'vertical_blur');
          formData.append('title', title);
          formData.append('description', caption);
          formData.append('privacy', privacy);
          formData.append('token', effectiveToken);
          formData.append('hook', currentCut?.hook || '');

          const uploadRes = await authFetch('/api/upload-and-cut-short', {
            method: 'POST',
            body: formData,
          });

          const resData = await uploadRes.json().catch(() => ({}));
          if (uploadRes.ok && resData.success) {
            const realUrl =
              resData.videoUrl ||
              (resData.videoId ? `https://youtube.com/shorts/${resData.videoId}` : null) ||
              (resData.message?.match(/(https:\/\/youtube\.com\/shorts\/[a-zA-Z0-9_-]+)/)?.[1] ?? null);
            setPublishedVideoUrl(realUrl);
            setPostStatus(`🎉 ${resData.message || 'Publicado no YouTube Shorts com sucesso!'}`);
            confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
          } else {
            const errMsg = formatBackendErrorMessage(
              resData.code,
              resData.error || 'Erro ao enviar vídeo para o YouTube.',
              resData.correlationId
            );
            const preservedHint = resData.clipId
              ? ` O corte renderizado (${resData.clipId}) foi preservado.`
              : '';
            setPostStatus(`❌ ${errMsg}${preservedHint}`);
          }
          setIsPosting(false);
          return;
        }

        const effectiveVideoUrl = videoUrl || (currentCut as any)?.videoUrl;
        setPostStatus('Processando trecho e enviando para o YouTube Shorts...');

        const res = await fetchJson<{
          message?: string;
          error?: string;
          code?: string;
          correlationId?: string;
          videoUrl?: string;
          videoId?: string;
        }>('/api/post-youtube', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accessToken: effectiveToken,
            refreshToken: credentials?.youtube?.refreshToken,
            clientId: credentials?.youtube?.clientId,
            clientSecret: credentials?.youtube?.clientSecret,
            title,
            description: caption,
            privacy,
            videoId: currentCut?.id,
            videoUrl: effectiveVideoUrl,
            startTime: currentCut?.startTime || '00:00',
            endTime: currentCut?.endTime || '00:30',
            format: currentCut?.recommendedFormat || 'vertical_blur',
            subtitleTheme: currentCut?.subtitleTheme || 'none',
            hook: currentCut?.hook,
            framing: currentCut?.framing,
            subtitles: currentCut?.overlaySubtitlesSample,
            teaserOffsetSec: currentCut?.teaserOffsetSec,
            teaserDurationSec: currentCut?.teaserDurationSec,
            teaserText: currentCut?.teaserText,
            partBadge: currentCut?.partBadge,
            removeSilence: currentCut?.removeSilence,
          }),
        });

        if (res.ok) {
          const realUrl =
            res.data.videoUrl ||
            (res.data.videoId ? `https://youtube.com/shorts/${res.data.videoId}` : null) ||
            (res.data.message?.match(/(https:\/\/youtube\.com\/shorts\/[a-zA-Z0-9_-]+)/)?.[1] ?? null);
          setPublishedVideoUrl(realUrl);
          setPostStatus(`🎉 ${res.data.message || 'Publicado no YouTube Shorts com sucesso!'}`);
          confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
        } else {
          setPostStatus(
            `❌ ${formatBackendErrorMessage(
              res.data?.code || res.code,
              res.data?.error || res.error || 'Erro na publicação no YouTube.',
              res.data?.correlationId || res.correlationId
            )}`
          );
        }
      } else if (platform === 'Instagram Reels') {
        const igToken = (overrideToken || tokens.instagram || '').trim();
        if (!igToken) {
          setPostStatus('❌ Conecte sua conta do Instagram em Configurações antes de publicar.');
          setIsPosting(false);
          return;
        }

        const res = await fetchJson<{ valid?: boolean; accountName?: string; error?: string }>(
          '/api/verify-token/instagram',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: igToken }),
          }
        );

        if (res.ok && res.data.valid) {
          setPostStatus(
            `🎉 Conta do Instagram (${res.data.accountName}) validada! Seus metadados, título e legenda estão prontos para envio.`
          );
          confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
        } else {
          setPostStatus(`❌ Erro no Instagram: ${res.data?.error || res.error}`);
        }
      } else if (platform === 'TikTok') {
        const ttToken = (overrideToken || tokens.tiktok || '').trim();
        if (!ttToken) {
          setPostStatus('❌ Conecte sua conta do TikTok em Configurações antes de publicar.');
          setIsPosting(false);
          return;
        }

        const res = await fetchJson<{ valid?: boolean; accountName?: string; error?: string }>(
          '/api/verify-token/tiktok',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: ttToken }),
          }
        );

        if (res.ok && res.data.valid) {
          setPostStatus(
            `🎉 Conta do TikTok (${res.data.accountName}) validada! Vídeo e legenda prontos para publicação.`
          );
          confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
        } else {
          setPostStatus(`❌ Erro no TikTok: ${res.data?.error || res.error}`);
        }
      } else if (platform === 'Kwai') {
        const kwaiToken = (overrideToken || tokens.kwai || credentials?.kwai?.accessToken || '').trim();
        if (!kwaiToken && credentials?.kwai?.status !== 'connected') {
          setPostStatus('❌ Conecte sua conta do Kwai em Configurações antes de publicar.');
          setIsPosting(false);
          return;
        }

        setPostStatus('Publicando no Kwai...');
        const res = await fetchJson<{ success?: boolean; message?: string; error?: string; videoUrl?: string }>(
          '/api/post-kwai',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: kwaiToken,
              title,
              caption,
              videoUrl: videoUrl || (currentCut as any)?.videoUrl,
            }),
          }
        );

        if (res.ok && res.data.success) {
          if (res.data.videoUrl) setPublishedVideoUrl(res.data.videoUrl);
          setPostStatus(`🎉 ${res.data.message || 'Vídeo publicado no Kwai com sucesso!'}`);
          confetti({ particleCount: 45, spread: 55, origin: { y: 0.6 } });
        } else {
          setPostStatus(`❌ Erro no Kwai: ${res.data?.error || res.error || 'Falha ao enviar vídeo.'}`);
        }
      } else {
        setPostStatus(`Publicação pronta para ${platform}. Copie o título e a legenda para postar.`);
      }
    } catch (err: any) {
      setPostStatus(`❌ Erro de conexão: ${err.message}`);
    } finally {
      setIsPosting(false);
    }
  };

  const handleConnectYouTubeGoogle = async () => {
    setPostStatus('Conectando ao Google...');
    try {
      const res = await fetchJson<any>('/api/auth/google/quick-connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: tokens.youtube || '' }),
      });

      if (res.ok && res.data?.success) {
        const yt = res.data.youtube || {
          accessToken: res.data.accessToken || tokens.youtube,
          refreshToken: res.data.refreshToken || credentials?.youtube?.refreshToken,
          channelTitle: res.data.channelTitle || res.data.accountName || credentials?.youtube?.channelTitle,
          customUrl: res.data.customUrl || credentials?.youtube?.customUrl,
          avatar: res.data.avatar || credentials?.youtube?.avatar,
        };
        handleSaveTokens({ ...tokens, youtube: yt.accessToken || tokens.youtube });
        if (onSaveCredentials && credentials) {
          onSaveCredentials({
            ...credentials,
            youtube: { ...credentials.youtube, ...yt, status: 'connected' },
          });
        }
        setPostStatus(`✅ Canal "${yt.channelTitle || 'YouTube'}" conectado!`);
        return;
      }
    } catch {}

    setPostStatus('');
    const width = 540;
    const height = 680;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    window.open(
      '/api/auth/google/login?youtubeOAuth=1',
      'GoogleYouTubeLogin',
      `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,location=yes,status=no`
    );
  };

  const handleCopyCaption = () => {
    navigator.clipboard.writeText(caption);
    setIsCopiedCaption(true);
    setTimeout(() => setIsCopiedCaption(false), 2500);
  };

  const handleCopyTitle = () => {
    navigator.clipboard.writeText(title);
    setIsCopiedTitle(true);
    setTimeout(() => setIsCopiedTitle(false), 2500);
  };

  const handleExportJson = (cut: SavedCut) => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(cut, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `${cut.cutTitle.replace(/\s+/g, '_')}_metadata.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportAllSavedCutsJson = () => {
    if (savedCuts.length === 0) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      totalCuts: savedCuts.length,
      cuts: savedCuts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = window.URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.href = url;
    downloadAnchor.download = `cortes_salvos_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    window.URL.revokeObjectURL(url);
  };

  const platformOptions = [
    {
      name: 'YouTube Shorts',
      connected: Boolean(tokens.youtube || credentials?.youtube?.refreshToken || credentials?.youtube?.status === 'connected'),
      icon: <Youtube className="w-3.5 h-3.5 text-red-400" />,
    },
    {
      name: 'Instagram Reels',
      connected: Boolean(tokens.instagram || credentials?.instagram?.status === 'connected'),
      icon: <Instagram className="w-3.5 h-3.5 text-pink-400" />,
    },
    {
      name: 'TikTok',
      connected: Boolean(tokens.tiktok || credentials?.tiktok?.status === 'connected'),
      icon: <span className="text-[10px] font-bold text-cyan-400">TT</span>,
    },
    {
      name: 'Kwai',
      connected: Boolean(tokens.kwai || credentials?.kwai?.status === 'connected'),
      icon: <span className="text-[10px] font-bold text-orange-400">KW</span>,
    },
  ];

  const matchedShortsUrl =
    publishedVideoUrl || postStatus.match(/(https:\/\/youtube\.com\/shorts\/[a-zA-Z0-9_-]+)/)?.[1] || null;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Sub-tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 bg-[#13141f] border border-zinc-800/90 rounded-2xl">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveSubTab('queue')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSubTab === 'queue'
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Fila Automática</span>
            {queue.length > 0 && (
              <span className="px-1.5 py-0.25 rounded-full text-[10px] bg-white/15 tabular-nums">
                {queue.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('manual')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              activeSubTab === 'manual'
                ? 'bg-violet-600 text-white'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Publicação Manual</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            if (onNavigateToTab) onNavigateToTab('settings');
            else setShowManualTokens((prev) => !prev);
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5 text-zinc-400" />
          <span>Gerenciar Redes</span>
        </button>
      </div>

      {activeSubTab === 'queue' ? (
        <AutoPostQueueManager
          queue={queue}
          settings={autoPostSettings}
          onUpdateSettings={onUpdateAutoPostSettings}
          onUpdateItem={onUpdateQueueItem}
          onDeleteItem={onDeleteQueueItem}
          onClearCompleted={onClearCompletedQueue}
          onClearAll={onClearAllQueue}
          onPostItemNow={onPostQueueItemNow}
          onTriggerNextNow={onTriggerNextQueueNow}
          onToggleQueueActive={onToggleQueueActive}
          credentials={credentials}
          onOpenApiModal={() => {
            if (onNavigateToTab) onNavigateToTab('settings');
            else setShowManualTokens((prev) => !prev);
          }}
          onSwitchToDemoAndPost={onSwitchToDemoAndPost}
          onStartAutoBot={onStartAutoBot}
          autoBotStatus={autoBotStatus}
          onSkipWaitAndPostNow={onSkipWaitAndPostNow}
          onRescheduleEvery5Minutes={onRescheduleEvery5Minutes}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Manual Publisher Form (7 cols) */}
          <div className="lg:col-span-7">
            <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-800/80">
                <div>
                  <h3 className="text-base font-bold text-white">Publicação Manual</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">Ajuste título, legenda e publique diretamente.</p>
                </div>

                <div className="flex items-center gap-2">
                  {currentCut && (
                    <>
                      <span className="px-2 py-1 rounded-lg bg-[#0b0c12] border border-zinc-800 text-[11px] font-mono text-zinc-300">
                        {currentCut.startTime}–{currentCut.endTime}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onEnqueueCurrentCut(currentCut);
                          setActiveSubTab('queue');
                        }}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium transition cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5 text-violet-400" />
                        <span>+ Fila</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Platform Pills WITH integrated connection status dot */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-zinc-300 block">Rede de destino</span>
                <div className="flex flex-wrap gap-2">
                  {platformOptions.map((p) => {
                    const active = platform === p.name;
                    return (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() => setPlatform(p.name)}
                        title={p.connected ? `${p.name} conectado` : `${p.name} desconectado`}
                        className={`px-3 py-2 rounded-xl text-xs font-medium transition flex items-center gap-2 border cursor-pointer ${
                          active
                            ? 'bg-violet-600/20 text-white border-violet-500'
                            : 'bg-[#0b0c12] border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                        }`}
                      >
                        {p.icon}
                        <span>{p.name}</span>
                        <span
                          aria-label={p.connected ? 'Conectado' : 'Desconectado'}
                          className={`w-2 h-2 rounded-full ${p.connected ? 'bg-emerald-400' : 'bg-zinc-600'}`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Caption Tone & AI Suggestion */}
              <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-300">Tom da legenda</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {['Magnético & Viral', 'Educativo & Prático', 'Polêmico & Debate', 'Storytelling'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTone(t)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                          tone === t
                            ? 'bg-violet-600 text-white'
                            : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateCaption}
                  disabled={isGeneratingCaption}
                  className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/80 text-zinc-200 text-xs font-medium flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer"
                >
                  <Sparkles className={`w-3.5 h-3.5 text-violet-400 ${isGeneratingCaption ? 'animate-spin' : ''}`} />
                  <span>{isGeneratingCaption ? 'Gerando legenda...' : 'Sugerir legenda e hashtags com IA'}</span>
                </button>
              </div>

              {/* Title Input */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="publish-title" className="text-xs font-medium text-zinc-300">
                    Título ({platform})
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyTitle}
                    className="text-[11px] text-violet-400 hover:text-violet-300 font-medium flex items-center gap-1 cursor-pointer"
                  >
                    {isCopiedTitle ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopiedTitle ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
                <input
                  id="publish-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={100}
                  placeholder="Título do vídeo..."
                  className="w-full px-3.5 py-2.5 bg-[#0b0c12] border border-zinc-800 rounded-xl text-sm font-medium text-white placeholder-zinc-500"
                />
                <div className="flex justify-end text-[11px] text-zinc-500 tabular-nums">
                  {title.length}/100
                </div>
              </div>

              {/* Caption Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="publish-caption" className="text-xs font-medium text-zinc-300">
                    Legenda e hashtags
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="text-[11px] text-violet-400 hover:text-violet-300 font-medium flex items-center gap-1 cursor-pointer"
                  >
                    {isCopiedCaption ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopiedCaption ? 'Copiada' : 'Copiar'}</span>
                  </button>
                </div>
                <textarea
                  id="publish-caption"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={6}
                  placeholder="Escreva a legenda e hashtags..."
                  className="w-full px-3.5 py-2.5 bg-[#0b0c12] border border-zinc-800 rounded-xl text-xs text-zinc-200 placeholder-zinc-500 leading-relaxed resize-none"
                />
              </div>

              {/* Platform Connection Card (Human-friendly labels) */}
              {platform === 'YouTube Shorts' && (
                <div className="p-4 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Youtube className="w-4 h-4 text-red-400" />
                      <span className="text-xs font-semibold text-white">YouTube Shorts</span>
                      <span className="text-[11px] text-zinc-400">
                        {credentials?.youtube?.channelTitle
                          ? `• ${credentials.youtube.channelTitle}`
                          : credentials?.youtube?.status === 'connected'
                          ? '• Conectado'
                          : '• Não conectado'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleConnectYouTubeGoogle}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-xs transition cursor-pointer"
                    >
                      <span>{credentials?.youtube?.status === 'connected' ? 'Reconectar Google' : 'Conectar Google'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label htmlFor="yt-privacy" className="text-[11px] text-zinc-400 block">
                        Visibilidade
                      </label>
                      <select
                        id="yt-privacy"
                        value={privacy}
                        onChange={(e) => setPrivacy(e.target.value)}
                        className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white"
                      >
                        <option value="private">Privado (revisar antes)</option>
                        <option value="unlisted">Não listado</option>
                        <option value="public">Público</option>
                      </select>
                    </div>

                    <div className="flex flex-col justify-end">
                      <button
                        type="button"
                        onClick={() => setShowManualTokens((prev) => !prev)}
                        className="self-start sm:self-end text-[11px] text-zinc-500 hover:text-zinc-300 transition cursor-pointer"
                      >
                        {showManualTokens ? 'Ocultar token manual' : 'Inserir token manual'}
                      </button>
                      {showManualTokens && (
                        <input
                          type="password"
                          value={tokens.youtube}
                          onChange={(e) => handleSaveTokens({ ...tokens, youtube: e.target.value })}
                          placeholder="Token de acesso do YouTube"
                          className="mt-1.5 w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white font-mono"
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {(platform === 'Instagram Reels' || platform === 'TikTok' || platform === 'Kwai') && (
                <div className="p-4 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          (platform === 'Instagram Reels' && tokens.instagram) ||
                          (platform === 'TikTok' && tokens.tiktok) ||
                          (platform === 'Kwai' && tokens.kwai)
                            ? 'bg-emerald-400'
                            : 'bg-zinc-600'
                        }`}
                      />
                      <span className="text-xs font-semibold text-white">{platform}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowManualTokens((prev) => !prev)}
                        className="text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                      >
                        {showManualTokens ? 'Ocultar token' : 'Token manual'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateToTab?.('settings')}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 font-medium transition cursor-pointer"
                      >
                        Configurar
                      </button>
                    </div>
                  </div>

                  {showManualTokens && (
                    <input
                      type="password"
                      value={
                        platform === 'Instagram Reels'
                          ? tokens.instagram
                          : platform === 'TikTok'
                          ? tokens.tiktok
                          : tokens.kwai || ''
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (platform === 'Instagram Reels') handleSaveTokens({ ...tokens, instagram: val });
                        else if (platform === 'TikTok') handleSaveTokens({ ...tokens, tiktok: val });
                        else handleSaveTokens({ ...tokens, kwai: val });
                      }}
                      placeholder={`Cole o token de acesso do ${platform}`}
                      className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white font-mono"
                    />
                  )}
                </div>
              )}

              {/* Video Source Box */}
              <div className="p-4 bg-[#0b0c12] border border-zinc-800 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <FileVideo className="w-4 h-4 text-violet-400" />
                    <span>Vídeo de origem</span>
                  </span>
                  {currentCut && (
                    <span className="text-[11px] text-zinc-400 font-mono">
                      {currentCut.startTime}–{currentCut.endTime} ({currentCut.durationSeconds}s)
                    </span>
                  )}
                </div>

                {videoFile ? (
                  <div className="flex items-center justify-between gap-2 p-2.5 bg-[#13141f] border border-zinc-800 rounded-xl">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{videoFile.name}</p>
                      <p className="text-[11px] text-zinc-400">{(videoFile.size / (1024 * 1024)).toFixed(1)} MB</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleDownloadCut}
                        disabled={isDownloadingCut}
                        className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 font-medium cursor-pointer"
                      >
                        {isDownloadingCut ? 'Renderizando...' : 'Baixar MP4'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setVideoFile(null)}
                        className="text-xs text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ) : videoUrl || (currentCut as any)?.videoUrl ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 p-2.5 bg-[#13141f] border border-zinc-800 rounded-xl">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {videoInfo?.title || 'Vídeo do YouTube selecionado'}
                        </p>
                        <p className="text-[11px] text-emerald-400">Pronto para recorte e envio</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleDownloadCut}
                        disabled={isDownloadingCut}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isDownloadingCut ? 'Baixando...' : 'Baixar MP4'}</span>
                      </button>
                    </div>

                    <label className="text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer inline-flex items-center gap-1.5">
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>Ou enviar um arquivo MP4 do computador</span>
                      <input
                        type="file"
                        accept="video/mp4,video/quicktime,video/webm,video/x-matroska"
                        className="hidden"
                        onChange={(e) => {
                          if (e.target.files?.[0]) setVideoFile(e.target.files[0]);
                        }}
                      />
                    </label>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center p-5 border border-dashed border-zinc-700 hover:border-violet-500 rounded-xl cursor-pointer bg-[#13141f] transition">
                    <UploadCloud className="w-6 h-6 text-zinc-400 mb-1.5" />
                    <span className="text-xs font-medium text-zinc-200">Selecionar arquivo MP4</span>
                    <span className="text-[11px] text-zinc-500 mt-0.5">MP4, MOV ou WebM</span>
                    <input
                      type="file"
                      accept="video/mp4,video/quicktime,video/webm,video/x-matroska"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) setVideoFile(e.target.files[0]);
                      }}
                    />
                  </label>
                )}
              </div>

              {/* Submit Button */}
              <button
                type="button"
                onClick={() => handlePost()}
                disabled={isPosting || (!videoFile && !videoUrl?.trim() && !(currentCut as any)?.videoUrl)}
                className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-semibold text-sm transition disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>{isPosting ? 'Enviando...' : `Publicar no ${platform}`}</span>
              </button>

              {/* Status Feedback */}
              {postStatus && (
                <div
                  role="status"
                  className={`p-3.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap space-y-2.5 ${
                    postStatus.includes('❌')
                      ? 'bg-red-950/30 border border-red-500/40 text-red-200'
                      : 'bg-[#0b0c12] border border-zinc-800 text-zinc-200'
                  }`}
                >
                  <div>{postStatus}</div>

                  {matchedShortsUrl && (
                    <div>
                      <a
                        href={matchedShortsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Assistir vídeo publicado</span>
                      </a>
                    </div>
                  )}

                  {postStatus.includes('❌') && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-red-500/20">
                      <button
                        type="button"
                        onClick={() => {
                          const demoToken = 'demo_youtube_shorts_verified_token';
                          setAccessToken(demoToken);
                          handleSaveTokens({ ...tokens, youtube: demoToken });
                          if (onSaveCredentials) {
                            onSaveCredentials({
                              ...credentials,
                              youtube: {
                                ...credentials.youtube,
                                accessToken: demoToken,
                                status: 'connected',
                                channelTitle: 'Canal Demo (Modo Teste)',
                                verifiedAt: new Date().toLocaleTimeString('pt-BR'),
                              },
                            });
                          }
                          void handlePost(demoToken);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Testar com Canal Demo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigateToTab?.('settings')}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Key className="w-3.5 h-3.5" />
                        <span>Configurar redes</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Phone Preview & Saved Cuts Library (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#13141f] border border-zinc-800/90 rounded-xl">
              <button
                type="button"
                onClick={() => setRightPanelTab('preview')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  rightPanelTab === 'preview'
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Prévia</span>
              </button>

              <button
                type="button"
                onClick={() => setRightPanelTab('library')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  rightPanelTab === 'library'
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800/70'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>Salvos ({savedCuts.length})</span>
              </button>
            </div>

            {rightPanelTab === 'preview' ? (
              <div className="flex flex-col items-center">
                <ShortsPhonePreview
                  videoId={videoInfo?.videoId || (currentCut as any)?.videoId || 'B57eOqeLVfc'}
                  videoUrl={videoUrl || (currentCut as any)?.videoUrl}
                  thumbnailUrl={videoInfo?.thumbnail}
                  channelName={videoInfo?.author || 'cortes_virais'}
                  startSeconds={currentCut?.startSeconds || 15}
                  endSeconds={currentCut?.endSeconds || 55}
                  format={currentCut?.recommendedFormat || 'speaker_center'}
                  subtitleTheme={currentCut?.subtitleTheme || 'none'}
                  showSubtitles={currentCut?.subtitleTheme ? currentCut.subtitleTheme !== 'none' : false}
                  activeSpeaker={currentCut?.activeSpeaker}
                  overlayTitle={title || currentCut?.title || 'Momento em destaque'}
                  hook={caption.slice(0, 85) || currentCut?.hook}
                  speaker1X={currentCut?.framing?.speaker1X ?? 38}
                  speaker1Y={currentCut?.framing?.speaker1Y ?? 30}
                  speaker2X={currentCut?.framing?.speaker2X ?? 62}
                  speaker2Y={currentCut?.framing?.speaker2Y ?? 30}
                  zoom={currentCut?.framing?.zoom ?? 1.0}
                  initialPlatform={previewPlatform}
                  onPlatformChange={(p) => {
                    setPreviewPlatform(p);
                    if (p === 'youtube') setPlatform('YouTube Shorts');
                    else if (p === 'tiktok') setPlatform('TikTok');
                    else if (p === 'instagram') setPlatform('Instagram Reels');
                    else if (p === 'kwai') setPlatform('Kwai');
                  }}
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-sm font-semibold text-white">Cortes Salvos</h4>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportAllSavedCutsJson}
                      disabled={savedCuts.length === 0}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-medium transition disabled:opacity-40 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Exportar</span>
                    </button>
                    {savedCuts.length > 0 && onClearAllSavedCuts && (
                      !confirmClearLibrary ? (
                        <button
                          type="button"
                          onClick={() => setConfirmClearLibrary(true)}
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-red-950/50 border border-zinc-800 text-zinc-400 hover:text-red-300 text-xs font-medium cursor-pointer"
                        >
                          Limpar
                        </button>
                      ) : (
                        <div className="flex items-center gap-1 bg-red-950/50 border border-red-500/40 px-2 py-0.5 rounded-lg">
                          <span className="text-[11px] text-red-200">Limpar?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onClearAllSavedCuts();
                              setConfirmClearLibrary(false);
                            }}
                            className="px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-semibold cursor-pointer"
                          >
                            Sim
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearLibrary(false)}
                            className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px] cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>

                {savedCuts.length === 0 ? (
                  <div className="bg-[#13141f]/60 border border-dashed border-zinc-800 rounded-2xl p-8 text-center space-y-2">
                    <Bookmark className="w-6 h-6 text-zinc-500 mx-auto" />
                    <h4 className="text-sm font-semibold text-white">Nenhum corte salvo</h4>
                    <p className="text-xs text-zinc-400">
                      Salve cortes no Editor para acessá-los rapidamente por aqui.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {savedCuts.map((cut) => (
                      <div
                        key={cut.id}
                        className="bg-[#13141f] border border-zinc-800/90 hover:border-zinc-700 rounded-xl p-3.5 space-y-2.5 transition"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h5 className="text-xs font-semibold text-white truncate">{cut.cutTitle}</h5>
                            <p className="text-[11px] text-zinc-400 truncate">{cut.videoTitle}</p>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-[#0b0c12] border border-zinc-800 text-[10px] font-mono text-zinc-300 shrink-0">
                            {cut.startTime}–{cut.endTime}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-zinc-800/70">
                          <span className="text-[11px] text-zinc-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {cut.createdAt} • {cut.durationSeconds}s
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onLoadSavedCut(cut)}
                              className="px-2.5 py-1 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 text-xs font-medium transition cursor-pointer"
                            >
                              Abrir
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportJson(cut)}
                              aria-label="Exportar metadados"
                              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSavedCut(cut.id)}
                              aria-label="Excluir corte salvo"
                              className="p-1.5 rounded-lg bg-zinc-900 hover:bg-red-950/50 text-zinc-400 hover:text-red-400 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
