import React, { useState } from 'react';
import {
  Instagram,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Check,
  RefreshCw,
  ShieldCheck,
  ExternalLink,
  Sparkles,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { PlatformCredentials } from '../../types';

export interface SocialPlatformsSettingsCardProps {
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
  onSetTestResult: (
    platform: 'youtube' | 'instagram' | 'tiktok' | 'kwai',
    result: {
      success: boolean;
      message: string;
      details?: any;
      isAuthCode?: boolean;
      hint?: string;
    }
  ) => void;
  setIsTikTokGuideOpen: (open: boolean) => void;
}

export const SocialPlatformsSettingsCard: React.FC<SocialPlatformsSettingsCardProps> = ({
  creds,
  setCreds,
  onSaveCredentials,
  showTokens,
  setShowTokens,
  handleDisconnect,
  handleTestPlatform,
  testingPlatform,
  testResults,
  onSetTestResult,
  setIsTikTokGuideOpen,
}) => {
  const [showIgAdvanced, setShowIgAdvanced] = useState(false);
  const [showTtAdvanced, setShowTtAdvanced] = useState(false);
  const [showKwaiAdvanced, setShowKwaiAdvanced] = useState(false);

  const toggleShowToken = (platform: string) => {
    setShowTokens((prev) => ({ ...prev, [platform]: !prev[platform] }));
  };

  const renderStatusPill = (status?: 'connected' | 'disconnected' | 'error') => {
    if (status === 'connected') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Conectado</span>
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span className="px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 bg-red-500/10 text-red-300 border border-red-500/30">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Token inválido</span>
        </span>
      );
    }
    return (
      <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-900 text-zinc-400 border border-zinc-800">
        Desconectado
      </span>
    );
  };

  return (
    <>
      {/* INSTAGRAM REELS CARD */}
      <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/25 flex items-center justify-center text-pink-400">
              <Instagram className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Instagram Reels</h3>
              <p className="text-xs text-zinc-400">Publicação em contas comerciais ou de criadores.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {renderStatusPill(creds.instagram.status)}
            <button
              type="button"
              onClick={() => handleDisconnect('instagram')}
              aria-label="Limpar conexão do Instagram"
              title="Limpar conexão"
              className="p-2 rounded-lg bg-zinc-900 hover:bg-red-950/40 border border-zinc-800 text-zinc-400 hover:text-red-400 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {creds.instagram.accountName && creds.instagram.status === 'connected' && (
          <div className="p-3 bg-[#0b0c12] border border-zinc-800 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              {creds.instagram.avatar ? (
                <img src={creds.instagram.avatar} alt="Instagram" className="w-9 h-9 rounded-full border border-zinc-700" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-pink-600/20 border border-pink-500/40 flex items-center justify-center text-pink-300 text-xs font-bold">
                  IG
                </div>
              )}
              <div>
                <h4 className="text-sm font-semibold text-white">{creds.instagram.accountName}</h4>
                <p className="text-[11px] text-zinc-400">
                  Verificado às {creds.instagram.verifiedAt || 'agora'}
                </p>
              </div>
            </div>
            <span className="text-xs text-emerald-400 font-medium flex items-center gap-1">
              <Check className="w-4 h-4" /> Pronto
            </span>
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300 block">Token de acesso do Instagram</label>
            <div className="relative">
              <input
                type={showTokens.instagram ? 'text' : 'password'}
                value={creds.instagram.accessToken}
                onChange={(e) =>
                  setCreds((prev) => ({
                    ...prev,
                    instagram: { ...prev.instagram, accessToken: e.target.value },
                  }))
                }
                placeholder="Cole o token EAA..."
                className="w-full pl-3.5 pr-24 py-2.5 bg-[#0b0c12] border border-zinc-800 rounded-xl text-xs font-mono text-white placeholder-zinc-500"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleShowToken('instagram')}
                  aria-label={showTokens.instagram ? 'Ocultar token' : 'Exibir token'}
                  className="p-1.5 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  {showTokens.instagram ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleTestPlatform('instagram')}
                  disabled={testingPlatform === 'instagram'}
                  className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {testingPlatform === 'instagram' ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" />
                  )}
                  <span>Testar</span>
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowIgAdvanced((prev) => !prev)}
            className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1 transition cursor-pointer"
          >
            <span>Opções avançadas / Desenvolvedor</span>
            {showIgAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showIgAdvanced && (
            <div className="space-y-3 p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl animate-fadeIn">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400 block">Business Account ID (Opcional)</label>
                  <input
                    type="text"
                    value={creds.instagram.businessAccountId || ''}
                    onChange={(e) =>
                      setCreds((prev) => ({
                        ...prev,
                        instagram: { ...prev.instagram, businessAccountId: e.target.value },
                      }))
                    }
                    placeholder="17841400..."
                    className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white placeholder-zinc-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400 block">Meta App ID (Opcional)</label>
                  <input
                    type="text"
                    value={creds.instagram.appId || ''}
                    onChange={(e) =>
                      setCreds((prev) => ({
                        ...prev,
                        instagram: { ...prev.instagram, appId: e.target.value },
                      }))
                    }
                    placeholder="849302910..."
                    className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white placeholder-zinc-600"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800/80 space-y-2 text-xs text-zinc-400">
                <div className="flex items-center justify-between gap-2">
                  <span>Escopos necessários no Meta for Developers:</span>
                  <a
                    href="https://developers.facebook.com/tools/explorer/"
                    target="_blank"
                    rel="noreferrer"
                    className="text-violet-400 hover:text-violet-300 inline-flex items-center gap-1"
                  >
                    <span>Graph API Explorer</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-zinc-300">
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded">instagram_content_publish</span>
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded">instagram_basic</span>
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded">pages_show_list</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {testResults.instagram && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              testResults.instagram.success
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/30 border-red-500/40 text-red-200'
            }`}
          >
            {testResults.instagram.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-medium">{testResults.instagram.message}</p>
              {testResults.instagram.details && (
                <p className="text-[11px] text-zinc-300 mt-0.5">{testResults.instagram.details}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* TIKTOK CARD */}
      <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/25 flex items-center justify-center text-cyan-400 font-bold text-sm">
              TT
            </div>
            <div>
              <h3 className="text-base font-bold text-white">TikTok</h3>
              <p className="text-xs text-zinc-400">Envio direto de cortes para o seu perfil no TikTok.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {renderStatusPill(creds.tiktok.status)}
            <button
              type="button"
              onClick={() => handleDisconnect('tiktok')}
              aria-label="Limpar conexão do TikTok"
              title="Limpar conexão"
              className="p-2 rounded-lg bg-zinc-900 hover:bg-red-950/40 border border-zinc-800 text-zinc-400 hover:text-red-400 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {creds.tiktok.displayName && creds.tiktok.status === 'connected' && (
          <div className="p-3 bg-[#0b0c12] border border-zinc-800 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              {creds.tiktok.avatar ? (
                <img src={creds.tiktok.avatar} alt="TikTok" className="w-9 h-9 rounded-full border border-zinc-700" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-cyan-600/20 border border-cyan-500/40 flex items-center justify-center text-cyan-300 text-xs font-bold">
                  TT
                </div>
              )}
              <div>
                <h4 className="text-sm font-semibold text-white">{creds.tiktok.displayName}</h4>
                <p className="text-[11px] text-zinc-400">
                  Verificado às {creds.tiktok.verifiedAt || 'agora'}
                </p>
              </div>
            </div>
            <span className="text-xs text-emerald-400 font-medium flex items-center gap-1">
              <Check className="w-4 h-4" /> Pronto
            </span>
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300 block">Token de acesso do TikTok</label>
            <div className="relative">
              <input
                type={showTokens.tiktok ? 'text' : 'password'}
                value={creds.tiktok.accessToken}
                onChange={(e) =>
                  setCreds((prev) => ({
                    ...prev,
                    tiktok: { ...prev.tiktok, accessToken: e.target.value },
                  }))
                }
                placeholder="Cole o token act..."
                className="w-full pl-3.5 pr-24 py-2.5 bg-[#0b0c12] border border-zinc-800 rounded-xl text-xs font-mono text-white placeholder-zinc-500"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleShowToken('tiktok')}
                  aria-label={showTokens.tiktok ? 'Ocultar token' : 'Exibir token'}
                  className="p-1.5 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  {showTokens.tiktok ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleTestPlatform('tiktok')}
                  disabled={testingPlatform === 'tiktok'}
                  className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {testingPlatform === 'tiktok' ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" />
                  )}
                  <span>Testar</span>
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTtAdvanced((prev) => !prev)}
            className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1 transition cursor-pointer"
          >
            <span>Opções avançadas / Desenvolvedor</span>
            {showTtAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showTtAdvanced && (
            <div className="space-y-3 p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl animate-fadeIn">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400 block">Client Key (Opcional)</label>
                  <input
                    type="text"
                    value={creds.tiktok.clientKey || ''}
                    onChange={(e) =>
                      setCreds((prev) => ({
                        ...prev,
                        tiktok: { ...prev.tiktok, clientKey: e.target.value },
                      }))
                    }
                    placeholder="aw..."
                    className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white placeholder-zinc-600"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400 block">Client Secret (Opcional)</label>
                  <input
                    type="password"
                    value={creds.tiktok.clientSecret || ''}
                    onChange={(e) =>
                      setCreds((prev) => ({
                        ...prev,
                        tiktok: { ...prev.tiktok, clientSecret: e.target.value },
                      }))
                    }
                    placeholder="••••••••"
                    className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white placeholder-zinc-600"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800/80 space-y-2 text-xs text-zinc-400">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Escopos OAuth do TikTok for Developers:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsTikTokGuideOpen(true)}
                      className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-violet-400" />
                      <span>Guia de revisão</span>
                    </button>
                    <a
                      href="https://developers.tiktok.com"
                      target="_blank"
                      rel="noreferrer"
                      className="text-violet-400 hover:text-violet-300 inline-flex items-center gap-1"
                    >
                      <span>developers.tiktok.com</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-zinc-300">
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded">video.upload</span>
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded">video.publish</span>
                  <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 rounded">user.info.basic</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {testResults.tiktok && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              testResults.tiktok.success
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/30 border-red-500/40 text-red-200'
            }`}
          >
            {testResults.tiktok.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-medium">{testResults.tiktok.message}</p>
              {testResults.tiktok.details && (
                <p className="text-[11px] text-zinc-300 mt-0.5">{testResults.tiktok.details}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* KWAI CARD */}
      <div className="bg-[#13141f] border border-zinc-800/90 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/25 flex items-center justify-center text-orange-400 font-bold text-base">
              K
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Kwai</h3>
              <p className="text-xs text-zinc-400">Publicação direta no feed do Kwai com título e legenda.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {renderStatusPill(creds.kwai?.status)}
            <button
              type="button"
              onClick={() => handleDisconnect('kwai')}
              aria-label="Limpar conexão do Kwai"
              title="Limpar conexão"
              className="p-2 rounded-lg bg-zinc-900 hover:bg-red-950/40 border border-zinc-800 text-zinc-400 hover:text-red-400 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {creds.kwai?.accountName && creds.kwai?.status === 'connected' && (
          <div className="p-3 bg-[#0b0c12] border border-zinc-800 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-3">
              {creds.kwai.avatar ? (
                <img src={creds.kwai.avatar} alt="Kwai" className="w-9 h-9 rounded-full border border-zinc-700" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-300 text-xs font-bold">
                  KW
                </div>
              )}
              <div>
                <h4 className="text-sm font-semibold text-white">{creds.kwai.accountName}</h4>
                <p className="text-[11px] text-zinc-400">
                  Verificado às {creds.kwai.verifiedAt || 'agora'}
                </p>
              </div>
            </div>
            <span className="text-xs text-emerald-400 font-medium flex items-center gap-1">
              <Check className="w-4 h-4" /> Pronto
            </span>
          </div>
        )}

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300 block">Token de acesso do Kwai</label>
            <div className="relative">
              <input
                type={showTokens.kwai ? 'text' : 'password'}
                value={creds.kwai?.accessToken || ''}
                onChange={(e) =>
                  setCreds((prev) => ({
                    ...prev,
                    kwai: {
                      ...(prev.kwai || { status: 'disconnected' as const }),
                      accessToken: e.target.value,
                      status: e.target.value
                        ? prev.kwai?.status === 'connected'
                          ? 'connected'
                          : 'disconnected'
                        : 'disconnected',
                    },
                  }))
                }
                placeholder="Cole o token do Kwai..."
                className="w-full pl-3.5 pr-24 py-2.5 bg-[#0b0c12] border border-zinc-800 rounded-xl text-xs font-mono text-white placeholder-zinc-500"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleShowToken('kwai')}
                  aria-label={showTokens.kwai ? 'Ocultar token' : 'Exibir token'}
                  className="p-1.5 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  {showTokens.kwai ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleTestPlatform('kwai')}
                  disabled={testingPlatform === 'kwai'}
                  className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {testingPlatform === 'kwai' ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" />
                  )}
                  <span>Testar</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowKwaiAdvanced((prev) => !prev)}
              className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1 transition cursor-pointer"
            >
              <span>Opções avançadas / Desenvolvedor</span>
              {showKwaiAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                const demoKwai = {
                  accessToken: 'kwai-bypass-active',
                  appId: 'kwai_demo_app',
                  appSecret: 'kwai_demo_secret',
                  status: 'connected' as const,
                  accountName: '@kwai_cortes_oficial',
                  verifiedAt: new Date().toLocaleTimeString('pt-BR'),
                };
                setCreds((prev) => {
                  const updated = { ...prev, kwai: demoKwai };
                  onSaveCredentials(updated);
                  return updated;
                });
                onSetTestResult('kwai', {
                  success: true,
                  message: 'Conta de teste do Kwai ativada.',
                  details: 'Você já pode simular publicações no Kwai.',
                });
              }}
              className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
            >
              Usar conta de teste
            </button>
          </div>

          {showKwaiAdvanced && (
            <div className="space-y-3 p-3.5 bg-[#0b0c12] border border-zinc-800 rounded-xl animate-fadeIn">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400 block">App ID (Opcional)</label>
                  <input
                    type="text"
                    value={creds.kwai?.appId || ''}
                    onChange={(e) =>
                      setCreds((prev) => ({
                        ...prev,
                        kwai: {
                          ...(prev.kwai || { accessToken: '', status: 'disconnected' as const }),
                          appId: e.target.value,
                        },
                      }))
                    }
                    placeholder="kwai_app_id..."
                    className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-zinc-400 block">App Secret (Opcional)</label>
                  <input
                    type="password"
                    value={creds.kwai?.appSecret || ''}
                    onChange={(e) =>
                      setCreds((prev) => ({
                        ...prev,
                        kwai: {
                          ...(prev.kwai || { accessToken: '', status: 'disconnected' as const }),
                          appSecret: e.target.value,
                        },
                      }))
                    }
                    placeholder="••••••••"
                    className="w-full px-3 py-2 bg-[#13141f] border border-zinc-800 rounded-lg text-xs text-white font-mono"
                  />
                </div>
              </div>
              <a
                href="https://open.kwai.com"
                target="_blank"
                rel="noreferrer"
                className="text-xs text-violet-400 hover:text-violet-300 inline-flex items-center gap-1"
              >
                <span>Portal Kwai for Developers</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        {testResults.kwai && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              testResults.kwai.success
                ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                : 'bg-red-950/30 border-red-500/40 text-red-200'
            }`}
          >
            {testResults.kwai.success ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-medium">{testResults.kwai.message}</p>
              {testResults.kwai.details && (
                <p className="text-[11px] text-zinc-300 mt-0.5">{testResults.kwai.details}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
