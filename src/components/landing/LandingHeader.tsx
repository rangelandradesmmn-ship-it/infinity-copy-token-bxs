'use client';

import React from 'react';
import Link from 'next/link';
import { UserWithSettings, LandingPageContent } from '@/types';
import { MessageCircle, LogIn, ShieldCheck, ExternalLink, Calculator, Radio } from 'lucide-react';

interface LandingHeaderProps {
  brand: LandingPageContent['brand'];
  user?: UserWithSettings;
  whatsAppUrl: string;
  onWhatsAppClick: () => void;
  isPreview?: boolean;
  backofficeUrl?: string;
  backofficeButtonText?: string;
  backofficeEnabled?: boolean;
  simulatorUrl?: string;
  simulatorButtonText?: string;
  simulatorEnabled?: boolean;
  bxsignalsUrl?: string;
  bxsignalsButtonText?: string;
  bxsignalsEnabled?: boolean;
}

export function LandingHeader({
  brand,
  user,
  whatsAppUrl,
  onWhatsAppClick,
  isPreview = false,
  backofficeUrl = 'https://www.infinitycopy.pro/login',
  backofficeButtonText = 'Acessar backoffice',
  backofficeEnabled = true,
  simulatorUrl = 'https://painel-bxs-investimento.vercel.app/',
  simulatorButtonText = 'Auditor Pro BXS',
  simulatorEnabled = true,
  bxsignalsUrl = 'https://lives-diarias-infinity-global.vercel.app/',
  bxsignalsButtonText = 'LIVE OFICIAL',
  bxsignalsEnabled = true,
}: LandingHeaderProps) {
  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-md bg-slate-950/85 border-b border-slate-800/80">
      <div className="max-w-6xl mx-auto px-3 sm:px-6">
        {/* Top Row: Brand + Desktop Actions / Mobile Auth */}
        <div className="min-h-[56px] sm:h-16 py-2 sm:py-0 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 lg:flex-initial">
            {brand.logoUrl ? (
              <div className="h-8 sm:h-9 flex items-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={brand.logoUrl}
                  alt={brand.name}
                  className="h-8 sm:h-9 w-auto max-w-[120px] sm:max-w-[180px] object-contain rounded-lg"
                />
              </div>
            ) : (
              <div
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center font-black text-white text-base sm:text-lg shadow-md shrink-0"
                style={{ backgroundColor: brand.primaryColor || '#2563eb' }}
              >
                {brand.name ? brand.name.charAt(0).toUpperCase() : 'N'}
              </div>
            )}
            <span className="font-bold text-white text-sm sm:text-base md:text-lg tracking-tight truncate">
              {brand.name}
            </span>
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {user ? (
              <div className="hidden xl:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-xs text-slate-300">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span className="max-w-[140px] truncate">{user.name}</span>
              </div>
            ) : null}

            {whatsAppUrl && (
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onWhatsAppClick}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-semibold text-emerald-400 bg-emerald-950/70 border border-emerald-500/40 hover:bg-emerald-900/60 transition-colors"
                title="Atendimento via WhatsApp"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">WhatsApp</span>
              </a>
            )}

            {/* Desktop inline utility buttons (shown on lg+) */}
            <div className="hidden lg:flex items-center gap-2.5">
              {bxsignalsEnabled !== false && bxsignalsUrl && (
                <a
                  href={bxsignalsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-bold text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 border border-rose-400/30 shadow-sm shadow-rose-600/20 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                  title={bxsignalsButtonText || 'LIVE OFICIAL'}
                >
                  <Radio className="w-3.5 h-3.5 shrink-0 text-rose-100" />
                  <span>{bxsignalsButtonText || 'LIVE OFICIAL'}</span>
                </a>
              )}

              {simulatorEnabled !== false && simulatorUrl && (
                <a
                  href={simulatorUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border border-emerald-400/30 shadow-sm shadow-emerald-600/20 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                  title={simulatorButtonText || 'Auditor Pro BXS'}
                >
                  <Calculator className="w-3.5 h-3.5 shrink-0 text-emerald-100" />
                  <span>{simulatorButtonText || 'Auditor Pro BXS'}</span>
                </a>
              )}

              {backofficeEnabled !== false && backofficeUrl && (
                <a
                  href={backofficeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 border border-blue-400/30 shadow-sm shadow-blue-600/30 transition-all duration-200 hover:scale-[1.02] active:scale-[0.98]"
                  title={backofficeButtonText || 'Acessar backoffice'}
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 text-blue-100" />
                  <span>{backofficeButtonText || 'Acessar backoffice'}</span>
                </a>
              )}
            </div>

            {!isPreview && (
              <Link
                href="/painel"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-medium text-slate-300 bg-slate-900 hover:bg-slate-800 border border-slate-800 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Área do Membro</span>
                <span className="sm:hidden">Entrar</span>
              </Link>
            )}
          </div>
        </div>

        {/* Mobile & Tablet Action Bar (< lg): wraps cleanly with zero horizontal overflow */}
        {((bxsignalsEnabled !== false && bxsignalsUrl) ||
          (simulatorEnabled !== false && simulatorUrl) ||
          (backofficeEnabled !== false && backofficeUrl)) && (
          <div className="lg:hidden border-t border-slate-800/60 py-2 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {bxsignalsEnabled !== false && bxsignalsUrl && (
              <a
                href={bxsignalsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold text-white bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 border border-rose-400/30 shadow-sm"
                title={bxsignalsButtonText || 'LIVE OFICIAL'}
              >
                <Radio className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-rose-100" />
                <span>{bxsignalsButtonText || 'LIVE OFICIAL'}</span>
              </a>
            )}

            {simulatorEnabled !== false && simulatorUrl && (
              <a
                href={simulatorUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 border border-emerald-400/30 shadow-sm"
                title={simulatorButtonText || 'Auditor Pro BXS'}
              >
                <Calculator className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-emerald-100" />
                <span>{simulatorButtonText || 'Auditor Pro BXS'}</span>
              </a>
            )}

            {backofficeEnabled !== false && backofficeUrl && (
              <a
                href={backofficeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 border border-blue-400/30 shadow-sm"
                title={backofficeButtonText || 'Acessar backoffice'}
              >
                <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 text-blue-100" />
                <span>{backofficeButtonText || 'Acessar backoffice'}</span>
              </a>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
