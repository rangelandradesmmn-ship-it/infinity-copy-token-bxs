'use client';

import React, { useEffect, useMemo, useCallback } from 'react';
import { UserWithSettings, LandingPageContent } from '@/types';
import { initialLandingPageContent } from '@/data/defaultLandingPage';
import { buildWhatsAppUrl } from '@/lib/security';
import { recordLandingEvent } from '@/lib/dataService';
import { LandingHeader } from './LandingHeader';
import { HeroSection } from './HeroSection';
import { OfficialChannelsSection } from './OfficialChannelsSection';
import { VideosSection } from './VideosSection';
import { BenefitsSection } from './BenefitsSection';
import { ConsultantSection } from './ConsultantSection';
import { TestimonialsSection } from './TestimonialsSection';
import { FaqSection } from './FaqSection';
import { TokenChartSection } from './TokenChartSection';
import { CtaBannerSection } from './CtaBannerSection';
import { FooterSection } from './FooterSection';
import { LandingChatWidget } from './LandingChatWidget';

interface LandingRendererProps {
  content: LandingPageContent;
  user?: UserWithSettings;
  isPreview?: boolean;
}

export const FONT_FAMILY_MAP: Record<string, string> = {
  'Inter': "'Inter', sans-serif",
  'Montserrat': "'Montserrat', sans-serif",
  'Poppins': "'Poppins', sans-serif",
  'Plus Jakarta Sans': "'Plus Jakarta Sans', sans-serif",
  'Outfit': "'Outfit', sans-serif",
  'Oswald': "'Oswald', sans-serif",
  'Space Grotesk': "'Space Grotesk', sans-serif",
  'Roboto': "'Roboto', sans-serif",
  'System': "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
};

export function LandingRenderer({
  content,
  user,
  isPreview = false,
}: LandingRendererProps) {
  const activeFont = FONT_FAMILY_MAP[content.brand?.fontFamily || 'Inter'] || FONT_FAMILY_MAP['Inter'];
  // 1. Resolve registration URL: user's personal link or master default
  const registrationUrl = useMemo(() => {
    // If viewing a partner's personalized clone
    if (user) {
      if (user.settings?.registration_url && user.settings.registration_url.trim()) {
        return user.settings.registration_url.trim();
      }
      // Partner cleared or does not have a registration URL: do not force master redirect
      return '';
    }
    // Viewing official root master page
    return content.defaultSettings.registrationUrl || '';
  }, [user, content]);

  // 2. Resolve WhatsApp URL: user's WhatsApp or master default
  const whatsAppUrl = useMemo(() => {
    // If viewing a partner's personalized clone
    if (user) {
      if (user.settings?.whatsapp_number && user.settings.whatsapp_number.trim()) {
        return buildWhatsAppUrl(
          user.settings.whatsapp_country_code || '+55',
          user.settings.whatsapp_number,
          user.settings.whatsapp_message || content.defaultSettings.whatsappMessage
        );
      }
      // Partner cleared or does not have WhatsApp: do not force master WhatsApp redirect
      return '';
    }
    // Viewing official root master page
    if (content.defaultSettings.whatsappNumber && content.defaultSettings.whatsappNumber.trim()) {
      return buildWhatsAppUrl(
        content.defaultSettings.whatsappCountryCode || '+55',
        content.defaultSettings.whatsappNumber,
        content.defaultSettings.whatsappMessage
      );
    }
    return '';
  }, [user, content]);

  // 3. Resolve official channels: guaranteed fallback to initial default
  const officialChannels = useMemo(() => {
    return content.officialChannels || initialLandingPageContent.officialChannels;
  }, [content.officialChannels]);

  // 4. Resolve backoffice URL & button settings
  const backofficeUrl = useMemo(() => {
    return content.defaultSettings?.backofficeUrl || 'https://www.infinitycopy.pro/login';
  }, [content.defaultSettings?.backofficeUrl]);

  const backofficeButtonText = useMemo(() => {
    return content.defaultSettings?.backofficeButtonText || 'Acessar backoffice';
  }, [content.defaultSettings?.backofficeButtonText]);

  const backofficeEnabled = content.defaultSettings?.backofficeEnabled !== false;

  // 5. Resolve simulator URL & button settings
  const simulatorUrl = useMemo(() => {
    return content.defaultSettings?.simulatorUrl || 'https://painel-bxs-investimento.vercel.app/';
  }, [content.defaultSettings?.simulatorUrl]);

  const simulatorButtonText = useMemo(() => {
    return content.defaultSettings?.simulatorButtonText || 'Auditor Pro BXS';
  }, [content.defaultSettings?.simulatorButtonText]);

  const simulatorEnabled = content.defaultSettings?.simulatorEnabled !== false;

  // 6. Resolve LIVE OFICIAL URL & button settings
  const bxsignalsUrl = useMemo(() => {
    return content.defaultSettings?.bxsignalsUrl || 'https://lives-diarias-infinity-global.vercel.app/';
  }, [content.defaultSettings?.bxsignalsUrl]);

  const bxsignalsButtonText = useMemo(() => {
    return content.defaultSettings?.bxsignalsButtonText || 'LIVE OFICIAL';
  }, [content.defaultSettings?.bxsignalsButtonText]);

  const bxsignalsEnabled = content.defaultSettings?.bxsignalsEnabled !== false;

  // Page path for telemetry
  const pagePath = user ? `/p/${user.slug}` : '/';

  // Get or create unique visitor session ID
  const getVisitorSessionId = useCallback((): string => {
    if (typeof window === 'undefined') return '';
    try {
      let vid = localStorage.getItem('clonelp_visitor_id');
      if (!vid) {
        vid = `v_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        localStorage.setItem('clonelp_visitor_id', vid);
      }
      return vid;
    } catch {
      return '';
    }
  }, []);

  // 3. Track page_view event on mount
  useEffect(() => {
    if (isPreview) return;

    recordLandingEvent({
      user_id: user?.id || null,
      event_type: 'page_view',
      page_path: pagePath,
      session_id: getVisitorSessionId(),
      metadata: {
        slug: user?.slug || 'master',
        referrer: typeof document !== 'undefined' ? document.referrer : '',
      },
    });
  }, [user, isPreview, pagePath, getVisitorSessionId]);

  // 4. Track registration click
  const handleRegistrationClick = useCallback(() => {
    if (isPreview) return;
    recordLandingEvent({
      user_id: user?.id || null,
      event_type: 'registration_click',
      page_path: pagePath,
      session_id: getVisitorSessionId(),
      metadata: {
        target_url: registrationUrl,
      },
    });
  }, [user, isPreview, pagePath, registrationUrl, getVisitorSessionId]);

  // 5. Track WhatsApp click
  const handleWhatsAppClick = useCallback(() => {
    if (isPreview) return;
    recordLandingEvent({
      user_id: user?.id || null,
      event_type: 'whatsapp_click',
      page_path: pagePath,
      session_id: getVisitorSessionId(),
      metadata: {
        target_url: whatsAppUrl,
      },
    });
  }, [user, isPreview, pagePath, whatsAppUrl, getVisitorSessionId]);

  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-blue-600 selection:text-white"
      style={{ fontFamily: activeFont }}
    >
      {/* Navigation Header */}
      <LandingHeader
        brand={content.brand}
        user={user}
        whatsAppUrl={whatsAppUrl}
        onWhatsAppClick={handleWhatsAppClick}
        isPreview={isPreview}
        backofficeUrl={backofficeUrl}
        backofficeButtonText={backofficeButtonText}
        backofficeEnabled={backofficeEnabled}
        simulatorUrl={simulatorUrl}
        simulatorButtonText={simulatorButtonText}
        simulatorEnabled={simulatorEnabled}
        bxsignalsUrl={bxsignalsUrl}
        bxsignalsButtonText={bxsignalsButtonText}
        bxsignalsEnabled={bxsignalsEnabled}
      />

      <main className="flex-1">
        {/* Hero Section */}
        <HeroSection
          hero={content.hero}
          brand={content.brand}
          officialChannels={officialChannels}
          user={user}
          registrationUrl={registrationUrl}
          whatsAppUrl={whatsAppUrl}
          onRegistrationClick={handleRegistrationClick}
          onWhatsAppClick={handleWhatsAppClick}
        />

        {/* Videos Section */}
        <VideosSection
          videosSection={content.videosSection}
          user={user}
          tokenRewardSettings={content.tokenRewardSettings}
          landingUrl={typeof window !== 'undefined' ? window.location.href : (user ? `/p/${user.slug}` : '/')}
        />

        {/* Official Channels & Live Meeting Rooms */}
        <OfficialChannelsSection
          officialChannels={officialChannels}
          brand={content.brand}
        />

        {/* Benefits Grid */}
        <BenefitsSection
          benefitsSection={content.benefitsSection}
          primaryColor={content.brand.primaryColor}
        />

        {/* Dynamic Consultant Spotlight */}
        <ConsultantSection
          consultantSection={content.consultantSection}
          user={user}
          whatsAppUrl={whatsAppUrl}
          onWhatsAppClick={handleWhatsAppClick}
          accentColor={content.brand.accentColor}
        />

        {/* Testimonials */}
        <TestimonialsSection testimonialsSection={content.testimonialsSection} />

        {/* FAQ Accordion */}
        <FaqSection faqSection={content.faqSection} />

        {/* Real-time Token Chart Section & Copy Contract Button */}
        <TokenChartSection
          tokenSection={
            content.tokenSection || {
              enabled: true,
              badge: '🟢 Gráfico em Tempo Real',
              title: 'Acompanhe a Cotação do Token BXS',
              subtitle:
                'Monitoramento ao vivo de preço, liquidez e negociações descentralizadas na rede Binance Smart Chain (BSC).',
              tokenSymbol: 'BXS',
              tokenName: 'BXSignals Token',
              network: 'BNB Smart Chain (BEP-20)',
              contractAddress: '0xadcea94f46ce8a87b890d7da9a444b4a21811a76',
              copyButtonText: 'copie o contrato da BXS',
              chartProvider: 'geckoterminal',
              embedUrl:
                'https://www.geckoterminal.com/bsc/pools/0xd4ad1ce50f942f2f036f1f759ff3eb785d77a7a2e71db52849a37ad28e4295ab?embed=1&info=0&swaps=0&grayscale=0&light_chart=0',
              coinMarketCapUrl:
                'https://dex.coinmarketcap.com/token/bsc/0xadcea94f46ce8a87b890d7da9a444b4a21811a76/',
              bscScanUrl:
                'https://bscscan.com/token/0xadcea94f46ce8a87b890d7da9a444b4a21811a76',
            }
          }
          primaryColor={content.brand.primaryColor}
        />

        {/* Final CTA Banner */}
        <CtaBannerSection
          ctaBanner={content.ctaBanner}
          brand={content.brand}
          registrationUrl={registrationUrl}
          whatsAppUrl={whatsAppUrl}
          onRegistrationClick={handleRegistrationClick}
          onWhatsAppClick={handleWhatsAppClick}
        />
      </main>

      {/* Footer */}
      <FooterSection
        footer={content.footer}
        brand={content.brand}
        user={user}
        backofficeUrl={backofficeUrl}
        backofficeButtonText={backofficeButtonText}
        backofficeEnabled={backofficeEnabled}
      />

      {/* Online Chat Widget & Direct Support */}
      <LandingChatWidget
        customSettings={content.chatSettings}
      />
    </div>
  );
}
