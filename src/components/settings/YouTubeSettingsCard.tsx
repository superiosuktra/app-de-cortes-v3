import React, { useState } from 'react';
import {
  Youtube,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Check,
  RefreshCw,
  Sparkles,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { PlatformCredentials } from '../../types';

export interface YouTubeSettingsCardProps {
  creds: PlatformCredentials;
  setCreds: React.Dispatch<React.SetStateAction<PlatformCredentials>>;
  onSaveCredentials: (creds: PlatformCredentials) => void;
  showTokens: { [key: string]: boolean };
  setShowTokens: React.Dispatch<React.SetStateAction<{ [key: string]: boolean }>>;
  handleDisconnect: (platform: 'youtube' | 'instagram' | 'tiktok' | 'kwai') => void;
  handleTestPlatform: (platform: 'youtube' | 'instagram' | 'tiktok' | 'kwai') => Promise<void>;
  testingPlatform: string | null;
  testResults: {
    [key: string]: {
      success: boolean;
      message: string;
      details?: any;
      isAuthCode?: boolean;
      hint?: string;
    };
  };
  handleActivateDemoYouTube: () => void;
  copiedScope: string | null;
  handleCopyScope: (scope: string) => void;
  isConnectingGoogle: boolean;
  handleGoogleQuickConnect: (rawInput?: string, openPopupIfNeeded?: boolean) => Promise<boolean>;
  isGooglePopupOpen: boolean;
  setIsGooglePopupOpen: (open: boolean) => void;
  openGoogleAuthPopup: () => void;
  googleQuickPasteInput: string;
  setGoogleQuickPasteInput: (input: string) => void;
  onNavigateToTab?: (tab: 'trending' | 'analyze' | 'editor' | 'publish') => void;
}

export const YouTubeSettingsCard: React.FC<YouTubeSettingsCardProps> = ({
  creds,
  setCreds,
  showTokens,
  setShowTokens,
  handleDisconnect,
  handleTestPlatform,
  testingPlatform,
  testResults,
  handleActivateDemoYouTube,
  isConnectingGoogle,
  handleGoogleQuickConnect,
  isGooglePopupOpen,
  setIsGooglePopupOpen,
  openGoogleAuthPopup,
  googleQuickPasteInput,
  setGoogleQuickPasteInput,
}) => {
  const [showAdvancedManual, setShowAdvancedManual] = useState(false);

  return (
    <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center text-red-400">
            <Youtube className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">YouTube Shorts</h3>
            <p className="text-xs text-zinc-400">Conecte seu canal com sua conta Google para publicar diretamente.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 border ${
              creds.youtube.status === 'connected'
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                : creds.youtube.status === 'error'
                ? 'bg-red-500/10 text-red-300 border-red-500/30'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800'
            }`}
          >
            {creds.youtube.status === 'connected' ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Conectado</span>
              </>
            ) : creds.youtube.status === 'error' ? (
              <>
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Token inválido</span>
              </>
            ) : (
              <span>Desconectado</span>
            )}
          </span>

          <button
            type="button"
            onClick={() => handleDisconnect('youtube')}
            aria-label="Desconectar YouTube"
            title="Limpar conexão do YouTube"
            className="p-2 rounded-lg bg-zinc-900 hover:bg-red-950/40 border border-zinc-800 text-zinc-400 hover:text-red-400 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Connected Channel Summary */}
      {creds.youtube.channelTitle && creds.youtube.status === 'connected' && (
        <div className="p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {creds.youtube.avatar ? (
              <img src={creds.youtube.avatar} alt="Canal" className="w-10 h-10 rounded-full border border-zinc-700" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-300 text-xs font-bold">
                YT
              </div>
            )}
            <div>
              <h4 className="text-sm font-semibold text-white">{creds.youtube.channelTitle}</h4>
              <p className="text-[11px] text-zinc-400">
                {creds.youtube.customUrl || 'Canal conectado'} • Verificado às {creds.youtube.verifiedAt || 'agora'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openGoogleAuthPopup()}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Trocar conta</span>
          </button>
        </div>
      )}

      {/* Primary Connect Actions */}
      <div className="p-4 rounded-xl bg-[#0b0c12] border border-zinc-800 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-semibold text-white">Conectar com Google</h4>
            <p className="text-xs text-zinc-400 mt-0.5">
              Entre uma vez com sua conta Google; o acesso é renovado automaticamente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isConnectingGoogle}
              onClick={() => handleGoogleQuickConnect('', true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-semibold text-xs transition disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
              </svg>
              <span>
                {isConnectingGoogle
                  ? 'Conectando...'
                  : creds.youtube.status === 'connected'
                  ? 'Reconectar Google'
                  : 'Entrar com Google'}
              </span>
            </button>

            {creds.youtube.refreshToken && creds.youtube.status !== 'connected' && (
              <button
                type="button"
                disabled={isConnectingGoogle}
                onClick={() => handleGoogleQuickConnect('', false)}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition cursor-pointer"
              >
                Restaurar sessão
              </button>
            )}
          </div>
        </div>

        {/* Popup fallback paste bar */}
        {isGooglePopupOpen && (
          <div className="p-3 rounded-xl bg-[#13141f] border border-violet-500/40 space-y-2.5 animate-fadeIn">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-violet-300">
                Se a janela não fechar sozinha, cole o endereço de retorno abaixo:
              </span>
              <button
                type="button"
                onClick={() => setIsGooglePopupOpen(false)}
                className="text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                Fechar
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={googleQuickPasteInput}
                onChange={(e) => setGoogleQuickPasteInput(e.target.value)}
                placeholder="Cole o link com ?code=..."
                className="flex-1 bg-[#0b0c12] border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 font-mono"
              />
              <button
                type="button"
                disabled={!googleQuickPasteInput.trim() || isConnectingGoogle}
                onClick={() => handleGoogleQuickConnect(googleQuickPasteInput)}
                className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Confirmar</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Secondary Row: Test, Demo Mode & Advanced Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            disabled={testingPlatform === 'youtube'}
            onClick={() => handleTestPlatform('youtube')}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testingPlatform === 'youtube' ? 'animate-spin' : ''}`} />
            <span>{testingPlatform === 'youtube' ? 'Testando...' : 'Testar conexão'}</span>
          </button>

          <button
            type="button"
            onClick={handleActivateDemoYouTube}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-400" />
            <span>Usar canal de teste</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowAdvancedManual((prev) => !prev)}
          className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1 transition cursor-pointer"
        >
          <span>Opções avançadas / Desenvolvedor</span>
          {showAdvancedManual ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Diagnostic Feedback */}
      {testResults.youtube && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-start gap-2 animate-fadeIn ${
            testResults.youtube.success
              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
              : 'bg-red-950/30 border-red-500/40 text-red-200'
          }`}
        >
          {testResults.youtube.success ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="font-medium">{testResults.youtube.message}</p>
            {testResults.youtube.details && (
              <p className="text-[11px] text-zinc-300 mt-0.5">{testResults.youtube.details}</p>
            )}
          </div>
        </div>
      )}

      {/* Advanced Manual Credentials */}
      {showAdvancedManual && (
        <div className="space-y-3 p-4 bg-[#0b0c12] border border-zinc-800 rounded-xl animate-fadeIn">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <label>Access Token (Bearer ya29...)</label>
              <button
                type="button"
                onClick={() => setShowTokens((prev) => ({ ...prev, youtube: !prev.youtube }))}
                className="flex items-center gap-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                {showTokens.youtube ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showTokens.youtube ? 'Ocultar' : 'Revelar'}</span>
              </button>
            </div>
            <input
              type={showTokens.youtube ? 'text' : 'password'}
              value={creds.youtube.accessToken}
              onChange={(e) =>
                setCreds((prev) => ({
                  ...prev,
                  youtube: { ...prev.youtube, accessToken: e.target.value },
                }))
              }
              placeholder="ya29.a0AfH6SM..."
              className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs font-mono text-white placeholder-zinc-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400 block">Client ID (OAuth)</label>
              <input
                type="text"
                value={creds.youtube.clientId || ''}
                onChange={(e) =>
                  setCreds((prev) => ({
                    ...prev,
                    youtube: { ...prev.youtube, clientId: e.target.value },
                  }))
                }
                placeholder="123456789-abc.apps.googleusercontent.com"
                className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs font-mono text-white placeholder-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-zinc-400 block">Client Secret (OAuth)</label>
              <input
                type="password"
                value={creds.youtube.clientSecret || ''}
                onChange={(e) =>
                  setCreds((prev) => ({
                    ...prev,
                    youtube: { ...prev.youtube, clientSecret: e.target.value },
                  }))
                }
                placeholder="GOCSPX-..."
                className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs font-mono text-white placeholder-zinc-500"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
