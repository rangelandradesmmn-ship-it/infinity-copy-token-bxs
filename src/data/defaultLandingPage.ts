import { LandingPageContent } from '@/types';

export const initialLandingPageContent: LandingPageContent = {
  brand: {
    name: 'Infinity Copy - Token BXS',
    logoUrl: '/logo.png',
    primaryColor: '#2563eb', // Modern Blue
    accentColor: '#c5cecb',
    darkTheme: false,
    fontFamily: 'Inter',
    headingFontFamily: 'Inter',
  },
  hero: {
    enabled: true,
    badge: '🚀 Automação de operações de Futuros de Cripto',
    title: 'Transforme Seus Resultados com a Melhor Tecnologia de',
    titleHighlight: 'Automação de Operações de Futuro de Cripto',
    titleSize: 'md',
    titleMaxWidth: '4xl',
    subtitle:
      'Descubra o ecossistema da Infinity Copy. Treinamentos de ponta, suporte humanizado e uma estrutura pronta para você alavancar sua jornada hoje mesmo.',
    showConsultantCard: true,
    primaryCtaText: 'Fazer Meu Cadastro Gratuito',
    secondaryCtaText: 'Falar Comigo no WhatsApp',
    mainVideo: {
      id: 'hero-video-1',
      title: 'Apresentação Oficial do Ecossistema',
      description: 'Entenda em menos de 3 minutos como nossa infraestrutura funciona.',
      url: 'https://youtu.be/4JYv1tHyUG4?si=pCQt1hKxWwY1s1UB',
      aspectRatio: '16:9',
      badge: 'Assista ao Vídeo Oficial',
    },
  },
  videosSection: {
    enabled: true,
    title: 'Tutoriais & Apresentação',
    subtitle: 'Saiba tudo sobre a Infinity Copy com nossos videos.',
    videos: [
      {
        id: 'vid-demo-1',
        title: 'Apresentação resumida da Infinity Copy',
        description: 'Tour guiado por todas as funcionalidades disponíveis na área do membro.',
        url: 'https://youtu.be/4JYv1tHyUG4?si=pCQt1hKxWwY1s1UB',
        aspectRatio: '16:9',
        badge: 'Tour Completo',
      },
      {
        id: 'vid-demo-2',
        title: 'Trader Diego falando da automação e sustentabilidade',
        description: 'Feedback direto em formato vertical (Reels/Shorts).',
        url: 'https://youtu.be/Je3dmYucxms?si=_4ZC8ehtOZxaO6p9',
        aspectRatio: '16:9',
        badge: 'Shorts 9:16',
      },
    ],
  },
  benefitsSection: {
    enabled: true,
    title: 'Por Que Investir na Infinity Copy é um excelente negócio?',
    subtitle: 'Segurança, estabilidade, longevidade, lucratividade, network, Garantia BXS.',
    items: [
      {
        id: 'b-1',
        icon: 'Zap',
        title: 'Velocidade e Praticidade',
        description: 'Tudo pronto e configurado. Em menos de 5 minutos você já tem acesso ao painel e às ferramentas.',
      },
      {
        id: 'b-2',
        icon: 'ShieldCheck',
        title: '100% Seguro e Confiável',
        description: 'Protocolos de segurança modernos, proteção de dados conforme a LGPD e estabilidade comprovada.',
      },
      {
        id: 'b-3',
        icon: 'TrendingUp',
        title: 'Escalabilidade Ilimitada',
        description: 'Compartilhe sua página com centenas ou milhares de contatos sem perda de desempenho.',
      },
      {
        id: 'b-4',
        icon: 'Users',
        title: 'Comunidade Ativa',
        description: 'Troca diária de experiências com outros membros, mentorias semanais e materiais atualizados.',
      },
      {
        id: 'b-5',
        icon: 'Award',
        title: 'Metodologia Validada',
        description: 'Passo a passo testado no campo de batalha para você não perder tempo com tentativa e erro.',
      },
      {
        id: 'b-6',
        icon: 'Headphones',
        title: 'Suporte Direto e Humanizado',
        description: 'Canal exclusivo no WhatsApp com seu parceiro credenciado para esclarecer qualquer dúvida.',
      },
    ],
  },
  consultantSection: {
    enabled: true,
    title: 'Você Não Está Sozinho(a)',
    subtitle: 'Conheça o parceiro autorizado responsável pelo seu atendimento personalizado.',
    consultantLabel: 'Seu Parceiro Credenciado Oficial',
    customDescription:
      'Estou à disposição para guiar você em cada etapa, explicar todas as oportunidades da plataforma e garantir que você aproveite o melhor suporte desde o seu primeiro dia.',
  },
  testimonialsSection: {
    enabled: true,
    title: 'O Que Nossos Membros Dizem',
    subtitle: 'Resultados e histórias reais de quem confiou na metodologia e transformou sua realidade.',
    items: [
      {
        id: 't-1',
        name: 'Camila Ferreira',
        role: 'Empreendedora Digital',
        avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        quote:
          'Estou muito satisfeita com meus resultados na Infinity Copy, minha equipe está crescendo acelerada e todos estão super satisfeitos e motivados.',
        rating: 5,
      },
      {
        id: 't-2',
        name: 'Rodrigo Albuquerque',
        role: 'Consultor de Negócios',
        avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        quote:
          'o melhor de tudo está sendo a liberdade que tenho para trabalhar enquanto meu capital está sendo operado automaticamente.',
        rating: 5,
      },
      {
        id: 't-3',
        name: 'Fernanda Lima',
        role: 'Líder de Expansão',
        avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
        quote:
          'o sistema de ganhos em rede é simplesmente fantástico, binário, residual , coisa de outro mundo, vida longa a Infinity Copy. ',
        rating: 5,
      },
    ],
  },
  faqSection: {
    enabled: true,
    title: 'Perguntas Frequentes',
    subtitle: 'Tire suas principais dúvidas sobre o funcionamento da plataforma.',
    items: [
      {
        id: 'faq-1',
        question: 'O cadastro inicial tem algum custo?',
        answer:
          'O acesso e o cadastro inicial são totalmente gratuitos. Você pode criar sua conta, conhecer o painel e avaliar todas as opções sem nenhum compromisso financeiro imediato.',
      },
      {
        id: 'faq-2',
        question: 'Qual o Investimento mínimo?',
        answer: 'Você pode iniciar a partir de 10 dólares em USDT ou PIX',
      },
      {
        id: 'faq-3',
        question: 'Qual o mínimo de saque e qual a taxa?',
        answer:
          'saque mínimo de $1.00 e taxa de 10%, porem essa taxa é devolvida 100% em BXS, o token de utilidade da Infinity Copy.',
      },
      {
        id: 'faq-4',
        question: 'Sou Obrigado a convidar pessoas para ter ganhos na empresa?',
        answer:
          'Absolutamente NÃO! sem indicar novos membros, você ganha até 3 tipos de renda com a Infinity Copy: rentabilidade de até 2% ao dia útil ( contrato de 200% ), ganhos ilimitados pelo copytrader usando a automação exclusiva para membros ativos, valorização do token BXS estocados em sua carteira.',
      },
      {
        id: 'faq-5',
        question: 'Como falar com meu consultor se eu tiver dúvidas?',
        answer:
          'Basta clicar no botão de WhatsApp disponível nesta página. Você será direcionado diretamente para uma conversa privada com o seu parceiro credenciado.',
      },
    ],
  },
  tokenSection: {
    enabled: true,
    badge: 'Gráfico em Tempo Real',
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
  },
  officialChannels: {
    enabled: true,
    badge: 'Comunidade & Reuniões Oficiais',
    title: 'Participe dos Nossos Canais & Reuniões ao Vivo',
    subtitle:
      'Acesse nossos grupos oficiais no WhatsApp, Telegram e participe das salas diárias de apresentação e mentoria no Google Meet.',
    whatsappGroup: {
      enabled: true,
      url: 'https://chat.whatsapp.com/invite',
      buttonText: 'Grupo VIP WhatsApp',
      description: 'Avisos em primeira mão, networking e comunicados diários.',
    },
    telegramGroup: {
      enabled: true,
      url: 'https://t.me/infinitycopy',
      buttonText: 'Canal Oficial Telegram',
      description: 'Alertas rápidos, materiais e novidades em tempo real.',
    },
    googleMeet: {
      enabled: true,
      url: 'https://meet.google.com/meet/qng-voma-xqm',
      buttonText: 'Sala Google Meet',
      description: 'Apresentações do projeto e mentorias diárias ao vivo.',
      scheduleText: 'Segunda a Sexta às 20h',
    },
  },
  chatSettings: {
    enabled: true,
    title: 'Chat da Comunidade & Suporte',
    subtitle: 'Bate-papo ao vivo entre membros e atendimento com a moderação.',
    welcomeMessage: 'Olá! Seja bem-vindo ao bate-papo oficial da Infinity Copy. Converse com os membros ou envie uma mensagem no privado do administrador.',
    pinnedMessage: '🚀 Apresentações do projeto de Segunda a Sexta às 20h na nossa sala do Google Meet!',
    slowModeSeconds: 0,
  },
  ctaBanner: {
    enabled: true,
    title: 'Comece Sua Mudança Hoje',
    subtitle:
      'Cadastre-se gratuitamente em menos de 2 minutos ou tire todas as suas dúvidas diretamente com seu consultor no WhatsApp.',
    ctaText: 'Criar Minha Conta Gratuita Agora',
    whatsappCtaText: 'Chamar no WhatsApp',
    urgencyBadge: '⚡ Acesso Imediato Liberado',
  },
  footer: {
    companyName: 'Infinity Copy - Token BXS',
    cnpj: '',
    legalText:
      'Todos os direitos reservados. Este site respeita rigorosamente a privacidade dos visitantes nos termos da Lei Geral de Proteção de Dados (LGPD - Lei 13.709/2018). As informações e depoimentos apresentados refletem experiências individuais e não garantem resultados idênticos.',
    privacyLink: '#privacidade',
    termsLink: '#termos',
  },
  defaultSettings: {
    registrationUrl: 'https://meet.google.com/meet/qng-voma-xqm',
    whatsappCountryCode: '+55',
    whatsappNumber: '22997953907',
    whatsappMessage: 'Olá! Acessei a página oficial e gostaria de falar com o suporte.',
    backofficeUrl: 'https://www.infinitycopy.pro/login',
    backofficeButtonText: 'Acessar backoffice',
    backofficeEnabled: true,
    simulatorUrl: 'https://painel-bxs-investimento.vercel.app/',
    simulatorButtonText: 'Auditor Pro BXS',
    simulatorEnabled: true,
    bxsignalsUrl: 'https://lives-diarias-infinity-global.vercel.app/',
    bxsignalsButtonText: 'LIVE OFICIAL',
    bxsignalsEnabled: true,
  },
  tokenRewardSettings: {
    tokenStock: 5000,
    minWithdrawal: 100,
    rewardPerShare: 1,
    isSharingEnabled: true,
    showInMemberArea: true,
    totalDistributed: 0,
  },
};
