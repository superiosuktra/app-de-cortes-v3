import React, { useState, useEffect, useRef } from 'react';
import {
  RefreshCw,
  Download,
  Upload,
  Check,
  ArrowLeft,
  Share2,
  Cpu,
  Bell,
} from 'lucide-react';
import { PlatformCredentials, AiProviderConfig } from '../types';
import { TikTokReviewGuideModal } from './TikTokReviewGuideModal';
import { LegalPagesModal } from './LegalPagesModal';
import { fetchJson, authFetch } from '../utils/api';
import { PWAInstallButton } from './PWAInstallButton';
import { AiProviderSettingsCard } from './settings/AiProviderSettingsCard';
import { YouTubeSettingsCard } from './settings/YouTubeSettingsCard';
import { SocialPlatformsSettingsCard } from './settings/SocialPlatformsSettingsCard';
import { WebhookSettingsCard } from './settings/WebhookSettingsCard';

interface ConnectionSettingsProps {
  credentials: PlatformCredentials;
  onSaveCredentials: (newCreds: PlatformCredentials) => void;
  onNavigateToTab?: (tab: 'trending' | 'analyze' | 'editor' | 'publish') => void;
}

export interface PlatformTestResult {
  success: boolean;
  message: string;
  details?: any;
  isAuthCode?: boolean;
  hint?: string;
}

const DEFAULT_CREDS: PlatformCredentials = {
  youtube: {
    accessToken: '',
    clientId: '',
    clientSecret: '',
    status: 'disconnected',
  },
  instagram: {
    accessToken: '',
    businessAccountId: '',
    appId: '',
    appSecret: '',
    status: 'disconnected',
  },
  tiktok: {
    accessToken: '',
    clientKey: '',
    clientSecret: '',
    status: 'disconnected',
  },
  kwai: {
    accessToken: '',
    appId: '',
    appSecret: '',
    status: 'disconnected',
  },
  aiConfig: {
    provider: 'gemini',
    ollamaEndpoint: 'http://localhost:11434',
    ollamaModel: 'llama3:8b',
    activeModel: 'gemini-3.8-flash',
    status: 'connected',
    latencyMs: 0,
  },
};

export const ConnectionSettings: React.FC<ConnectionSettingsProps> = ({
  credentials,
  onSaveCredentials,
  onNavigateToTab,
}) => {
  const [settingsSubTab, setSettingsSubTab] = useState<'social' | 'ai' | 'app'>('social');
  const [creds, setCreds] = useState<PlatformCredentials>(credentials || DEFAULT_CREDS);
  const credsRef = useRef<PlatformCredentials>(creds);
  credsRef.current = creds;

  const [showTokens, setShowTokens] = useState<{ [key: string]: boolean }>({
    youtube: false,
    instagram: false,
    tiktok: false,
    kwai: false,
  });
  const [testingPlatform, setTestingPlatform] = useState<string | null>(null);
  const [isTestingAll, setIsTestingAll] = useState<boolean>(false);
  const [testResults, setTestResults] = useState<{ [key: string]: PlatformTestResult }>({});
  const [copiedScope, setCopiedScope] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string>('');
  const [isTikTokGuideOpen, setIsTikTokGuideOpen] = useState<boolean>(false);
  const [isLegalModalOpen, setIsLegalModalOpen] = useState<boolean>(false);
  const [legalModalTab, setLegalModalTab] = useState<'privacy' | 'terms' | 'hosting'>('privacy');
  const [isGooglePopupOpen, setIsGooglePopupOpen] = useState<boolean>(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState<boolean>(false);
  const [googleQuickPasteInput, setGoogleQuickPasteInput] = useState<string>('');
  const [geminiApiKey, setGeminiApiKey] = useState<string>('');
  const [geminiStatus, setGeminiStatus] = useState<{
    configured: boolean;
    model: string;
    testing: boolean;
    message?: string;
  }>({
    configured: false,
    model: 'gemini-3.8-flash',
    testing: false,
  });

  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(
    creds.aiConfig || {
      provider: 'gemini',
      ollamaEndpoint: 'http://localhost:11434',
      ollamaModel: 'llama3:8b',
      activeModel: 'gemini-3.8-flash',
      status: 'connected',
      latencyMs: 0,
    }
  );
  const [isTestingLocalAi, setIsTestingLocalAi] = useState<boolean>(false);
  const [localAiFeedback, setLocalAiFeedback] = useState<{
    success: boolean;
    message: string;
    latencyMs?: number;
    models?: string[];
  } | null>(null);

  const [discordWebhookUrl, setDiscordWebhookUrl] = useState<string>(creds.webhooks?.discordWebhookUrl || '');
  const [telegramBotToken, setTelegramBotToken] = useState<string>(creds.webhooks?.telegramBotToken || '');
  const [telegramChatId, setTelegramChatId] = useState<string>(creds.webhooks?.telegramChatId || '');
  const [isTestingWebhook, setIsTestingWebhook] = useState<boolean>(false);
  const [webhookFeedback, setWebhookFeedback] = useState<string>('');

  const handleSetTestResult = (platform: string, result: PlatformTestResult) => {
    setTestResults((prev) => ({ ...prev, [platform]: result }));
  };

  useEffect(() => {
    authFetch('/api/gemini/status')
      .then((r) => r.json())
      .then((res) => {
        setGeminiStatus((prev) => ({
          ...prev,
          configured: Boolean(res.configured),
          model: res.model || 'gemini-3.8-flash',
        }));
        if (res.aiConfig) {
          setAiConfig((prev) => ({ ...prev, ...res.aiConfig }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (credentials) {
      setCreds(credentials);
      credsRef.current = credentials;
      if (credentials.webhooks) {
        if (credentials.webhooks.discordWebhookUrl !== undefined) {
          setDiscordWebhookUrl(credentials.webhooks.discordWebhookUrl);
        }
        if (credentials.webhooks.telegramBotToken !== undefined) {
          setTelegramBotToken(credentials.webhooks.telegramBotToken);
        }
        if (credentials.webhooks.telegramChatId !== undefined) {
          setTelegramChatId(credentials.webhooks.telegramChatId);
        }
      }
    }
  }, [credentials]);

  // Listen for BOTH GOOGLE_AUTH_SUCCESS and GOOGLE_OAUTH_SUCCESS with strict origin check
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }
      if (event.data && (event.data.type === 'GOOGLE_AUTH_SUCCESS' || event.data.type === 'GOOGLE_OAUTH_SUCCESS')) {
        setIsGooglePopupOpen(false);
        setIsConnectingGoogle(false);
        authFetch('/api/settings/credentials')
          .then((r) => r.json())
          .then((res) => {
            if (res.credentials) {
              setCreds((prev) => {
                const next = { ...prev, ...res.credentials };
                credsRef.current = next;
                onSaveCredentials(next);
                return next;
              });
            }
          })
          .catch(() => {});
        setSaveFeedback('Canal conectado via Google com sucesso.');
        setTimeout(() => setSaveFeedback(''), 4000);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onSaveCredentials]);

  const handleTestLocalAi = async () => {
    setIsTestingLocalAi(true);
    setLocalAiFeedback(null);
    try {
      const res = await authFetch('/api/ai/test-local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endpoint: aiConfig.ollamaEndpoint || 'http://localhost:11434',
          model: aiConfig.ollamaModel || 'llama3:8b',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setLocalAiFeedback({
          success: true,
          message: data.message || `Conectado com sucesso (${data.latencyMs}ms).`,
          latencyMs: data.latencyMs,
          models: data.models,
        });
        const updatedAi: AiProviderConfig = {
          ...aiConfig,
          status: 'connected',
          latencyMs: data.latencyMs,
        };
        setAiConfig(updatedAi);
        setCreds((prev) => {
          const updated = { ...prev, aiConfig: updatedAi };
          credsRef.current = updated;
          onSaveCredentials(updated);
          return updated;
        });
      } else {
        setLocalAiFeedback({
          success: false,
          message: data.error || 'Falha ao conectar no Ollama.',
          latencyMs: data.latencyMs,
        });
      }
    } catch (err: any) {
      setLocalAiFeedback({
        success: false,
        message: err.message || 'Erro de conexão.',
      });
    } finally {
      setIsTestingLocalAi(false);
    }
  };

  const handleVerifyGemini = async () => {
    setGeminiStatus((prev) => ({ ...prev, testing: true, message: '' }));
    try {
      const res = await fetchJson<any>('/api/gemini/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: geminiApiKey }),
      });
      if (res.ok && res.data?.valid) {
        setGeminiStatus({
          configured: true,
          model: res.data.model || 'gemini-3.8-flash',
          testing: false,
          message: '✅ Conectado ao Google AI Studio.',
        });
      } else {
        setGeminiStatus((prev) => ({
          ...prev,
          testing: false,
          message: `❌ ${res.data?.error || 'Chave inválida.'}`,
        }));
      }
    } catch (err: any) {
      setGeminiStatus((prev) => ({
        ...prev,
        testing: false,
        message: `❌ ${err.message}`,
      }));
    }
  };

  const handleTestWebhook = async () => {
    setIsTestingWebhook(true);
    setWebhookFeedback('');
    try {
      const res = await authFetch('/api/webhook/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          discordWebhookUrl,
          telegramBotToken,
          telegramChatId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setWebhookFeedback(data.message || 'Notificação enviada com sucesso.');
      } else {
        setWebhookFeedback(`Aviso: ${data.error || data.message || 'Falha ao disparar webhook.'}`);
      }
    } catch (err: any) {
      setWebhookFeedback(`Erro: ${err.message}`);
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const openGoogleAuthPopup = () => {
    const width = 540;
    const height = 680;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;
    const params = new URLSearchParams();
    params.set('youtubeOAuth', '1');
    if (credsRef.current.youtube.clientId) params.set('clientId', credsRef.current.youtube.clientId);
    if (credsRef.current.youtube.clientSecret) params.set('clientSecret', credsRef.current.youtube.clientSecret);

    window.open(
      `/api/auth/google/login?${params.toString()}`,
      'GoogleYouTubeLogin',
      `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,location=yes,status=no`
    );
    setIsGooglePopupOpen(true);
  };

  // Accept res.data?.success cleanly (supporting both nested res.data.youtube and flat fields)
  const handleGoogleQuickConnect = async (rawInput?: string, openPopupIfNeeded = false) => {
    setIsConnectingGoogle(true);
    try {
      const res = await fetchJson<any>('/api/auth/google/quick-connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: rawInput || '' }),
      });

      if (res.ok && res.data?.success) {
        const yt = res.data.youtube || {
          accessToken: res.data.accessToken || credsRef.current.youtube.accessToken,
          refreshToken: res.data.refreshToken || credsRef.current.youtube.refreshToken,
          channelTitle: res.data.channelTitle || res.data.accountName || credsRef.current.youtube.channelTitle,
          customUrl: res.data.customUrl || credsRef.current.youtube.customUrl,
          avatar: res.data.avatar || credsRef.current.youtube.avatar,
          verifiedAt: new Date().toLocaleTimeString('pt-BR'),
        };

        setCreds((prev) => {
          const updated: PlatformCredentials = {
            ...prev,
            youtube: {
              ...prev.youtube,
              ...yt,
              status: 'connected',
            },
          };
          credsRef.current = updated;
          onSaveCredentials(updated);
          return updated;
        });

        setIsGooglePopupOpen(false);
        setGoogleQuickPasteInput('');
        setSaveFeedback(res.data.message || 'Canal conectado com sucesso.');
        handleSetTestResult('youtube', {
          success: true,
          message: `Conectado: ${yt.channelTitle || res.data.accountName || 'Canal YouTube'}`,
          details: 'Renovação automática ativa.',
        });
        setTimeout(() => setSaveFeedback(''), 4500);
        return true;
      }

      if (openPopupIfNeeded) {
        openGoogleAuthPopup();
      } else if (rawInput) {
        setSaveFeedback(res.data?.error || 'Código inválido ou expirado.');
      }
      return false;
    } catch {
      if (openPopupIfNeeded) openGoogleAuthPopup();
      return false;
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  useEffect(() => {
    if (!isGooglePopupOpen) return;
    const handleFocus = async () => {
      try {
        const clipText = (await navigator.clipboard.readText())?.trim() || '';
        if (
          clipText.includes('code=4/') ||
          clipText.includes('code=4%2F') ||
          clipText.startsWith('4/0') ||
          clipText.startsWith('1//0') ||
          clipText.startsWith('ya29.')
        ) {
          await handleGoogleQuickConnect(clipText, false);
        }
      } catch {}
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isGooglePopupOpen]);

  const handleCopyScope = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedScope(text);
    setTimeout(() => setCopiedScope(null), 2000);
  };

  const handleTestPlatform = async (platform: 'youtube' | 'instagram' | 'tiktok' | 'kwai') => {
    const current = credsRef.current;
    const token = current[platform]?.accessToken;
    const refreshToken = (current[platform] as any)?.refreshToken;

    if (!token?.trim() && !(platform === 'youtube' && refreshToken?.trim())) {
      handleSetTestResult(platform, {
        success: false,
        message: 'Conecte sua conta ou informe o token antes de testar.',
      });
      return;
    }

    setTestingPlatform(platform);
    try {
      const res = await fetchJson<any>(`/api/verify-token/${platform}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: (token || '').trim(),
          refreshToken,
          clientId: (current[platform] as any)?.clientId,
          clientSecret: (current[platform] as any)?.clientSecret || (current[platform] as any)?.appSecret,
        }),
      });

      const data = res.data || {};

      if (res.ok && data.valid) {
        setCreds((prev) => {
          const platformUpdate: any = {
            ...(prev[platform] || {}),
            accessToken: data.accessToken || prev[platform]?.accessToken || '',
            status: 'connected' as const,
            avatar: data.avatar || (prev[platform] as any)?.avatar,
            verifiedAt: new Date().toLocaleTimeString('pt-BR'),
          };

          if (platform === 'youtube') {
            platformUpdate.channelTitle = data.accountName || prev.youtube?.channelTitle;
            if (data.refreshToken) platformUpdate.refreshToken = data.refreshToken;
            if (data.customUrl) platformUpdate.customUrl = data.customUrl;
          } else if (platform === 'instagram') {
            platformUpdate.accountName = data.accountName || prev.instagram?.accountName;
          } else if (platform === 'tiktok') {
            platformUpdate.displayName = data.accountName || prev.tiktok?.displayName;
          } else if (platform === 'kwai') {
            platformUpdate.accountName = data.accountName || prev.kwai?.accountName || '@kwai_criador';
          }

          const updated = { ...prev, [platform]: platformUpdate };
          credsRef.current = updated;
          onSaveCredentials(updated);
          return updated;
        });

        handleSetTestResult(platform, {
          success: true,
          message: `Conectado: ${data.accountName || 'Conta ativa'}`,
          details: data.details,
        });
      } else {
        setCreds((prev) => {
          const updated = {
            ...prev,
            [platform]: {
              ...(prev[platform] || {}),
              status: 'error' as const,
            },
          };
          credsRef.current = updated;
          onSaveCredentials(updated);
          return updated;
        });

        handleSetTestResult(platform, {
          success: false,
          message: data.error || res.error || 'Token inválido ou expirado.',
          isAuthCode: Boolean(data.isAuthCode),
          hint: data.hint,
        });
      }
    } catch (e: any) {
      handleSetTestResult(platform, {
        success: false,
        message: `Erro na verificação: ${e.message}`,
      });
    } finally {
      setTestingPlatform(null);
    }
  };

  // Sequential test avoids race conditions and preserves every platform's updated state
  const handleTestAll = async () => {
    setIsTestingAll(true);
    try {
      const current = credsRef.current;
      const targets: ('youtube' | 'instagram' | 'tiktok' | 'kwai')[] = [];
      if (current.youtube?.accessToken || current.youtube?.refreshToken) targets.push('youtube');
      if (current.instagram?.accessToken) targets.push('instagram');
      if (current.tiktok?.accessToken) targets.push('tiktok');
      if (current.kwai?.accessToken) targets.push('kwai');

      for (const platform of targets) {
        await handleTestPlatform(platform);
      }
    } finally {
      setIsTestingAll(false);
    }
  };

  const handleDisconnect = (platform: 'youtube' | 'instagram' | 'tiktok' | 'kwai') => {
    setCreds((prev) => {
      const updated = {
        ...prev,
        [platform]: {
          accessToken: '',
          clientId: '',
          clientSecret: '',
          status: 'disconnected' as const,
          channelTitle: '',
          accountName: '',
          displayName: '',
          avatar: '',
          verifiedAt: '',
        },
      };
      credsRef.current = updated;
      onSaveCredentials(updated);
      return updated;
    });
    handleSetTestResult(platform, {
      success: false,
      message: 'Conta desconectada.',
    });
  };

  const handleActivateDemoYouTube = () => {
    const demoToken = 'demo_youtube_shorts_verified_token';
    setCreds((prev) => {
      const updated: PlatformCredentials = {
        ...prev,
        youtube: {
          accessToken: demoToken,
          clientId: 'demo-client-id.apps.googleusercontent.com',
          clientSecret: 'demo-client-secret',
          status: 'connected',
          channelTitle: 'Canal YouTube (Modo Teste)',
          accountName: '@canal.demonstracao',
          avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=100&auto=format&fit=crop&q=60',
          verifiedAt: new Date().toLocaleTimeString('pt-BR'),
        },
      };
      credsRef.current = updated;
      onSaveCredentials(updated);
      return updated;
    });

    handleSetTestResult('youtube', {
      success: true,
      message: 'Modo teste do YouTube ativado.',
      details: 'Você já pode testar a fila de publicação sem configurar chaves.',
    });
    setSaveFeedback('Modo teste do YouTube ativado.');
    setTimeout(() => setSaveFeedback(''), 3500);
  };

  const handleSaveAll = () => {
    const updated: PlatformCredentials = {
      ...credsRef.current,
      aiConfig,
      webhooks: {
        discordWebhookUrl,
        telegramBotToken,
        telegramChatId,
      },
    };
    setCreds(updated);
    credsRef.current = updated;
    onSaveCredentials(updated);
    setSaveFeedback('Configurações salvas.');
    setTimeout(() => setSaveFeedback(''), 3000);
  };

  const handleExportBackup = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(credsRef.current, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `viralshorts_config_backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (imported.youtube || imported.instagram || imported.tiktok || imported.kwai) {
          const merged = { ...credsRef.current, ...imported };
          setCreds(merged);
          credsRef.current = merged;
          onSaveCredentials(merged);
          setSaveFeedback('Backup restaurado com sucesso.');
          setTimeout(() => setSaveFeedback(''), 3500);
        }
      } catch {
        setSaveFeedback('Arquivo JSON inválido.');
        setTimeout(() => setSaveFeedback(''), 3500);
      }
    };
    reader.readAsText(file);
  };

  const connectedCount = [
    creds.youtube?.status === 'connected',
    creds.instagram?.status === 'connected',
    creds.tiktok?.status === 'connected',
    creds.kwai?.status === 'connected',
  ].filter(Boolean).length;

  return (
    <div className="space-y-6 animate-fadeIn max-w-4xl mx-auto">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-zinc-800/80">
        <div>
          {onNavigateToTab && (
            <button
              type="button"
              onClick={() => onNavigateToTab('publish')}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white mb-2 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar para Publicar</span>
            </button>
          )}
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Configurações</h2>
          <p className="text-sm text-zinc-400 mt-0.5">
            Conecte suas redes sociais, escolha o motor de IA e configure notificações.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <span className="px-3 py-1.5 rounded-xl bg-[#13141f] border border-zinc-800 text-xs font-medium text-zinc-200 tabular-nums">
            {connectedCount} de 4 Conectadas
          </span>

          <button
            type="button"
            onClick={handleSaveAll}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Salvar</span>
          </button>
        </div>
      </div>

      {saveFeedback && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-300 text-xs font-medium animate-fadeIn"
        >
          {saveFeedback}
        </div>
      )}

      {/* 3 Clean Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Seções de configurações" className="flex items-center gap-1 p-1 bg-[#13141f] border border-zinc-800 rounded-xl">
          {[
            { id: 'social' as const, label: 'Redes Sociais', icon: <Share2 className="w-3.5 h-3.5" /> },
            { id: 'ai' as const, label: 'Inteligência Artificial', icon: <Cpu className="w-3.5 h-3.5" /> },
            { id: 'app' as const, label: 'Notificações & App', icon: <Bell className="w-3.5 h-3.5" /> },
          ].map((tab) => {
            const active = settingsSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSettingsSubTab(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {settingsSubTab === 'social' && (
          <button
            type="button"
            onClick={handleTestAll}
            disabled={isTestingAll || Boolean(testingPlatform)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isTestingAll || testingPlatform ? 'animate-spin' : ''}`} />
            <span>{isTestingAll ? 'Testando...' : 'Testar conexões'}</span>
          </button>
        )}
      </div>

      {/* TAB 1: REDES SOCIAIS */}
      {settingsSubTab === 'social' && (
        <div className="space-y-5 animate-fadeIn">
          <YouTubeSettingsCard
            creds={creds}
            setCreds={setCreds}
            onSaveCredentials={onSaveCredentials}
            showTokens={showTokens}
            setShowTokens={setShowTokens}
            handleDisconnect={handleDisconnect}
            handleTestPlatform={handleTestPlatform}
            testingPlatform={testingPlatform}
            testResults={testResults}
            handleActivateDemoYouTube={handleActivateDemoYouTube}
            copiedScope={copiedScope}
            handleCopyScope={handleCopyScope}
            isConnectingGoogle={isConnectingGoogle}
            handleGoogleQuickConnect={handleGoogleQuickConnect}
            isGooglePopupOpen={isGooglePopupOpen}
            setIsGooglePopupOpen={setIsGooglePopupOpen}
            openGoogleAuthPopup={openGoogleAuthPopup}
            googleQuickPasteInput={googleQuickPasteInput}
            setGoogleQuickPasteInput={setGoogleQuickPasteInput}
            onNavigateToTab={onNavigateToTab}
          />

          <SocialPlatformsSettingsCard
            creds={creds}
            setCreds={setCreds}
            onSaveCredentials={onSaveCredentials}
            showTokens={showTokens}
            setShowTokens={setShowTokens}
            handleDisconnect={handleDisconnect}
            handleTestPlatform={handleTestPlatform}
            testingPlatform={testingPlatform}
            testResults={testResults}
            onSetTestResult={handleSetTestResult}
            setIsTikTokGuideOpen={setIsTikTokGuideOpen}
          />
        </div>
      )}

      {/* TAB 2: INTELIGÊNCIA ARTIFICIAL */}
      {settingsSubTab === 'ai' && (
        <div className="space-y-5 animate-fadeIn">
          <AiProviderSettingsCard
            aiConfig={aiConfig}
            setAiConfig={setAiConfig}
            creds={creds}
            setCreds={setCreds}
            onSaveCredentials={onSaveCredentials}
            geminiApiKey={geminiApiKey}
            setGeminiApiKey={setGeminiApiKey}
            geminiStatus={{
              configured: geminiStatus.configured,
              model: geminiStatus.model,
              testing: geminiStatus.testing,
              message: geminiStatus.message || '',
            }}
            handleVerifyGemini={handleVerifyGemini}
            isTestingLocalAi={isTestingLocalAi}
            handleTestLocalAi={handleTestLocalAi}
            localAiFeedback={localAiFeedback}
          />
        </div>
      )}

      {/* TAB 3: NOTIFICAÇÕES & APP */}
      {settingsSubTab === 'app' && (
        <div className="space-y-5 animate-fadeIn">
          <WebhookSettingsCard
            discordWebhookUrl={discordWebhookUrl}
            setDiscordWebhookUrl={setDiscordWebhookUrl}
            telegramBotToken={telegramBotToken}
            setTelegramBotToken={setTelegramBotToken}
            telegramChatId={telegramChatId}
            setTelegramChatId={setTelegramChatId}
            handleTestWebhook={handleTestWebhook}
            isTestingWebhook={isTestingWebhook}
            webhookFeedback={webhookFeedback}
          />

          {/* PWA Install Section */}
          <PWAInstallButton variant="banner" />

          {/* Backup Export / Import Card */}
          <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Backup de configurações</h3>
              <p className="text-xs text-zinc-400 mt-0.5">
                Exporte ou importe suas configurações em formato JSON para migrar entre ambientes.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportBackup}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-violet-400" />
                <span>Exportar</span>
              </button>

              <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-200 text-xs font-medium transition cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-violet-400" />
                <span>Importar</span>
                <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <TikTokReviewGuideModal
        isOpen={isTikTokGuideOpen}
        onClose={() => setIsTikTokGuideOpen(false)}
        onOpenLegalModal={(tab) => {
          setLegalModalTab(tab);
          setIsLegalModalOpen(true);
        }}
      />

      <LegalPagesModal
        isOpen={isLegalModalOpen}
        onClose={() => setIsLegalModalOpen(false)}
        defaultTab={legalModalTab}
      />
    </div>
  );
};
