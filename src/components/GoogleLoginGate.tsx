import React, { useState, useEffect, useRef } from 'react';
import { Flame, ShieldCheck, Scissors, Share2, UserCheck, AlertCircle } from 'lucide-react';
import { AuthUser } from '../types';
import { fetchJson, setAuthToken } from '../utils/api';

interface GoogleLoginGateProps {
  onLoginSuccess: (user: AuthUser, token: string) => void;
  onOpenLegal?: (view: 'privacy' | 'terms') => void;
}

export const GoogleLoginGate: React.FC<GoogleLoginGateProps> = ({ onLoginSuccess, onOpenLegal }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const popupTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearPopupTimer = () => {
    if (popupTimerRef.current) {
      clearInterval(popupTimerRef.current);
      popupTimerRef.current = null;
    }
  };

  // Cleanup leaked interval on unmount
  useEffect(() => {
    return () => clearPopupTimer();
  }, []);

  // Listen for popup OAuth messages with strict origin checking
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) {
        return;
      }

      if (event.data && (event.data.type === 'GOOGLE_AUTH_SUCCESS' || event.data.type === 'GOOGLE_OAUTH_SUCCESS')) {
        clearPopupTimer();
        setIsLoading(false);
        if (event.data.token) {
          setAuthToken(event.data.token);
        }
        if (event.data.user) {
          onLoginSuccess(event.data.user, event.data.token || '');
        } else {
          fetchJson<{ authenticated: boolean; user: AuthUser }>('/api/auth/me').then((res) => {
            if (res.ok && res.data.user) {
              onLoginSuccess(res.data.user, event.data.token || '');
            }
          });
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onLoginSuccess]);

  const handleGooglePopupLogin = () => {
    clearPopupTimer();
    setIsLoading(true);
    setErrorMsg(null);

    const width = 500;
    const height = 650;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;

    const popup = window.open(
      '/api/auth/google/login',
      'google_auth_window',
      `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,status=no`
    );

    if (!popup) {
      setIsLoading(false);
      setErrorMsg('O popup de login foi bloqueado pelo navegador. Permita popups para continuar.');
      return;
    }

    popupTimerRef.current = setInterval(() => {
      if (popup.closed) {
        clearPopupTimer();
        setIsLoading(false);
      }
    }, 1000);
  };

  const handleDemoLogin = async () => {
    clearPopupTimer();
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchJson<{ success: boolean; token: string; user: AuthUser; message?: string }>(
        '/api/auth/demo-login',
        { method: 'POST' }
      );

      if (res.ok && res.data.token) {
        setAuthToken(res.data.token);
        onLoginSuccess(res.data.user, res.data.token);
      } else {
        setErrorMsg(res.error || 'Não foi possível iniciar o acesso de demonstração.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Erro de conexão com o servidor.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0c12] text-zinc-100 flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md bg-[#13141f] border border-zinc-800/90 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 animate-fadeIn">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/15 border border-violet-500/30 flex items-center justify-center">
            <Flame className="w-6 h-6 text-violet-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              ViralShorts <span className="text-violet-400">Studio</span>
            </h1>
            <p className="text-sm text-zinc-400 mt-1.5 leading-relaxed">
              Transforme vídeos longos em cortes verticais prontos para YouTube Shorts, Reels, TikTok e Kwai.
            </p>
          </div>
        </div>

        {/* Concise Benefits */}
        <ul className="space-y-2.5 border-y border-zinc-800/80 py-4 text-xs text-zinc-300">
          <li className="flex items-start gap-2.5">
            <Scissors className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
            <span>Detecção inteligente de cortes, enquadramento 9:16 e legendas automáticas.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <Share2 className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
            <span>Agendamento em fila e publicação direta nas suas redes conectadas.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>Conta isolada com credenciais criptografadas e salvamento automático.</span>
          </li>
        </ul>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-950/40 border border-red-500/40 flex items-start gap-2.5 text-xs text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Auth Actions */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleGooglePopupLogin}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl font-semibold text-sm bg-white text-zinc-900 hover:bg-zinc-100 transition disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>{isLoading ? 'Entrando...' : 'Continuar com o Google'}</span>
          </button>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl font-medium text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 transition disabled:opacity-60 cursor-pointer"
          >
            <UserCheck className="w-4 h-4 text-zinc-400" />
            <span>Entrar em modo demonstração</span>
          </button>
        </div>

        {/* Footer Legal Links */}
        <div className="pt-2 text-center space-y-2">
          <p className="text-[11px] text-zinc-500">
            Seus cortes, fila e conexões ficam protegidos na sua conta.
          </p>
          {onOpenLegal && (
            <div className="flex items-center justify-center gap-3 text-[11px] text-zinc-500">
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="hover:text-zinc-300 underline cursor-pointer"
              >
                Privacidade
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="hover:text-zinc-300 underline cursor-pointer"
              >
                Termos de Uso
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};