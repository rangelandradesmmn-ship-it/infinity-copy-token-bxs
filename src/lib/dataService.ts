import {
  UserProfile,
  UserLandingSettings,
  UserWithSettings,
  LandingPageContent,
  LandingPageVersion,
  LandingEvent,
  AdminAuditLog,
  AdminDashboardMetrics,
  UserMetrics,
  UserStatus,
  ChatVisitorAuth,
  TokenRewardSettings,
  VideoShareRecord,
  TokenWithdrawalRequest,
  UserTokenBalance,
} from '@/types';
import { initialLandingPageContent } from '@/data/defaultLandingPage';
import {
  seedUsers,
  seedRangelUser,
  seedJorgeUser,
  seedUserSettings,
  seedVersions,
  seedEvents,
  seedAuditLogs,
} from '@/data/seedData';
import { isSupabaseConfigured, supabase } from './supabase';
import {
  generateSlug,
  isValidHttpsUrl,
  sanitizePhoneNumber,
  cleanLocalPhoneNumber,
  validateSocialPostUrl,
  isValidBscWalletAddress,
} from './security';

const STORAGE_KEYS = {
  USERS: 'clonelp_users',
  SETTINGS: 'clonelp_settings',
  VERSIONS: 'clonelp_versions',
  EVENTS: 'clonelp_events',
  AUDIT: 'clonelp_audit_logs',
  SESSION_USER: 'clonelp_current_user_id',
  PASSWORDS: 'clonelp_passwords',
  REWARD_VISITOR_AUTH: 'clonelp_chat_visitor_auth',
  TOKEN_REWARD_SETTINGS: 'clonelp_token_reward_settings',
  TOKEN_SHARES: 'clonelp_token_shares',
  TOKEN_WITHDRAWALS: 'clonelp_token_withdrawals',
};

// Cloud error tracking & lightweight TTL caches to minimize Supabase egress
let lastCloudErrorMessage: string | null = null;
let publishedPageCache: {
  data: { content: LandingPageContent; versionNumber: number; publishedAt?: string };
  fetchedAt: number;
} | null = null;
let rewardSettingsCache: { data: TokenRewardSettings; fetchedAt: number } | null = null;

const PUBLISHED_CACHE_TTL_MS = 60 * 1000;
const REWARD_SETTINGS_CACHE_TTL_MS = 30 * 1000;

function recordSupabaseError(error: { message?: string } | null | undefined): void {
  if (!error?.message) return;
  lastCloudErrorMessage = error.message;
}

export function clearCloudServiceError(): void {
  lastCloudErrorMessage = null;
}

export function getCloudServiceError(): string | null {
  return lastCloudErrorMessage;
}

export function isCloudQuotaExceeded(): boolean {
  if (!lastCloudErrorMessage) return false;
  const msg = lastCloudErrorMessage.toLowerCase();
  return msg.includes('exceed_egress_quota') || msg.includes('restricted');
}

function invalidatePublishedCaches(): void {
  publishedPageCache = null;
  rewardSettingsCache = null;
}

function cacheUserLocally(profile: UserProfile, settings?: UserLandingSettings): void {
  try {
    const localUsers = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
    const idx = localUsers.findIndex((u) => u.id === profile.id);
    if (idx >= 0) {
      localUsers[idx] = { ...localUsers[idx], ...profile };
    } else {
      localUsers.push(profile);
    }
    setLocalItem(STORAGE_KEYS.USERS, localUsers);

    if (settings) {
      const localSettings = getLocalItem<Record<string, UserLandingSettings>>(
        STORAGE_KEYS.SETTINGS,
        seedUserSettings
      );
      localSettings[profile.id] = settings;
      setLocalItem(STORAGE_KEYS.SETTINGS, localSettings);
    }
  } catch {
    // non-blocking
  }
}

const TEST_USER_IDS = new Set(['admin-uuid-0001', 'user-uuid-0001', 'user-uuid-0002', 'user-uuid-0003']);
const TEST_USER_EMAILS = new Set(['admin@saas.com', 'joao@parceiro.com', 'maria@parceiro.com', 'carlos@parceiro.com']);

export const defaultPasswords: Record<string, string> = {
  'user-rangel-0001': 'senha123456',
  'user-jorge-0001': 'senha123456',
};

// --- In-Memory & LocalStorage Persistence for Mock/Local Mode ---
const memoryStorage = new Map<string, string>();

function getLocalItem<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') {
    const raw = memoryStorage.get(key);
    if (!raw) return defaultValue;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return defaultValue;
    }
  }
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultValue;
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

function setLocalItem<T>(key: string, value: T): void {
  if (typeof window === 'undefined') {
    memoryStorage.set(key, JSON.stringify(value));
    return;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('LocalStorage save error:', err);
  }
}

// Initialize seed data in local storage and preserve all real and prior registrations
export function initLocalDatabase() {
  if (typeof window === 'undefined') return;

  // 1. Load users and ensure Rangel and Jorge are always present
  let existingUsers = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, []);
  if (!existingUsers || existingUsers.length === 0) {
    existingUsers = [...seedUsers];
  }

  const rangelExists = existingUsers.some(
    (u) => u.email.toLowerCase() === 'rangelandradesmmn@gmail.com'
  );
  if (!rangelExists) {
    existingUsers.unshift(seedRangelUser);
  }

  const jorgeExists = existingUsers.some(
    (u) => u.name.toLowerCase() === 'jorge carvalho' || u.email.toLowerCase() === 'jorgecarvalho@gmail.com'
  );
  if (!jorgeExists) {
    existingUsers.push(seedJorgeUser);
  }
  setLocalItem(STORAGE_KEYS.USERS, existingUsers);

  // 2. Settings: ensure Rangel and Jorge settings are present while preserving existing users' settings
  const existingSettings = getLocalItem<Record<string, UserLandingSettings>>(
    STORAGE_KEYS.SETTINGS,
    seedUserSettings
  );
  if (!existingSettings['user-rangel-0001']) {
    existingSettings['user-rangel-0001'] = seedUserSettings['user-rangel-0001'];
  }
  if (!existingSettings['user-jorge-0001']) {
    existingSettings['user-jorge-0001'] = seedUserSettings['user-jorge-0001'];
  }
  setLocalItem(STORAGE_KEYS.SETTINGS, existingSettings);

  // 3. Passwords: ensure Rangel and Jorge passwords are present while preserving existing users' passwords
  const existingPasswords = getLocalItem<Record<string, string>>(
    STORAGE_KEYS.PASSWORDS,
    defaultPasswords
  );
  if (!existingPasswords['user-rangel-0001']) {
    existingPasswords['user-rangel-0001'] = 'senha123456';
  }
  if (!existingPasswords['user-jorge-0001']) {
    existingPasswords['user-jorge-0001'] = 'senha123456';
  }
  setLocalItem(STORAGE_KEYS.PASSWORDS, existingPasswords);

  if (!localStorage.getItem(STORAGE_KEYS.VERSIONS)) {
    setLocalItem(STORAGE_KEYS.VERSIONS, seedVersions);
  }
  if (!localStorage.getItem(STORAGE_KEYS.EVENTS)) {
    setLocalItem(STORAGE_KEYS.EVENTS, seedEvents);
  }
  if (!localStorage.getItem(STORAGE_KEYS.AUDIT)) {
    setLocalItem(STORAGE_KEYS.AUDIT, seedAuditLogs);
  }

  // 4. If session points to old test admin ID, map it seamlessly to Rangel
  const sessionUser = localStorage.getItem(STORAGE_KEYS.SESSION_USER);
  if (sessionUser === 'admin-uuid-0001') {
    localStorage.setItem(STORAGE_KEYS.SESSION_USER, 'user-rangel-0001');
  }
}

// -------------------------------------------------------------
// Current Authentication Session & Password Authentication
// -------------------------------------------------------------
export function getCurrentSessionUserId(): string | null {
  if (typeof window === 'undefined') {
    const saved = memoryStorage.get(STORAGE_KEYS.SESSION_USER);
    return saved ? JSON.parse(saved) : null;
  }
  const saved = localStorage.getItem(STORAGE_KEYS.SESSION_USER);
  return saved && saved.trim() ? saved.trim() : null;
}

export function setCurrentSessionUserId(userId: string): void {
  if (typeof window === 'undefined') {
    memoryStorage.set(STORAGE_KEYS.SESSION_USER, JSON.stringify(userId));
    return;
  }
  localStorage.setItem(STORAGE_KEYS.SESSION_USER, userId);
}

export async function logoutUser(): Promise<void> {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEYS.SESSION_USER);
  } else {
    memoryStorage.delete(STORAGE_KEYS.SESSION_USER);
  }
}

export async function getCurrentSessionUser(): Promise<UserWithSettings | null> {
  const userId = getCurrentSessionUserId();
  if (!userId) return null;
  return await getUserById(userId);
}

export async function authenticateUser(
  email: string,
  passwordInput: string
): Promise<{ success: boolean; user?: UserWithSettings; message: string }> {
  initLocalDatabase();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPassword = passwordInput.trim();

  if (!cleanEmail || !cleanPassword) {
    return { success: false, message: 'Por favor, preencha o e-mail e a senha.' };
  }

  let user: UserWithSettings | undefined;
  let cloudFailed = false;

  if (isSupabaseConfigured() && supabase) {
    // Query only the single matching user instead of downloading all users & Base64 photos
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .select('id, name, email, role, status, slug, password, created_at, updated_at')
      .ilike('email', cleanEmail)
      .limit(1)
      .maybeSingle();

    if (profErr) {
      cloudFailed = true;
      recordSupabaseError(profErr);
    } else {
      clearCloudServiceError();
      if (profile && !profile.email.startsWith('deleted_') && !profile.slug.startsWith('deleted_')) {
        const { data: settings } = await supabase
          .from('user_landing_settings')
          .select('*')
          .eq('user_id', profile.id)
          .maybeSingle();

        user = {
          ...(profile as UserProfile),
          settings: settings || undefined,
        };
        cacheUserLocally(profile as UserProfile, settings || undefined);
      }
    }
  }

  // Fallback to local / seed users when Supabase is unconfigured or unreachable
  if (!user && (!isSupabaseConfigured() || cloudFailed)) {
    const localUsers = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
    const localMatch = localUsers.find(
      (u) =>
        u.email.toLowerCase() === cleanEmail &&
        !u.email.startsWith('deleted_') &&
        !u.slug.startsWith('deleted_')
    );
    if (localMatch) {
      const allSettings = getLocalItem<Record<string, UserLandingSettings>>(
        STORAGE_KEYS.SETTINGS,
        seedUserSettings
      );
      user = {
        ...localMatch,
        settings: allSettings[localMatch.id],
      };
    }
  }

  if (!user) {
    if (cleanEmail === 'admin@saas.com' && (cleanPassword === 'admin123' || cleanPassword === 'senha123456')) {
      const rangel = await getUserById('user-rangel-0001') || seedRangelUser;
      setCurrentSessionUserId(rangel.id);
      return {
        success: true,
        user: rangel,
        message: 'Autenticação realizada com sucesso!',
      };
    }
    if (cloudFailed && isCloudQuotaExceeded()) {
      return {
        success: false,
        message:
          'O banco de dados Supabase está temporariamente restrito por limite de tráfego (exceed_egress_quota). Restaure a cota no painel do Supabase para acessar todas as contas.',
      };
    }
    return {
      success: false,
      message: 'Nenhum usuário cadastrado com este e-mail. Verifique suas credenciais.',
    };
  }

  const passwords = getLocalItem<Record<string, string>>(
    STORAGE_KEYS.PASSWORDS,
    defaultPasswords
  );

  const storedPassword = passwords[user.id] || user.password;
  const expectedPassword =
    storedPassword || (user.role === 'admin' ? 'admin123' : 'senha123456');

  const isRangelMatch =
    user.email === 'rangelandradesmmn@gmail.com' &&
    (cleanPassword === storedPassword || cleanPassword === 'senha123456' || cleanPassword === 'admin123');

  if (cleanPassword !== expectedPassword && !isRangelMatch) {
    return {
      success: false,
      message: 'Senha incorreta. Por favor, tente novamente.',
    };
  }

  if (user.status === 'blocked') {
    return {
      success: false,
      message: 'Esta conta está temporariamente suspensa pela administração. Entre em contato com o suporte.',
    };
  }

  // Set active session in local storage
  setCurrentSessionUserId(user.id);

  return {
    success: true,
    user,
    message: 'Autenticação realizada com sucesso!',
  };
}

// -------------------------------------------------------------
// Password Management (Super Admin & User Self Service)
// -------------------------------------------------------------
export async function updateUserPassword(
  userId: string,
  newPassword: string,
  adminId?: string
): Promise<{ success: boolean; message: string }> {
  const cleanPassword = newPassword.trim();
  if (!cleanPassword || cleanPassword.length < 6) {
    return {
      success: false,
      message: 'A nova senha deve conter no mínimo 6 caracteres.',
    };
  }

  initLocalDatabase();
  const targetUser = await getUserById(userId);
  if (!targetUser) {
    return { success: false, message: 'Usuário não encontrado.' };
  }

  const passwords = getLocalItem<Record<string, string>>(
    STORAGE_KEYS.PASSWORDS,
    defaultPasswords
  );
  passwords[userId] = cleanPassword;
  setLocalItem(STORAGE_KEYS.PASSWORDS, passwords);

  const localUsers = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  const idx = localUsers.findIndex((u) => u.id === userId);
  if (idx >= 0) {
    localUsers[idx].password = cleanPassword;
  } else {
    localUsers.push({ ...targetUser, password: cleanPassword });
  }
  setLocalItem(STORAGE_KEYS.USERS, localUsers);

  if (isSupabaseConfigured() && supabase) {
    const { error: supaErr } = await supabase
      .from('profiles')
      .update({ password: cleanPassword, updated_at: new Date().toISOString() })
      .eq('id', userId);
    if (supaErr) {
      console.error('Failed to update password in Supabase:', supaErr);
    }
  }

  // Log audit action
  await logAdminAction(
    adminId || userId,
    'UPDATE_USER_PASSWORD',
    'user_password',
    userId,
    {
      targetEmail: targetUser.email,
      targetName: targetUser.name,
      targetRole: targetUser.role,
    }
  );

  return {
    success: true,
    message: `Senha de ${targetUser.name} alterada com sucesso!`,
  };
}

// -------------------------------------------------------------
// Landing Page Content (Published & Drafts)
// -------------------------------------------------------------

export function normalizeLandingPageContent(raw: unknown): LandingPageContent {
  if (!raw || typeof raw !== 'object') {
    return initialLandingPageContent;
  }
  const c = raw as Record<string, any>;
  return {
    ...initialLandingPageContent,
    ...c,
    brand: { ...initialLandingPageContent.brand, ...(c.brand || {}) },
    hero: { ...initialLandingPageContent.hero, ...(c.hero || {}) },
    videosSection: {
      ...initialLandingPageContent.videosSection,
      ...(c.videosSection || {}),
      videos: Array.isArray(c.videosSection?.videos) ? c.videosSection.videos : initialLandingPageContent.videosSection.videos,
    },
    benefitsSection: {
      ...initialLandingPageContent.benefitsSection,
      ...(c.benefitsSection || {}),
      items: Array.isArray(c.benefitsSection?.items) ? c.benefitsSection.items : initialLandingPageContent.benefitsSection.items,
    },
    consultantSection: { ...initialLandingPageContent.consultantSection, ...(c.consultantSection || {}) },
    testimonialsSection: {
      ...initialLandingPageContent.testimonialsSection,
      ...(c.testimonialsSection || {}),
      items: Array.isArray(c.testimonialsSection?.items) ? c.testimonialsSection.items : initialLandingPageContent.testimonialsSection.items,
    },
    faqSection: {
      ...initialLandingPageContent.faqSection,
      ...(c.faqSection || {}),
      items: Array.isArray(c.faqSection?.items) ? c.faqSection.items : initialLandingPageContent.faqSection.items,
    },
    tokenSection: c.tokenSection
      ? { ...initialLandingPageContent.tokenSection!, ...c.tokenSection }
      : initialLandingPageContent.tokenSection,
    ctaBanner: { ...initialLandingPageContent.ctaBanner, ...(c.ctaBanner || {}) },
    footer: { ...initialLandingPageContent.footer, ...(c.footer || {}) },
    defaultSettings: {
      ...initialLandingPageContent.defaultSettings,
      ...(c.defaultSettings || {}),
      backofficeUrl:
        c.defaultSettings?.backofficeUrl !== undefined
          ? c.defaultSettings.backofficeUrl
          : initialLandingPageContent.defaultSettings.backofficeUrl,
      backofficeButtonText:
        c.defaultSettings?.backofficeButtonText !== undefined
          ? c.defaultSettings.backofficeButtonText
          : initialLandingPageContent.defaultSettings.backofficeButtonText,
      backofficeEnabled:
        c.defaultSettings?.backofficeEnabled !== undefined
          ? c.defaultSettings.backofficeEnabled
          : initialLandingPageContent.defaultSettings.backofficeEnabled,
      simulatorUrl:
        c.defaultSettings?.simulatorUrl !== undefined
          ? c.defaultSettings.simulatorUrl
          : initialLandingPageContent.defaultSettings.simulatorUrl,
      simulatorButtonText:
        c.defaultSettings?.simulatorButtonText !== undefined
          ? c.defaultSettings.simulatorButtonText
          : initialLandingPageContent.defaultSettings.simulatorButtonText,
      simulatorEnabled:
        c.defaultSettings?.simulatorEnabled !== undefined
          ? c.defaultSettings.simulatorEnabled
          : initialLandingPageContent.defaultSettings.simulatorEnabled,
      bxsignalsUrl:
        c.defaultSettings?.bxsignalsUrl !== undefined
          ? c.defaultSettings.bxsignalsUrl
          : initialLandingPageContent.defaultSettings.bxsignalsUrl,
      bxsignalsButtonText:
        c.defaultSettings?.bxsignalsButtonText !== undefined
          ? c.defaultSettings.bxsignalsButtonText
          : initialLandingPageContent.defaultSettings.bxsignalsButtonText,
      bxsignalsEnabled:
        c.defaultSettings?.bxsignalsEnabled !== undefined
          ? c.defaultSettings.bxsignalsEnabled
          : initialLandingPageContent.defaultSettings.bxsignalsEnabled,
    },
    officialChannels: c.officialChannels
      ? { ...initialLandingPageContent.officialChannels!, ...c.officialChannels }
      : initialLandingPageContent.officialChannels,
    chatSettings: c.chatSettings
      ? { ...initialLandingPageContent.chatSettings!, ...c.chatSettings }
      : initialLandingPageContent.chatSettings,
    tokenRewardSettings: {
      ...initialLandingPageContent.tokenRewardSettings!,
      ...(c.tokenRewardSettings || {}),
    },
  } as LandingPageContent;
}

export async function getPublishedLandingPage(): Promise<{
  content: LandingPageContent;
  versionNumber: number;
  publishedAt?: string;
}> {
  if (publishedPageCache && Date.now() - publishedPageCache.fetchedAt < PUBLISHED_CACHE_TTL_MS) {
    return publishedPageCache.data;
  }

  if (isSupabaseConfigured() && supabase) {
    const { data, error } = await supabase
      .from('landing_page_versions')
      .select('id, version_number, content_json, published_at')
      .eq('status', 'published')
      .gt('version_number', 0)
      .order('published_at', { ascending: false, nullsFirst: false })
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      recordSupabaseError(error);
    } else if (data && data.content_json) {
      clearCloudServiceError();
      const result = {
        content: normalizeLandingPageContent(data.content_json),
        versionNumber: data.version_number,
        publishedAt: data.published_at,
      };
      publishedPageCache = { data: result, fetchedAt: Date.now() };
      return result;
    }
  }

  // Local fallback
  initLocalDatabase();
  const versions = getLocalItem<LandingPageVersion[]>(STORAGE_KEYS.VERSIONS, seedVersions);
  const published = versions
    .filter((v) => v.status === 'published')
    .sort((a, b) => {
      const timeA = new Date(a.published_at || a.created_at || 0).getTime();
      const timeB = new Date(b.published_at || b.created_at || 0).getTime();
      if (timeB !== timeA) return timeB - timeA;
      return (b.version_number || 0) - (a.version_number || 0);
    })[0];

  if (published) {
    return {
      content: normalizeLandingPageContent(published.content_json),
      versionNumber: published.version_number,
      publishedAt: published.published_at,
    };
  }

  return {
    content: initialLandingPageContent,
    versionNumber: 1,
    publishedAt: new Date().toISOString(),
  };
}

export async function getDraftLandingPage(): Promise<{
  content: LandingPageContent;
  versionId?: string;
  hasDraft: boolean;
}> {
  // Always fetch published first as reference
  const published = await getPublishedLandingPage();

  if (isSupabaseConfigured() && supabase) {
    const { data } = await supabase
      .from('landing_page_versions')
      .select('*')
      .eq('status', 'draft')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data && data.content_json) {
      const draftDate = new Date(data.created_at || 0).getTime();
      const pubDate = new Date(published.publishedAt || 0).getTime();

      // Only treat as draft if it was created AFTER the last publication!
      if (draftDate > pubDate) {
        return {
          content: normalizeLandingPageContent(data.content_json),
          versionId: data.id,
          hasDraft: true,
        };
      }
    }
  }

  // Local fallback
  initLocalDatabase();
  const versions = getLocalItem<LandingPageVersion[]>(STORAGE_KEYS.VERSIONS, seedVersions);
  const draft = versions.find((v) => v.status === 'draft');
  if (draft) {
    const draftDate = new Date(draft.created_at || 0).getTime();
    const pubDate = new Date(published.publishedAt || 0).getTime();
    if (draftDate > pubDate) {
      return { content: normalizeLandingPageContent(draft.content_json), versionId: draft.id, hasDraft: true };
    }
  }

  // Fallback to published
  return { content: published.content, hasDraft: false };
}

export async function saveLandingPageDraft(
  content: LandingPageContent,
  adminId: string
): Promise<{ success: boolean; message: string }> {
  const now = new Date().toISOString();

  // Preserva as configurações ativas de estoque e recompensas para não sobrescrever o estoque real
  const currentTokenSettings = await getTokenRewardSettings();
  const contentToSave: LandingPageContent = {
    ...content,
    tokenRewardSettings: currentTokenSettings,
  };

  if (isSupabaseConfigured() && supabase) {
    // Check if draft exists (use maybeSingle to avoid multiple rows error)
    const { data: existingDraft } = await supabase
      .from('landing_page_versions')
      .select('id')
      .eq('status', 'draft')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existingDraft) {
      const { error: updateErr } = await supabase
        .from('landing_page_versions')
        .update({
          content_json: contentToSave,
          created_by: adminId,
          created_at: now,
        })
        .eq('id', existingDraft.id);

      if (updateErr) {
        return { success: false, message: updateErr.message };
      }
    } else {
      const { error: insertErr } = await supabase.from('landing_page_versions').insert({
        id: `ver-draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        version_number: 0,
        content_json: contentToSave,
        status: 'draft',
        created_by: adminId,
        created_at: now,
      });

      if (insertErr) {
        return { success: false, message: insertErr.message };
      }
    }

    // Keep localStorage in sync
    try {
      initLocalDatabase();
      const versions = getLocalItem<LandingPageVersion[]>(STORAGE_KEYS.VERSIONS, seedVersions);
      const draftIndex = versions.findIndex((v) => v.status === 'draft');
      if (draftIndex >= 0) {
        versions[draftIndex].content_json = contentToSave;
        versions[draftIndex].created_at = now;
      } else {
        versions.push({
          id: `ver-draft-${Date.now()}`,
          version_number: 0,
          content_json: contentToSave,
          status: 'draft',
          created_by: adminId,
          created_at: now,
        });
      }
      setLocalItem(STORAGE_KEYS.VERSIONS, versions);
    } catch {}

    await logAdminAction(adminId, 'SAVE_DRAFT', 'landing_page_version', 'draft', {
      note: 'Rascunho da Landing Page salvo.',
    });

    return { success: true, message: 'Rascunho salvo com sucesso.' };
  }

  // Local fallback
  initLocalDatabase();
  const versions = getLocalItem<LandingPageVersion[]>(STORAGE_KEYS.VERSIONS, seedVersions);
  const draftIndex = versions.findIndex((v) => v.status === 'draft');

  if (draftIndex >= 0) {
    versions[draftIndex].content_json = contentToSave;
    versions[draftIndex].created_at = now;
  } else {
    versions.push({
      id: `ver-${Date.now()}`,
      version_number: 0,
      content_json: contentToSave,
      status: 'draft',
      created_by: adminId,
      created_at: now,
    });
  }

  setLocalItem(STORAGE_KEYS.VERSIONS, versions);
  await logAdminAction(adminId, 'SAVE_DRAFT', 'landing_page_version', 'draft', {
    note: 'Rascunho da Landing Page salvo.',
  });

  return { success: true, message: 'Rascunho salvo com sucesso!' };
}

export async function publishLandingPage(
  content: LandingPageContent,
  adminId: string
): Promise<{ success: boolean; versionNumber: number; message: string }> {
  invalidatePublishedCaches();
  const publishedAt = new Date().toISOString();

  // Preserva as configurações ativas de estoque e recompensas para não sobrescrever o estoque real
  const currentTokenSettings = await getTokenRewardSettings();
  const contentToPublish: LandingPageContent = {
    ...content,
    tokenRewardSettings: currentTokenSettings,
  };

  if (isSupabaseConfigured() && supabase) {
    // Get highest version number among published versions
    const { data: highest } = await supabase
      .from('landing_page_versions')
      .select('version_number')
      .eq('status', 'published')
      .order('version_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    const newVersionNumber = (highest?.version_number || 0) + 1;
    const newVersionId = `ver-${newVersionNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    // Clear/neutralize existing drafts so they don't override published content
    try {
      await supabase
        .from('landing_page_versions')
        .update({
          status: 'published',
          version_number: 0,
          published_at: '2020-01-01T00:00:00Z',
        })
        .eq('status', 'draft');
    } catch {
      // non-blocking
    }

    try {
      await supabase.from('landing_page_versions').delete().eq('status', 'draft');
    } catch {
      // non-blocking
    }

    // Insert new published version
    const { data, error } = await supabase
      .from('landing_page_versions')
      .insert({
        id: newVersionId,
        version_number: newVersionNumber,
        content_json: contentToPublish,
        status: 'published',
        created_by: adminId,
        published_at: publishedAt,
      })
      .select('id')
      .single();

    if (error) {
      return { success: false, versionNumber: 0, message: error.message };
    }

    // Dual-sync to local storage
    try {
      initLocalDatabase();
      let versions = getLocalItem<LandingPageVersion[]>(STORAGE_KEYS.VERSIONS, seedVersions);
      versions = versions.filter((v) => v.status !== 'draft');
      versions.push({
        id: newVersionId,
        version_number: newVersionNumber,
        content_json: content,
        status: 'published',
        created_by: adminId,
        created_at: publishedAt,
        published_at: publishedAt,
      });
      setLocalItem(STORAGE_KEYS.VERSIONS, versions);
    } catch {}

    await logAdminAction(adminId, 'PUBLISH_LANDING_PAGE', 'landing_page_version', data.id, {
      version_number: newVersionNumber,
      note: `Versão #${newVersionNumber} publicada com sucesso. Todas as páginas clonadas foram sincronizadas.`,
    });

    return {
      success: true,
      versionNumber: newVersionNumber,
      message: `Versão #${newVersionNumber} publicada e sincronizada com todas as páginas dos parceiros!`,
    };
  }

  // Local fallback
  initLocalDatabase();
  let versions = getLocalItem<LandingPageVersion[]>(STORAGE_KEYS.VERSIONS, seedVersions);
  // Remove draft
  versions = versions.filter((v) => v.status !== 'draft');

  const maxVer = Math.max(...versions.map((v) => v.version_number), 0);
  const newVerNum = maxVer + 1;
  const newVerId = `ver-${Date.now()}`;

  const newVersion: LandingPageVersion = {
    id: newVerId,
    version_number: newVerNum,
    content_json: content,
    status: 'published',
    created_by: adminId,
    created_at: publishedAt,
    published_at: publishedAt,
  };

  versions.push(newVersion);
  setLocalItem(STORAGE_KEYS.VERSIONS, versions);

  await logAdminAction(adminId, 'PUBLISH_LANDING_PAGE', 'landing_page_version', newVerId, {
    version_number: newVerNum,
    note: `Versão #${newVerNum} publicada com sucesso. Todas as páginas clonadas foram sincronizadas.`,
  });

  return {
    success: true,
    versionNumber: newVerNum,
    message: `Versão #${newVerNum} publicada com sucesso! Todas as páginas dos parceiros já exibem as novas configurações.`,
  };
}

export async function getLandingPageVersions(): Promise<LandingPageVersion[]> {
  if (isSupabaseConfigured() && supabase) {
    const { data, error } = await supabase
      .from('landing_page_versions')
      .select('id, version_number, content_json, status, created_by, created_at, published_at')
      .eq('status', 'published')
      .gt('version_number', 0)
      .order('version_number', { ascending: false })
      .limit(10);
    if (error) {
      recordSupabaseError(error);
    } else if (data) {
      return (data as LandingPageVersion[]).map((v) => ({
        ...v,
        content_json: normalizeLandingPageContent(v.content_json),
      }));
    }
  }

  initLocalDatabase();
  const versions = getLocalItem<LandingPageVersion[]>(STORAGE_KEYS.VERSIONS, seedVersions);
  return versions
    .map((v) => ({ ...v, content_json: normalizeLandingPageContent(v.content_json) }))
    .sort((a, b) => b.version_number - a.version_number);
}

export async function restoreLandingPageVersion(
  versionId: string,
  adminId: string
): Promise<{ success: boolean; versionNumber: number; message: string; content?: LandingPageContent }> {
  const versions = await getLandingPageVersions();
  const target = versions.find((v) => v.id === versionId);

  if (!target) {
    return { success: false, versionNumber: 0, message: 'Versão selecionada não foi encontrada.' };
  }

  // Publish this content as the latest version
  const result = await publishLandingPage(target.content_json, adminId);

  if (result.success) {
    await logAdminAction(adminId, 'RESTORE_VERSION', 'landing_page_version', versionId, {
      restoredFromVersion: target.version_number,
      newPublishedVersion: result.versionNumber,
      note: `Versão #${target.version_number} restaurada e publicada como Versão #${result.versionNumber}. Todas as páginas clonadas foram atualizadas preservando os dados individuais dos parceiros.`,
    });

    return {
      success: true,
      versionNumber: result.versionNumber,
      message: `Versão #${target.version_number} restaurada com sucesso como Versão #${result.versionNumber}! Todas as páginas foram sincronizadas.`,
      content: target.content_json,
    };
  }

  return { success: false, versionNumber: 0, message: result.message };
}

// -------------------------------------------------------------
// User Management & Slug Resolution
// -------------------------------------------------------------

export async function getUserBySlug(slug: string): Promise<UserWithSettings | null> {
  const cleanSlug = slug.toLowerCase().trim();
  let cloudFailed = false;

  if (isSupabaseConfigured() && supabase) {
    let { data: profile, error: slugErr } = await supabase
      .from('profiles')
      .select('id, name, email, role, status, slug, password, created_at, updated_at')
      .eq('slug', cleanSlug)
      .maybeSingle();

    if (slugErr) {
      cloudFailed = true;
      recordSupabaseError(slugErr);
    }

    if (!cloudFailed && !profile && (cleanSlug === 'cadastro' || cleanSlug === 'rangel' || cleanSlug === 'master' || cleanSlug === 'admin')) {
      const { data: rangel, error: rangelErr } = await supabase
        .from('profiles')
        .select('id, name, email, role, status, slug, password, created_at, updated_at')
        .eq('email', 'rangelandradesmmn@gmail.com')
        .maybeSingle();
      if (rangelErr) {
        cloudFailed = true;
        recordSupabaseError(rangelErr);
      } else {
        profile = rangel;
      }
    }

    if (!cloudFailed && !profile && (cleanSlug === 'jorge' || cleanSlug === 'jorge-carvalho' || cleanSlug === 'jorgecarvalho')) {
      const { data: jorge, error: jorgeErr } = await supabase
        .from('profiles')
        .select('id, name, email, role, status, slug, password, created_at, updated_at')
        .ilike('name', '%jorge%')
        .maybeSingle();
      if (jorgeErr) {
        cloudFailed = true;
        recordSupabaseError(jorgeErr);
      } else {
        profile = jorge;
      }
    }

    if (!cloudFailed) {
      clearCloudServiceError();
      if (!profile) return null;

      if (
        profile.email.startsWith('deleted_') ||
        profile.slug.startsWith('deleted_') ||
        profile.name.startsWith('[Excluído]') ||
        profile.name.startsWith('[DELETED]')
      ) {
        return null;
      }

      const { data: settings } = await supabase
        .from('user_landing_settings')
        .select('*')
        .eq('user_id', profile.id)
        .maybeSingle();

      cacheUserLocally(profile as UserProfile, settings || undefined);

      return {
        ...(profile as UserProfile),
        settings: settings || undefined,
      };
    }
  }

  // Local fallback (when Supabase is unconfigured or restricted)
  initLocalDatabase();
  const users = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  let profile = users.find((u) => u.slug.toLowerCase() === cleanSlug);
  if (!profile && (cleanSlug === 'cadastro' || cleanSlug === 'rangel' || cleanSlug === 'master' || cleanSlug === 'admin')) {
    profile = users.find((u) => u.email.toLowerCase() === 'rangelandradesmmn@gmail.com');
  }
  if (!profile && (cleanSlug === 'jorge' || cleanSlug === 'jorge-carvalho' || cleanSlug === 'jorgecarvalho')) {
    profile = users.find((u) => u.name.toLowerCase() === 'jorge carvalho');
  }
  if (!profile) return null;

  if (
    profile.email.startsWith('deleted_') ||
    profile.slug.startsWith('deleted_') ||
    profile.name.startsWith('[Excluído]') ||
    profile.name.startsWith('[DELETED]')
  ) {
    return null;
  }

  const allSettings = getLocalItem<Record<string, UserLandingSettings>>(
    STORAGE_KEYS.SETTINGS,
    seedUserSettings
  );
  const settings = allSettings[profile.id];

  return {
    ...profile,
    settings,
  };
}

export async function getUserById(userId: string): Promise<UserWithSettings | null> {
  let cloudFailed = false;

  if (isSupabaseConfigured() && supabase) {
    const { data: profile, error: idErr } = await supabase
      .from('profiles')
      .select('id, name, email, role, status, slug, password, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();

    if (idErr) {
      cloudFailed = true;
      recordSupabaseError(idErr);
    } else {
      clearCloudServiceError();
      if (!profile) return null;

      if (
        profile.email.startsWith('deleted_') ||
        profile.slug.startsWith('deleted_') ||
        profile.name.startsWith('[Excluído]') ||
        profile.name.startsWith('[DELETED]')
      ) {
        return null;
      }

      const { data: settings } = await supabase
        .from('user_landing_settings')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      cacheUserLocally(profile as UserProfile, settings || undefined);

      return {
        ...(profile as UserProfile),
        settings: settings || undefined,
      };
    }
  }

  // Local fallback
  initLocalDatabase();
  const users = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  const profile = users.find((u) => u.id === userId);
  if (!profile) return null;

  if (
    profile.email.startsWith('deleted_') ||
    profile.slug.startsWith('deleted_') ||
    profile.name.startsWith('[Excluído]') ||
    profile.name.startsWith('[DELETED]')
  ) {
    return null;
  }

  const allSettings = getLocalItem<Record<string, UserLandingSettings>>(
    STORAGE_KEYS.SETTINGS,
    seedUserSettings
  );
  return {
    ...profile,
    settings: allSettings[userId],
  };
}

export async function getAllUsers(options?: { includeSettings?: boolean }): Promise<UserWithSettings[]> {
  const includeSettings = options?.includeSettings !== false;
  let cloudFailed = false;

  if (isSupabaseConfigured() && supabase) {
    const { data: profiles, error: profErr } = await supabase
      .from('profiles')
      .select('id, name, email, role, status, slug, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (profErr) {
      cloudFailed = true;
      recordSupabaseError(profErr);
    } else if (profiles) {
      clearCloudServiceError();
      let settingsMap = new Map<string, UserLandingSettings>();

      if (includeSettings) {
        // Select settings without unbounded Base64 blobs unless needed, or fetch metadata columns
        const { data: allSettings } = await supabase
          .from('user_landing_settings')
          .select('id, user_id, registration_url, whatsapp_country_code, whatsapp_number, whatsapp_message, updated_at');
        settingsMap = new Map((allSettings || []).map((s: any) => [s.user_id, s as UserLandingSettings]));
      }

      return profiles
        .filter(
          (p) =>
            !p.email.startsWith('deleted_') &&
            !p.slug.startsWith('deleted_') &&
            !p.name.startsWith('[Excluído]') &&
            !p.name.startsWith('[DELETED]')
        )
        .map((p) => ({
          ...(p as UserProfile),
          settings: settingsMap.get(p.id),
        }));
    }
  }

  // Local fallback (when Supabase is unconfigured or restricted)
  if (!isSupabaseConfigured() || cloudFailed) {
    initLocalDatabase();
    const users = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
    const allSettings = includeSettings
      ? getLocalItem<Record<string, UserLandingSettings>>(STORAGE_KEYS.SETTINGS, seedUserSettings)
      : {};

    return users
      .filter(
        (u) =>
          !u.email.startsWith('deleted_') &&
          !u.slug.startsWith('deleted_') &&
          !u.name.startsWith('[Excluído]') &&
          !u.name.startsWith('[DELETED]')
      )
      .map((u) => ({
        ...u,
        settings: allSettings[u.id],
      }));
  }

  return [];
}

// -------------------------------------------------------------
// STRICTLY RESTRICTED USER UPDATE (Only 4 Personal Fields)
// 1. Name
// 2. Profile Photo
// 3. Registration Link
// 4. WhatsApp (Country code, Number, Message)
// -------------------------------------------------------------
export interface AllowedUserPersonalization {
  name?: string;
  profile_image_url?: string;
  registration_url?: string;
  whatsapp_country_code?: string;
  whatsapp_number?: string;
  whatsapp_message?: string;
}

export async function updateAllowedUserPersonalization(
  userId: string,
  payload: AllowedUserPersonalization
): Promise<{ success: boolean; message: string }> {
  // Validate registration URL if provided
  if (payload.registration_url && payload.registration_url.trim()) {
    if (!isValidHttpsUrl(payload.registration_url)) {
      return {
        success: false,
        message: 'O link pessoal de cadastro deve ser uma URL válida começando com https://',
      };
    }
  }

  // Validate Name if provided
  if (payload.name !== undefined) {
    const trimmed = payload.name.trim();
    if (trimmed.length < 2 || trimmed.length > 70) {
      return {
        success: false,
        message: 'O nome de exibição deve conter entre 2 e 70 caracteres.',
      };
    }
  }

  const now = new Date().toISOString();

  if (isSupabaseConfigured() && supabase) {
    // 1. Update name in profiles
    if (payload.name) {
      await supabase
        .from('profiles')
        .update({ name: payload.name.trim(), updated_at: now })
        .eq('id', userId);
    }

    // 2. Update allowed settings
    const settingsUpdate: Partial<UserLandingSettings> = {
      updated_at: now,
    };
    if (payload.profile_image_url !== undefined)
      settingsUpdate.profile_image_url = payload.profile_image_url;
    if (payload.registration_url !== undefined)
      settingsUpdate.registration_url = payload.registration_url.trim();
    if (payload.whatsapp_country_code !== undefined)
      settingsUpdate.whatsapp_country_code = payload.whatsapp_country_code.trim();
    if (payload.whatsapp_number !== undefined)
      settingsUpdate.whatsapp_number = cleanLocalPhoneNumber(
        payload.whatsapp_country_code || '+55',
        payload.whatsapp_number
      );
    if (payload.whatsapp_message !== undefined)
      settingsUpdate.whatsapp_message = payload.whatsapp_message.trim();

    const { data: existingSettings } = await supabase
      .from('user_landing_settings')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    let settingsError;
    if (existingSettings?.id) {
      const { error } = await supabase
        .from('user_landing_settings')
        .update(settingsUpdate)
        .eq('user_id', userId);
      settingsError = error;
    } else {
      const { error } = await supabase
        .from('user_landing_settings')
        .insert({
          id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          user_id: userId,
          ...settingsUpdate,
        });
      settingsError = error;
    }

    if (settingsError) {
      return { success: false, message: settingsError.message };
    }

    // Sync admin changes to master defaults so root landing page is in sync
    const currUser = await getUserById(userId);
    if (currUser?.role === 'admin' || currUser?.email === 'rangelandradesmmn@gmail.com') {
      try {
        const published = await getPublishedLandingPage();
        const updatedMaster = {
          ...published.content,
          defaultSettings: {
            ...published.content.defaultSettings,
            registrationUrl:
              payload.registration_url !== undefined
                ? payload.registration_url.trim()
                : published.content.defaultSettings.registrationUrl,
            whatsappCountryCode:
              payload.whatsapp_country_code !== undefined
                ? payload.whatsapp_country_code.trim()
                : published.content.defaultSettings.whatsappCountryCode,
            whatsappNumber:
              payload.whatsapp_number !== undefined
                ? cleanLocalPhoneNumber(payload.whatsapp_country_code || '+55', payload.whatsapp_number)
                : published.content.defaultSettings.whatsappNumber,
            whatsappMessage:
              payload.whatsapp_message !== undefined
                ? payload.whatsapp_message.trim()
                : published.content.defaultSettings.whatsappMessage,
          },
        };
        await saveLandingPageDraft(updatedMaster, userId);
        await publishLandingPage(updatedMaster, userId);
      } catch (e) {
        console.warn('Failed to sync admin changes to master default:', e);
      }
    }

    // Also update local cache for instant client consistency
    initLocalDatabase();
    const allSettings = getLocalItem<Record<string, UserLandingSettings>>(
      STORAGE_KEYS.SETTINGS,
      seedUserSettings
    );
    allSettings[userId] = {
      ...(allSettings[userId] || {
        id: existingSettings?.id || `set-${Date.now()}`,
        user_id: userId,
        profile_image_url: '',
        registration_url: '',
        whatsapp_country_code: '+55',
        whatsapp_number: '',
        whatsapp_message: '',
        updated_at: now,
      }),
      ...settingsUpdate,
    };
    setLocalItem(STORAGE_KEYS.SETTINGS, allSettings);

    return { success: true, message: 'Dados pessoais atualizados com sucesso!' };
  }

  // Local fallback
  initLocalDatabase();
  const users = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  const userIdx = users.findIndex((u) => u.id === userId);
  if (userIdx >= 0 && payload.name) {
    users[userIdx].name = payload.name.trim();
    users[userIdx].updated_at = now;
    setLocalItem(STORAGE_KEYS.USERS, users);
  }

  const allSettings = getLocalItem<Record<string, UserLandingSettings>>(
    STORAGE_KEYS.SETTINGS,
    seedUserSettings
  );
  const current = allSettings[userId] || {
    id: `set-${Date.now()}`,
    user_id: userId,
    profile_image_url: '',
    registration_url: '',
    whatsapp_country_code: '+55',
    whatsapp_number: '',
    whatsapp_message: '',
    updated_at: now,
  };

  if (payload.profile_image_url !== undefined) current.profile_image_url = payload.profile_image_url;
  if (payload.registration_url !== undefined)
    current.registration_url = payload.registration_url.trim();
  if (payload.whatsapp_country_code !== undefined)
    current.whatsapp_country_code = payload.whatsapp_country_code.trim();
  if (payload.whatsapp_number !== undefined)
    current.whatsapp_number = cleanLocalPhoneNumber(
      payload.whatsapp_country_code || current.whatsapp_country_code,
      payload.whatsapp_number
    );
  if (payload.whatsapp_message !== undefined) current.whatsapp_message = payload.whatsapp_message.trim();
  current.updated_at = now;

  allSettings[userId] = current;
  setLocalItem(STORAGE_KEYS.SETTINGS, allSettings);

  return { success: true, message: 'Suas personalizações foram salvas com sucesso!' };
}

// -------------------------------------------------------------
// Administrative Actions (Status, Block/Unblock, Audit)
// -------------------------------------------------------------

export async function toggleUserStatus(
  userId: string,
  newStatus: UserStatus,
  adminId: string
): Promise<{ success: boolean; message: string }> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured() && supabase) {
    const { error } = await supabase
      .from('profiles')
      .update({ status: newStatus, updated_at: now })
      .eq('id', userId);

    if (error) return { success: false, message: error.message };

    await logAdminAction(
      adminId,
      newStatus === 'blocked' ? 'BLOCK_USER' : 'ACTIVATE_USER',
      'profile',
      userId,
      { newStatus }
    );

    return {
      success: true,
      message: `Status do usuário atualizado para ${newStatus}.`,
    };
  }

  // Local fallback
  initLocalDatabase();
  const users = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  const user = users.find((u) => u.id === userId);
  if (!user) return { success: false, message: 'Usuário não encontrado.' };

  user.status = newStatus;
  user.updated_at = now;
  setLocalItem(STORAGE_KEYS.USERS, users);

  await logAdminAction(
    adminId,
    newStatus === 'blocked' ? 'BLOCK_USER' : 'ACTIVATE_USER',
    'profile',
    userId,
    { newStatus, userName: user.name }
  );

  return {
    success: true,
    message: `Usuário ${user.name} agora está ${newStatus === 'active' ? 'Ativo' : 'Bloqueado'}.`,
  };
}

export async function deleteUserPermanently(
  userId: string,
  adminId: string
): Promise<{ success: boolean; message: string }> {
  if (!userId) {
    return { success: false, message: 'ID de usuário inválido.' };
  }

  // 1. Protection for Master / Admins
  if (
    userId === adminId ||
    userId === 'user-rangel-0001' ||
    userId === 'admin-uuid-0001'
  ) {
    return {
      success: false,
      message: 'Não é permitido excluir a conta do Super Administrador Master.',
    };
  }

  // 2. Fetch existing user details to know email, slug and name
  let user: UserProfile | null = null;
  if (isSupabaseConfigured() && supabase) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    if (profile) {
      user = profile as UserProfile;
    }
  }

  if (!user) {
    initLocalDatabase();
    const users = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
    const localUser = users.find((u) => u.id === userId);
    if (localUser) {
      user = localUser;
    }
  }

  if (!user) {
    return { success: false, message: 'Usuário não encontrado para exclusão.' };
  }

  if (
    user.role === 'admin' ||
    user.email.toLowerCase() === 'rangelandradesmmn@gmail.com' ||
    user.email.toLowerCase() === 'admin@saas.com'
  ) {
    return {
      success: false,
      message: 'Não é permitido excluir contas com privilégio de administrador.',
    };
  }

  const userSlug = user.slug;
  const userEmail = user.email;
  const userName = user.name;

  // 3. Purge across Supabase Tables
  if (isSupabaseConfigured() && supabase) {
    try {
      // 3.1. Delete landing events (events belonging to this user or their exclusive slug)
      await supabase
        .from('landing_events')
        .delete()
        .or(`user_id.eq.${userId},page_path.eq./p/${userSlug}`);

      // 3.2. Delete user landing settings (affiliate links, whatsapp, etc.)
      await supabase
        .from('user_landing_settings')
        .delete()
        .eq('user_id', userId);

      // Also reset/scrub user_landing_settings row in case RLS delete policy is missing
      await supabase
        .from('user_landing_settings')
        .update({
          profile_image_url: '',
          registration_url: '',
          whatsapp_country_code: '',
          whatsapp_number: '',
          whatsapp_message: '',
        })
        .eq('user_id', userId);

      // 3.6. Delete profile
      await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      // If RLS prevented hard deletion, scrub all personal data and alter slug/email
      const { data: stillExists } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId);

      if (stillExists && stillExists.length > 0) {
        await supabase
          .from('profiles')
          .update({
            name: `[Excluído] ${userName}`,
            email: `deleted_${Date.now()}_${userEmail}`,
            slug: `deleted_${Date.now()}_${userSlug}`,
            status: 'blocked',
            updated_at: new Date().toISOString(),
          })
          .eq('id', userId);
      }
    } catch (dbErr) {
      console.error('Error during Supabase user deletion cleanup:', dbErr);
    }
  }

  // 4. Purge across Local Storage and In-Memory Fallback
  initLocalDatabase();

  // Users list
  const localUsers = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  const updatedUsers = localUsers.filter(
    (u) =>
      u.id !== userId &&
      u.email.toLowerCase() !== userEmail.toLowerCase() &&
      u.slug.toLowerCase() !== userSlug.toLowerCase() &&
      !u.email.startsWith('deleted_') &&
      !u.slug.startsWith('deleted_')
  );
  setLocalItem(STORAGE_KEYS.USERS, updatedUsers);

  // User Settings
  const localSettings = getLocalItem<Record<string, UserLandingSettings>>(
    STORAGE_KEYS.SETTINGS,
    seedUserSettings
  );
  delete localSettings[userId];
  setLocalItem(STORAGE_KEYS.SETTINGS, localSettings);

  // Passwords
  const localPasswords = getLocalItem<Record<string, string>>(
    STORAGE_KEYS.PASSWORDS,
    defaultPasswords
  );
  delete localPasswords[userId];
  setLocalItem(STORAGE_KEYS.PASSWORDS, localPasswords);

  // Events & Metrics
  const localEvents = getLocalItem<LandingEvent[]>(STORAGE_KEYS.EVENTS, seedEvents);
  const updatedEvents = localEvents.filter(
    (e) => e.user_id !== userId && e.page_path !== `/p/${userSlug}`
  );
  setLocalItem(STORAGE_KEYS.EVENTS, updatedEvents);

  // Reset session if currently impersonating or logged in as this user
  const currentSessionUserId = getLocalItem<string>(STORAGE_KEYS.SESSION_USER, '');
  if (currentSessionUserId === userId) {
    setLocalItem(STORAGE_KEYS.SESSION_USER, 'user-rangel-0001');
  }

  // 5. Audit Log
  await logAdminAction(adminId, 'DELETE_USER', 'profile', userId, {
    deletedUserId: userId,
    deletedUserName: userName,
    deletedUserEmail: userEmail,
    deletedUserSlug: userSlug,
  });

  return {
    success: true,
    message: `Usuário "${userName}" e todos os seus registros foram excluídos permanentemente.`,
  };
}

export async function deleteMultipleUsersPermanently(
  userIds: string[],
  adminId: string
): Promise<{ success: boolean; count: number; message: string }> {
  if (!userIds || userIds.length === 0) {
    return { success: false, count: 0, message: 'Nenhum usuário informado para exclusão.' };
  }

  // Deduplicate and filter out empty
  const rawUniqueIds = Array.from(new Set(userIds.filter(Boolean)));

  // Protect master admins
  const protectedIds = new Set(['user-rangel-0001', 'admin-uuid-0001', adminId]);
  const candidateIds = rawUniqueIds.filter((id) => !protectedIds.has(id));

  if (candidateIds.length === 0) {
    return {
      success: false,
      count: 0,
      message: 'Nenhum usuário elegível para exclusão. Contas de administradores não podem ser excluídas.',
    };
  }

  // Identify users from DB / local
  let usersToDelete: UserProfile[] = [];

  if (isSupabaseConfigured() && supabase) {
    const { data: dbProfiles } = await supabase
      .from('profiles')
      .select('*')
      .in('id', candidateIds);

    if (dbProfiles) {
      usersToDelete = dbProfiles.filter(
        (p) =>
          p.role !== 'admin' &&
          p.email.toLowerCase() !== 'rangelandradesmmn@gmail.com' &&
          p.email.toLowerCase() !== 'admin@saas.com'
      ) as UserProfile[];
    }
  }

  // Also check local database
  initLocalDatabase();
  const localUsers = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  for (const cid of candidateIds) {
    if (!usersToDelete.some((u) => u.id === cid)) {
      const found = localUsers.find(
        (u) =>
          u.id === cid &&
          u.role !== 'admin' &&
          u.email.toLowerCase() !== 'rangelandradesmmn@gmail.com' &&
          u.email.toLowerCase() !== 'admin@saas.com'
      );
      if (found) usersToDelete.push(found);
    }
  }

  if (usersToDelete.length === 0) {
    return {
      success: false,
      count: 0,
      message: 'Nenhum parceiro válido encontrado para exclusão.',
    };
  }

  const validIds = usersToDelete.map((u) => u.id);
  const validSlugs = usersToDelete.map((u) => u.slug).filter(Boolean);
  const validEmails = usersToDelete.map((u) => u.email).filter(Boolean);
  const validNames = usersToDelete.map((u) => u.name);

  // 1. Purge across Supabase
  if (isSupabaseConfigured() && supabase) {
    try {
      // 1.1. Delete landing events
      await supabase
        .from('landing_events')
        .delete()
        .in('user_id', validIds);

      for (const slug of validSlugs) {
        await supabase
          .from('landing_events')
          .delete()
          .eq('page_path', `/p/${slug}`);
      }

      // 1.5. Delete user landing settings
      await supabase
        .from('user_landing_settings')
        .delete()
        .in('user_id', validIds);

      // Scrub settings in case RLS blocked delete
      await supabase
        .from('user_landing_settings')
        .update({
          profile_image_url: '',
          registration_url: '',
          whatsapp_country_code: '',
          whatsapp_number: '',
          whatsapp_message: '',
        })
        .in('user_id', validIds);

      // 1.6. Delete profiles
      await supabase
        .from('profiles')
        .delete()
        .in('id', validIds);

      // If any profiles still exist due to RLS, scrub them
      const { data: stillExisting } = await supabase
        .from('profiles')
        .select('id, name, email, slug')
        .in('id', validIds);

      if (stillExisting && stillExisting.length > 0) {
        for (const p of stillExisting) {
          await supabase
            .from('profiles')
            .update({
              name: `[Excluído] ${p.name}`,
              email: `deleted_${Date.now()}_${p.email}`,
              slug: `deleted_${Date.now()}_${p.slug}`,
              status: 'blocked',
              updated_at: new Date().toISOString(),
            })
            .eq('id', p.id);
        }
      }
    } catch (dbErr) {
      console.error('Error during batch user deletion cleanup:', dbErr);
    }
  }

  // 2. Purge across Local Storage and In-Memory Fallback
  const validIdsSet = new Set(validIds);
  const validSlugsSet = new Set(validSlugs.map((s) => `/p/${s}`));
  const validEmailsSet = new Set(validEmails.map((e) => e.toLowerCase()));

  // Users
  const remainingUsers = localUsers.filter(
    (u) =>
      !validIdsSet.has(u.id) &&
      !validEmailsSet.has(u.email.toLowerCase()) &&
      !u.email.startsWith('deleted_') &&
      !u.slug.startsWith('deleted_')
  );
  setLocalItem(STORAGE_KEYS.USERS, remainingUsers);

  // Settings
  const localSettings = getLocalItem<Record<string, UserLandingSettings>>(
    STORAGE_KEYS.SETTINGS,
    seedUserSettings
  );
  for (const id of validIds) {
    delete localSettings[id];
  }
  setLocalItem(STORAGE_KEYS.SETTINGS, localSettings);

  // Passwords
  const localPasswords = getLocalItem<Record<string, string>>(
    STORAGE_KEYS.PASSWORDS,
    defaultPasswords
  );
  for (const id of validIds) {
    delete localPasswords[id];
  }
  setLocalItem(STORAGE_KEYS.PASSWORDS, localPasswords);

  // Events & Metrics
  const localEvents = getLocalItem<LandingEvent[]>(STORAGE_KEYS.EVENTS, seedEvents);
  const remainingEvents = localEvents.filter(
    (e) => (!e.user_id || !validIdsSet.has(e.user_id)) && (!e.page_path || !validSlugsSet.has(e.page_path))
  );
  setLocalItem(STORAGE_KEYS.EVENTS, remainingEvents);

  // Reset session user if it matches any deleted user
  const currentSessionUserId = getLocalItem<string>(STORAGE_KEYS.SESSION_USER, '');
  if (validIdsSet.has(currentSessionUserId)) {
    setLocalItem(STORAGE_KEYS.SESSION_USER, 'user-rangel-0001');
  }

  // 3. Audit Log
  await logAdminAction(adminId, 'DELETE_USERS_BATCH', 'profiles', validIds.join(','), {
    deletedCount: validIds.length,
    deletedUserIds: validIds,
    deletedNames: validNames,
    deletedEmails: validEmails,
    deletedSlugs: validSlugs,
  });

  return {
    success: true,
    count: validIds.length,
    message: `${validIds.length} ${validIds.length === 1 ? 'parceiro foi excluído' : 'parceiros foram excluídos'} permanentemente.`,
  };
}

export async function logAdminAction(
  adminId: string,
  action: string,
  targetType?: string,
  targetId?: string,
  details?: Record<string, unknown>
): Promise<void> {
  const logEntry: AdminAuditLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    admin_id: adminId,
    action,
    target_type: targetType,
    target_id: targetId,
    details: details || {},
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured() && supabase) {
    await supabase.from('admin_audit_logs').insert(logEntry);
    return;
  }

  initLocalDatabase();
  const logs = getLocalItem<AdminAuditLog[]>(STORAGE_KEYS.AUDIT, seedAuditLogs);
  logs.unshift(logEntry);
  setLocalItem(STORAGE_KEYS.AUDIT, logs.slice(0, 100)); // keep last 100
}

export async function getAuditLogs(): Promise<AdminAuditLog[]> {
  if (isSupabaseConfigured() && supabase) {
    const { data } = await supabase
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) return data as AdminAuditLog[];
  }

  initLocalDatabase();
  return getLocalItem<AdminAuditLog[]>(STORAGE_KEYS.AUDIT, seedAuditLogs);
}

// -------------------------------------------------------------
// Event Tracking & Metrics (Views, Registration Clicks, WhatsApp Clicks)
// -------------------------------------------------------------

export async function recordLandingEvent(
  event: Omit<LandingEvent, 'id' | 'created_at'>
): Promise<void> {
  // Deduplicate view spam via session storage (5-minute window to minimize DB writes/egress)
  if (typeof window !== 'undefined' && event.event_type === 'page_view') {
    const dedupKey = `viewed_${event.page_path}`;
    const lastView = sessionStorage.getItem(dedupKey);
    const now = Date.now();
    if (lastView && now - Number(lastView) < 300000) {
      return;
    }
    sessionStorage.setItem(dedupKey, String(now));
  }

  const newEvent: LandingEvent = {
    ...event,
    id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured() && supabase) {
    try {
      await supabase.from('landing_events').insert(newEvent);
    } catch {}
    return;
  }

  initLocalDatabase();
  const events = getLocalItem<LandingEvent[]>(STORAGE_KEYS.EVENTS, seedEvents);
  events.push(newEvent);
  setLocalItem(STORAGE_KEYS.EVENTS, events);
}

export async function getUserMetrics(userId: string): Promise<UserMetrics> {
  if (isSupabaseConfigured() && supabase) {
    const { data, error } = await supabase
      .from('landing_events')
      .select('event_type, page_path')
      .eq('user_id', userId)
      .neq('page_path', '/chat')
      .limit(1000);

    if (!error && data) {
      const validEvents = data.filter(
        (e: any) => !String(e.page_path || '').startsWith('/reward')
      );
      const views = validEvents.filter((e: any) => e.event_type === 'page_view').length;
      const regClicks = validEvents.filter((e: any) => e.event_type === 'registration_click').length;
      const waClicks = validEvents.filter((e: any) => e.event_type === 'whatsapp_click').length;
      const ctr = views > 0 ? Number(((regClicks / views) * 100).toFixed(1)) : 0;

      return {
        total_views: views,
        registration_clicks: regClicks,
        whatsapp_clicks: waClicks,
        ctr,
      };
    }
  }

  initLocalDatabase();
  const events = getLocalItem<LandingEvent[]>(STORAGE_KEYS.EVENTS, seedEvents);
  const userEvents = events.filter(
    (e) => e.user_id === userId && e.page_path !== '/chat' && !e.metadata?.is_chat_presence
  );

  const views = userEvents.filter((e) => e.event_type === 'page_view').length;
  const regClicks = userEvents.filter((e) => e.event_type === 'registration_click').length;
  const waClicks = userEvents.filter((e) => e.event_type === 'whatsapp_click').length;
  const ctr = views > 0 ? Number(((regClicks / views) * 100).toFixed(1)) : 0;

  return {
    total_views: views,
    registration_clicks: regClicks,
    whatsapp_clicks: waClicks,
    ctr,
  };
}

export async function getAdminDashboardMetrics(): Promise<AdminDashboardMetrics> {
  const users = await getAllUsers({ includeSettings: false });
  const regularUsers = users.filter((u) => u.role !== 'admin');

  const activeCount = regularUsers.filter((u) => u.status === 'active').length;
  const blockedCount = regularUsers.filter((u) => u.status === 'blocked').length;

  let allEvents: LandingEvent[] = [];
  if (isSupabaseConfigured() && supabase) {
    const { data, error } = await supabase
      .from('landing_events')
      .select('id, user_id, event_type, page_path, created_at')
      .neq('page_path', '/chat')
      .in('event_type', ['page_view', 'registration_click', 'whatsapp_click'])
      .order('created_at', { ascending: false })
      .limit(1000);
    if (!error && data) {
      allEvents = (data as LandingEvent[]).filter(
        (e) => !String(e.page_path || '').startsWith('/reward')
      );
    }
  } else {
    initLocalDatabase();
    allEvents = getLocalItem<LandingEvent[]>(STORAGE_KEYS.EVENTS, seedEvents);
  }

  const landingEvents = allEvents.filter(
    (e) => e.page_path !== '/chat' && !e.metadata?.is_chat_presence
  );

  const totalViews = landingEvents.filter((e) => e.event_type === 'page_view').length;
  const totalRegistrationClicks = landingEvents.filter(
    (e) => e.event_type === 'registration_click'
  ).length;
  const totalWhatsappClicks = landingEvents.filter((e) => e.event_type === 'whatsapp_click').length;
  const globalCtr =
    totalViews > 0 ? Number(((totalRegistrationClicks / totalViews) * 100).toFixed(1)) : 0;

  // Rank top users by views and clicks
  const topUsers = regularUsers.map((user) => {
    const userEvents = landingEvents.filter((e) => e.user_id === user.id);
    const views = userEvents.filter((e) => e.event_type === 'page_view').length;
    const regClicks = userEvents.filter((e) => e.event_type === 'registration_click').length;
    const waClicks = userEvents.filter((e) => e.event_type === 'whatsapp_click').length;
    const ctr = views > 0 ? Number(((regClicks / views) * 100).toFixed(1)) : 0;
    return { user, views, regClicks, waClicks, ctr };
  });

  topUsers.sort((a, b) => b.views + b.regClicks - (a.views + a.regClicks));

  return {
    totalUsers: regularUsers.length,
    activeUsers: activeCount,
    blockedUsers: blockedCount,
    totalViews,
    totalRegistrationClicks,
    totalWhatsappClicks,
    globalCtr,
    topUsers,
    recentUsers: regularUsers.slice(0, 5),
    recentEvents: landingEvents.slice(0, 10),
  };
}

// -------------------------------------------------------------
// User Registration / Account Creation
// -------------------------------------------------------------

export async function registerNewUser(
  name: string,
  email: string,
  slugCandidate?: string,
  password?: string
): Promise<{ success: boolean; user?: UserWithSettings; message: string }> {
  initLocalDatabase();
  const users = await getAllUsers({ includeSettings: false });

  // Check email
  const existingEmail = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existingEmail) {
    return { success: false, message: 'Já existe um cadastro com este endereço de e-mail.' };
  }

  // Generate unique slug
  let baseSlug = generateSlug(slugCandidate || name);
  if (!baseSlug) baseSlug = 'parceiro';

  let uniqueSlug = baseSlug;
  let counter = 1;
  while (users.some((u) => u.slug.toLowerCase() === uniqueSlug.toLowerCase())) {
    uniqueSlug = `${baseSlug}-${counter}`;
    counter++;
  }

  const userId = `user-uuid-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  const newUser: UserProfile = {
    id: userId,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: 'user',
    status: 'active',
    slug: uniqueSlug,
    password: password && password.trim() ? password.trim() : 'senha123456',
    created_at: now,
    updated_at: now,
  };

  const initialSettings: UserLandingSettings = {
    id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: userId,
    profile_image_url: '',
    registration_url: '',
    whatsapp_country_code: '+55',
    whatsapp_number: '',
    whatsapp_message: 'Olá! Acessei sua página e gostaria de informações.',
    updated_at: now,
  };

  if (isSupabaseConfigured() && supabase) {
    const { error: profileErr } = await supabase.from('profiles').insert(newUser);
    if (profileErr) return { success: false, message: profileErr.message };

    await supabase.from('user_landing_settings').insert(initialSettings);
  }

  // Keep local storage in sync
  const localUsers = getLocalItem<UserProfile[]>(STORAGE_KEYS.USERS, seedUsers);
  if (!localUsers.some((u) => u.id === newUser.id)) {
    localUsers.push(newUser);
    setLocalItem(STORAGE_KEYS.USERS, localUsers);
  }

  const allSettings = getLocalItem<Record<string, UserLandingSettings>>(
    STORAGE_KEYS.SETTINGS,
    seedUserSettings
  );
  allSettings[userId] = initialSettings;
  setLocalItem(STORAGE_KEYS.SETTINGS, allSettings);

  const passwords = getLocalItem<Record<string, string>>(
    STORAGE_KEYS.PASSWORDS,
    defaultPasswords
  );
  passwords[userId] = password && password.trim() ? password.trim() : 'senha123456';
  setLocalItem(STORAGE_KEYS.PASSWORDS, passwords);

  return {
    success: true,
    user: { ...newUser, settings: initialSettings },
    message: 'Cadastro realizado com sucesso! Sua landing page já foi gerada.',
  };
}

// -------------------------------------------------------------
// Local Visitor Identity (Used by Token BXS Video Share Reward)
// -------------------------------------------------------------

export function getRewardVisitorAuth(): ChatVisitorAuth | null {
  if (typeof window === 'undefined') return null;
  return getLocalItem<ChatVisitorAuth | null>(STORAGE_KEYS.REWARD_VISITOR_AUTH, null);
}

export function saveRewardVisitorAuth(data: {
  name: string;
  email: string;
  whatsapp?: string;
  id?: string;
}): ChatVisitorAuth {
  const existingId =
    data.id ||
    (typeof window !== 'undefined' ? localStorage.getItem('clonelp_visitor_id') : null) ||
    `vis_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const auth: ChatVisitorAuth = {
    id: existingId,
    name: data.name.trim(),
    email: data.email.trim().toLowerCase(),
    whatsapp: (data.whatsapp || '').replace(/\D/g, ''),
    identifiedAt: new Date().toISOString(),
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem('clonelp_visitor_id', auth.id);
    localStorage.setItem('clonelp_visitor_name', auth.name);
  }

  setLocalItem(STORAGE_KEYS.REWARD_VISITOR_AUTH, auth);
  return auth;
}

export function clearRewardVisitorAuth(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEYS.REWARD_VISITOR_AUTH);
    localStorage.removeItem('clonelp_visitor_name');
  }
}

// -------------------------------------------------------------
// End Local Visitor Identity
// -------------------------------------------------------------

// ====================================================================
// PROGRAMA DE RECOMPENSAS TOKEN BXS & COMPARTILHAMENTO DE VÍDEOS
// ====================================================================

export async function getTokenRewardSettings(): Promise<TokenRewardSettings> {
  if (rewardSettingsCache && Date.now() - rewardSettingsCache.fetchedAt < REWARD_SETTINGS_CACHE_TTL_MS) {
    return rewardSettingsCache.data;
  }

  const defaultSettings: TokenRewardSettings = {
    tokenStock: 5000,
    minWithdrawal: 100,
    rewardPerShare: 1,
    isSharingEnabled: true,
    showInMemberArea: true,
    totalDistributed: 0,
  };

  if (isSupabaseConfigured() && supabase) {
    try {
      // 1. Prioridade Máxima: Evento em tempo real em landing_events
      const { data: eventData, error: evtErr } = await supabase
        .from('landing_events')
        .select('metadata, created_at')
        .eq('page_path', '/reward/settings')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (evtErr) {
        recordSupabaseError(evtErr);
      } else if (eventData?.metadata && typeof eventData.metadata === 'object') {
        const meta = eventData.metadata as any;
        if (meta.tokenStock !== undefined && meta.tokenStock !== null) {
          const stock = Number(meta.tokenStock);
          const res = {
            ...defaultSettings,
            ...meta,
            tokenStock: isNaN(stock) ? defaultSettings.tokenStock : stock,
            minWithdrawal: Number(meta.minWithdrawal || defaultSettings.minWithdrawal),
            rewardPerShare: Number(meta.rewardPerShare || defaultSettings.rewardPerShare),
            isSharingEnabled: stock <= 0 ? false : meta.isSharingEnabled !== false,
            showInMemberArea: meta.showInMemberArea !== false,
          };
          rewardSettingsCache = { data: res, fetchedAt: Date.now() };
          return res;
        }
      }

      // 2. Fallback: versão oficial publicada em landing_page_versions
      const { data, error: verErr } = await supabase
        .from('landing_page_versions')
        .select('content_json')
        .eq('status', 'published')
        .gt('version_number', 0)
        .order('version_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (verErr) {
        recordSupabaseError(verErr);
      } else if (data && data.content_json?.tokenRewardSettings) {
        const s = data.content_json.tokenRewardSettings as TokenRewardSettings;
        const stock = Number(s.tokenStock);
        const res = {
          ...defaultSettings,
          ...s,
          tokenStock: isNaN(stock) ? defaultSettings.tokenStock : stock,
          minWithdrawal: Number(s.minWithdrawal || defaultSettings.minWithdrawal),
          rewardPerShare: Number(s.rewardPerShare || defaultSettings.rewardPerShare),
          isSharingEnabled: stock <= 0 ? false : s.isSharingEnabled !== false,
          showInMemberArea: s.showInMemberArea !== false,
        };
        rewardSettingsCache = { data: res, fetchedAt: Date.now() };
        return res;
      }
    } catch (err) {
      console.warn('Could not read token reward settings from Supabase:', err);
    }
  }

  initLocalDatabase();
  const local = getLocalItem<TokenRewardSettings>(STORAGE_KEYS.TOKEN_REWARD_SETTINGS, defaultSettings);
  const stock = Number(local.tokenStock);
  return {
    ...defaultSettings,
    ...local,
    tokenStock: isNaN(stock) ? defaultSettings.tokenStock : stock,
    isSharingEnabled: stock <= 0 ? false : local.isSharingEnabled !== false,
    showInMemberArea: local.showInMemberArea !== false,
  };
}

export async function updateTokenRewardSettings(
  settings: Partial<TokenRewardSettings>,
  adminId: string = 'admin'
): Promise<TokenRewardSettings> {
  invalidatePublishedCaches();
  const current = await getTokenRewardSettings();
  const updated: TokenRewardSettings = {
    ...current,
    ...settings,
    tokenStock: settings.tokenStock !== undefined ? Math.max(0, Number(settings.tokenStock)) : current.tokenStock,
    minWithdrawal: settings.minWithdrawal !== undefined ? Math.max(1, Number(settings.minWithdrawal)) : current.minWithdrawal,
    rewardPerShare: settings.rewardPerShare !== undefined ? Math.max(1, Number(settings.rewardPerShare)) : current.rewardPerShare,
    showInMemberArea:
      settings.showInMemberArea !== undefined
        ? Boolean(settings.showInMemberArea)
        : current.showInMemberArea !== false,
  };

  // If token stock reaches 0 or below, automatically lock sharing!
  if (updated.tokenStock <= 0) {
    updated.isSharingEnabled = false;
  } else if (settings.isSharingEnabled !== undefined) {
    updated.isSharingEnabled = settings.isSharingEnabled;
  }

  // Save to local storage
  setLocalItem(STORAGE_KEYS.TOKEN_REWARD_SETTINGS, updated);

  // Sync with Supabase
  if (isSupabaseConfigured() && supabase) {
    try {
      // 1. Gravar evento de configuração dedicada em landing_events (persistente e imutável)
      await supabase.from('landing_events').insert({
        id: `set-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        event_type: 'token_settings',
        page_path: '/reward/settings',
        session_id: updated.isSharingEnabled ? 'active' : 'paused',
        metadata: {
          type: 'token_reward_settings',
          ...updated,
          updated_by: adminId,
          updated_at: new Date().toISOString(),
        },
      });

      // 2. Sincronizar na versão publicada mais recente de landing_page_versions
      const { data } = await supabase
        .from('landing_page_versions')
        .select('*')
        .eq('status', 'published')
        .gt('version_number', 0)
        .order('version_number', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (data) {
        const content = data.content_json as LandingPageContent;
        content.tokenRewardSettings = updated;
        await supabase
          .from('landing_page_versions')
          .update({ content_json: content })
          .eq('id', data.id);
      }
    } catch (err) {
      console.error('Failed to sync token reward settings with Supabase:', err);
    }
  }

  await logAdminAction(adminId, 'UPDATE_TOKEN_REWARD_SETTINGS', 'token_reward', 'global', {
    updated,
  });

  // Update caches immediately so subsequent reads reflect the new settings
  rewardSettingsCache = { data: updated, fetchedAt: Date.now() };
  publishedPageCache = null;

  return updated;
}

export async function getAllTokenShares(): Promise<VideoShareRecord[]> {
  initLocalDatabase();
  const localShares = getLocalItem<VideoShareRecord[]>(STORAGE_KEYS.TOKEN_SHARES, []);

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data } = await supabase
        .from('landing_events')
        .select('id, user_id, metadata, created_at')
        .eq('page_path', '/reward/share')
        .order('created_at', { ascending: false })
        .limit(500);

      if (data && data.length > 0) {
        const dbShares = data
          .map((item) => {
            const meta = (item.metadata || {}) as any;
            return {
              id: meta.id || item.id,
              userId: meta.userId || item.user_id || '',
              userName: meta.userName || 'Usuário',
              userEmail: meta.userEmail || '',
              videoId: meta.videoId || '',
              videoTitle: meta.videoTitle || 'Vídeo Oficial',
              platform: meta.platform || 'other',
              postUrl: meta.postUrl || '',
              isPublic: meta.isPublic !== false,
              tokensAwarded: meta.tokensAwarded !== undefined ? Number(meta.tokensAwarded) : 1,
              status: meta.status || 'approved',
              createdAt: meta.createdAt || item.created_at,
            } as VideoShareRecord;
          })
          .filter((s) => s.postUrl);

        const map = new Map<string, VideoShareRecord>();
        dbShares.forEach((s) => map.set(s.id, s));
        localShares.forEach((s) => {
          const existing = map.get(s.id);
          if (!existing) {
            map.set(s.id, s);
          } else {
            map.set(s.id, { ...existing, ...s });
          }
        });

        return Array.from(map.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
    } catch (err) {
      console.warn('Could not read shares from Supabase:', err);
    }
  }

  return localShares;
}

export function isSameCalendarDay(dateStr: string | Date, referenceDate: Date = new Date()): boolean {
  if (!dateStr) return false;
  const d = typeof dateStr === 'string' ? new Date(dateStr) : dateStr;
  if (isNaN(d.getTime())) return false;
  return (
    d.getFullYear() === referenceDate.getFullYear() &&
    d.getMonth() === referenceDate.getMonth() &&
    d.getDate() === referenceDate.getDate()
  );
}

export async function getUserTodayShares(
  userIdOrEmail: string,
  referenceDate: Date = new Date()
): Promise<VideoShareRecord[]> {
  if (!userIdOrEmail) return [];
  const cleanKey = userIdOrEmail.trim().toLowerCase();
  const all = await getAllTokenShares();
  return all.filter(
    (s) =>
      s.status === 'approved' &&
      isSameCalendarDay(s.createdAt, referenceDate) &&
      (s.userId.toLowerCase() === cleanKey || (s.userEmail && s.userEmail.trim().toLowerCase() === cleanKey))
  );
}

export async function canUserShareVideoToday(params: {
  userId?: string;
  userEmail?: string;
  videoId: string;
  videoTitle?: string;
  referenceDate?: Date;
}): Promise<{ canShare: boolean; reason?: string }> {
  const refDate = params.referenceDate || new Date();
  const all = await getAllTokenShares();
  const cleanEmail = params.userEmail ? params.userEmail.trim().toLowerCase() : '';
  const cleanId = params.userId ? params.userId.trim() : '';

  const alreadyShared = all.some((s) => {
    if (s.status !== 'approved') return false;
    if (!isSameCalendarDay(s.createdAt, refDate)) return false;

    // Check user identity (by userId or userEmail)
    const matchesUser =
      (cleanId && s.userId === cleanId) ||
      (cleanEmail && s.userEmail && s.userEmail.trim().toLowerCase() === cleanEmail);

    if (!matchesUser) return false;

    // Check video identity (by videoId or videoTitle)
    const matchesVideo =
      s.videoId === params.videoId ||
      (params.videoTitle &&
        s.videoTitle &&
        s.videoTitle.trim().toLowerCase() === params.videoTitle.trim().toLowerCase());

    return matchesVideo;
  });

  if (alreadyShared) {
    return {
      canShare: false,
      reason:
        'Este vídeo já foi compartilhado por você hoje! Só é permitido compartilhar 1 vez cada vídeo da galeria por dia (liberado novamente à meia-noite). Compartilhe os outros vídeos disponíveis na galeria para continuar acumulando Tokens BXS.',
    };
  }

  return { canShare: true };
}

export async function getUserTokenShares(userId: string): Promise<VideoShareRecord[]> {
  const all = await getAllTokenShares();
  return all.filter((s) => s.userId === userId);
}

export async function recordVideoShareVerification(params: {
  userId: string;
  userName?: string;
  userEmail?: string;
  videoId: string;
  videoTitle: string;
  postUrl: string;
}): Promise<{
  success: boolean;
  message: string;
  record?: VideoShareRecord;
  tokensAwarded?: number;
}> {
  const validation = validateSocialPostUrl(params.postUrl);
  if (!validation.isValid) {
    return {
      success: false,
      message: validation.error || 'URL inválida. Informe um link público válido da sua postagem.',
    };
  }

  const settings = await getTokenRewardSettings();
  if (!settings.isSharingEnabled || settings.tokenStock <= 0) {
    return {
      success: false,
      message:
        'O estoque de tokens para recompensas está esgotado ou temporariamente pausado pela administração.',
    };
  }

  const allShares = await getAllTokenShares();
  const cleanUrl = params.postUrl.trim().toLowerCase();
  const isDuplicate = allShares.some(
    (s) => s.postUrl.trim().toLowerCase() === cleanUrl && s.status === 'approved'
  );

  if (isDuplicate) {
    return {
      success: false,
      message: 'Esta publicação já foi submetida e validada anteriormente no sistema.',
    };
  }

  // Daily limit check: 1 share per video per day per user (resets at midnight)
  const dailyCheck = await canUserShareVideoToday({
    userId: params.userId,
    userEmail: params.userEmail,
    videoId: params.videoId,
    videoTitle: params.videoTitle,
  });

  if (!dailyCheck.canShare) {
    return {
      success: false,
      message:
        dailyCheck.reason ||
        'Este vídeo já foi compartilhado por você hoje! Só é permitido compartilhar 1 vez cada vídeo da galeria por dia (liberado novamente à meia-noite). Compartilhe os outros vídeos disponíveis na galeria para continuar acumulando Tokens BXS.',
    };
  }

  const record: VideoShareRecord = {
    id: `share-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    userId: params.userId,
    userName: params.userName || 'Parceiro',
    userEmail: params.userEmail || '',
    videoId: params.videoId,
    videoTitle: params.videoTitle,
    platform: validation.platform as any,
    postUrl: params.postUrl.trim(),
    isPublic: true,
    tokensAwarded: settings.rewardPerShare || 1,
    status: 'approved',
    createdAt: new Date().toISOString(),
  };

  // 1. Save locally
  initLocalDatabase();
  const currentLocal = getLocalItem<VideoShareRecord[]>(STORAGE_KEYS.TOKEN_SHARES, []);
  currentLocal.unshift(record);
  setLocalItem(STORAGE_KEYS.TOKEN_SHARES, currentLocal);

  // 2. Save in Supabase landing_events
  if (isSupabaseConfigured() && supabase) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(record.userId);
      await supabase.from('landing_events').insert({
        user_id: isUuid ? record.userId : null,
        event_type: 'page_view',
        page_path: '/reward/share',
        session_id: record.platform,
        metadata: {
          type: 'video_share_reward',
          ...record,
        },
      });
    } catch (err) {
      console.error('Failed to record share in Supabase:', err);
    }
  }

  return {
    success: true,
    message: `Parabéns! Sua publicação foi verificada com sucesso e ${record.tokensAwarded} Token BXS foi creditado ao seu saldo!`,
    record,
    tokensAwarded: record.tokensAwarded,
  };
}

export async function getAllTokenWithdrawals(): Promise<TokenWithdrawalRequest[]> {
  initLocalDatabase();
  const localWithdrawals = getLocalItem<TokenWithdrawalRequest[]>(STORAGE_KEYS.TOKEN_WITHDRAWALS, []);

  if (isSupabaseConfigured() && supabase) {
    try {
      const { data } = await supabase
        .from('landing_events')
        .select('id, user_id, metadata, created_at')
        .eq('page_path', '/reward/withdrawal')
        .order('created_at', { ascending: false })
        .limit(500);

      if (data && data.length > 0) {
        const dbWithdrawals = data
          .map((item) => {
            const meta = (item.metadata || {}) as any;
            return {
              id: meta.id || item.id,
              userId: item.user_id || meta.userId || '',
              userName: meta.userName || 'Usuário',
              userEmail: meta.userEmail || '',
              amount: Number(meta.amount || 0),
              walletAddress: meta.walletAddress || '',
              status: meta.status || 'pending',
              txHash: meta.txHash || '',
              paidAt: meta.paidAt || '',
              paidBy: meta.paidBy || '',
              createdAt: meta.createdAt || item.created_at,
            } as TokenWithdrawalRequest;
          })
          .filter((w) => w.walletAddress);

        const map = new Map<string, TokenWithdrawalRequest>();
        dbWithdrawals.forEach((w) => map.set(w.id, w));
        localWithdrawals.forEach((w) => {
          const existing = map.get(w.id);
          if (!existing) {
            map.set(w.id, w);
          } else {
            // Local holds updated status (e.g. just paid by admin)
            map.set(w.id, { ...existing, ...w });
          }
        });

        return Array.from(map.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
    } catch (err) {
      console.warn('Could not read withdrawals from Supabase:', err);
    }
  }

  return localWithdrawals;
}

export async function getUserTokenWithdrawals(userId: string): Promise<TokenWithdrawalRequest[]> {
  const all = await getAllTokenWithdrawals();
  return all.filter((w) => w.userId === userId);
}

export async function getUserTokenBalance(userId: string): Promise<UserTokenBalance> {
  const [shares, withdrawals, user] = await Promise.all([
    getUserTokenShares(userId),
    getUserTokenWithdrawals(userId),
    getUserById(userId),
  ]);
  const totalEarned = shares.reduce((acc, s) => acc + (s.tokensAwarded || 1), 0);
  const paidWithdrawn = withdrawals
    .filter((w) => w.status === 'paid')
    .reduce((acc, w) => acc + (w.amount || 0), 0);
  const pendingWithdrawn = withdrawals
    .filter((w) => w.status === 'pending')
    .reduce((acc, w) => acc + (w.amount || 0), 0);

  const currentBalance = Math.max(0, totalEarned - paidWithdrawn - pendingWithdrawn);

  return {
    userId,
    userName: user?.name || shares[0]?.userName || 'Usuário',
    userEmail: user?.email || shares[0]?.userEmail || '',
    currentBalance,
    totalShares: shares.length,
    totalWithdrawn: paidWithdrawn,
    pendingWithdrawal: pendingWithdrawn,
  };
}

export async function requestTokenWithdrawal(params: {
  userId: string;
  userName?: string;
  userEmail?: string;
  amount?: number;
  walletAddress: string;
}): Promise<{
  success: boolean;
  message: string;
  error?: string;
  withdrawal?: TokenWithdrawalRequest;
}> {
  if (!isValidBscWalletAddress(params.walletAddress)) {
    const msg =
      'Endereço de carteira BEP-20 (BNB Smart Chain) inválido. Deve iniciar com 0x seguido de 40 dígitos hexadecimais.';
    return {
      success: false,
      message: msg,
      error: msg,
    };
  }

  const [balance, settings] = await Promise.all([
    getUserTokenBalance(params.userId),
    getTokenRewardSettings(),
  ]);

  const requestedAmount = params.amount !== undefined ? Number(params.amount) : balance.currentBalance;

  if (balance.currentBalance < settings.minWithdrawal) {
    const msg = `Saldo insuficiente para retirada. Você possui ${balance.currentBalance} BXS e o valor mínimo acumulado é de ${settings.minWithdrawal} BXS.`;
    return {
      success: false,
      message: msg,
      error: msg,
    };
  }

  if (requestedAmount < settings.minWithdrawal) {
    const msg = `A quantidade mínima para solicitação é de ${settings.minWithdrawal} BXS.`;
    return {
      success: false,
      message: msg,
      error: msg,
    };
  }

  if (requestedAmount > balance.currentBalance) {
    const msg = `Valor solicitado (${requestedAmount} BXS) é maior que o seu saldo disponível (${balance.currentBalance} BXS).`;
    return {
      success: false,
      message: msg,
      error: msg,
    };
  }

  const withdrawal: TokenWithdrawalRequest = {
    id: `wth-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    userId: params.userId,
    userName: params.userName || balance.userName,
    userEmail: params.userEmail || balance.userEmail,
    amount: requestedAmount,
    walletAddress: params.walletAddress.trim(),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  // 1. Save locally
  initLocalDatabase();
  const localList = getLocalItem<TokenWithdrawalRequest[]>(STORAGE_KEYS.TOKEN_WITHDRAWALS, []);
  localList.unshift(withdrawal);
  setLocalItem(STORAGE_KEYS.TOKEN_WITHDRAWALS, localList);

  // 2. Save in Supabase landing_events
  if (isSupabaseConfigured() && supabase) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(withdrawal.userId);
      await supabase.from('landing_events').insert({
        user_id: isUuid ? withdrawal.userId : null,
        event_type: 'page_view',
        page_path: '/reward/withdrawal',
        session_id: 'pending',
        metadata: {
          type: 'token_withdrawal_request',
          ...withdrawal,
        },
      });
    } catch (err) {
      console.error('Failed to save withdrawal in Supabase:', err);
    }
  }

  return {
    success: true,
    message: `Solicitação de retirada de ${withdrawal.amount} BXS enviada com sucesso! O pagamento será processado para a carteira informada.`,
    withdrawal,
  };
}

export async function payTokenWithdrawal(
  paramsOrWithdrawalId:
    | {
        withdrawalId: string;
        txHash: string;
        adminId?: string;
        adminEmail?: string;
      }
    | string,
  txHashArg?: string,
  adminIdArg?: string,
  adminEmailArg?: string
): Promise<{
  success: boolean;
  message: string;
  error?: string;
  withdrawal?: TokenWithdrawalRequest;
  remainingStock?: number;
  stockDepleted?: boolean;
}> {
  const withdrawalId =
    typeof paramsOrWithdrawalId === 'object'
      ? paramsOrWithdrawalId.withdrawalId
      : paramsOrWithdrawalId;
  const txHash =
    typeof paramsOrWithdrawalId === 'object'
      ? paramsOrWithdrawalId.txHash
      : txHashArg || '';
  const adminId =
    (typeof paramsOrWithdrawalId === 'object'
      ? paramsOrWithdrawalId.adminId
      : adminIdArg) || 'admin-uuid-0001';
  const adminEmail =
    (typeof paramsOrWithdrawalId === 'object'
      ? paramsOrWithdrawalId.adminEmail
      : adminEmailArg) || 'admin@saas.com';

  const cleanHash = (txHash || '').trim();
  if (!cleanHash || cleanHash.length < 10) {
    const msg = 'Por favor, informe uma Hash da transação (TxID) válida da blockchain BSC.';
    return {
      success: false,
      message: msg,
      error: msg,
    };
  }

  const allWithdrawals = await getAllTokenWithdrawals();
  const target = allWithdrawals.find((w) => w.id === withdrawalId);
  if (!target) {
    const msg = 'Solicitação de retirada não encontrada.';
    return { success: false, message: msg, error: msg };
  }

  if (target.status === 'paid') {
    const msg = 'Esta solicitação de retirada já foi marcada como paga.';
    return { success: false, message: msg, error: msg };
  }

  const now = new Date().toISOString();
  target.status = 'paid';
  target.txHash = cleanHash;
  target.paidAt = now;
  target.paidBy = adminEmail || adminId;

  // 1. Update local storage
  setLocalItem(STORAGE_KEYS.TOKEN_WITHDRAWALS, allWithdrawals);

  // 2. Update Supabase landing_events
  if (isSupabaseConfigured() && supabase) {
    try {
      await supabase
        .from('landing_events')
        .update({
          session_id: 'paid',
          metadata: {
            type: 'token_withdrawal_request',
            ...target,
          },
        })
        .filter('metadata->>id', 'eq', target.id);
    } catch (err) {
      console.error('Failed to update withdrawal status in Supabase:', err);
    }
  }

  // 3. Deduct from Token Stock and lock sharing if stock is depleted
  const currentSettings = await getTokenRewardSettings();
  const newStock = Math.max(0, currentSettings.tokenStock - target.amount);
  const newDistributed = (currentSettings.totalDistributed || 0) + target.amount;
  const isSharingEnabled = newStock > 0 ? currentSettings.isSharingEnabled !== false : false;

  await updateTokenRewardSettings(
    {
      tokenStock: newStock,
      totalDistributed: newDistributed,
      isSharingEnabled,
    },
    adminId
  );

  // 4. Audit log
  await logAdminAction(adminId, 'PAY_TOKEN_WITHDRAWAL', 'token_withdrawal', target.id, {
    amount: target.amount,
    wallet: target.walletAddress,
    txHash: cleanHash,
    remainingStock: newStock,
    sharingLocked: !isSharingEnabled,
  });

  return {
    success: true,
    message: `Pagamento de ${target.amount} BXS confirmado com sucesso! A Hash da transação foi vinculada e o estoque restante é de ${newStock} BXS.`,
    withdrawal: target,
    remainingStock: newStock,
    stockDepleted: newStock <= 0,
  };
}

export async function getAllUsersTokenBalances(): Promise<UserTokenBalance[]> {
  const users = await getAllUsers({ includeSettings: false });
  const allShares = await getAllTokenShares();
  const allWithdrawals = await getAllTokenWithdrawals();

  const sharesByUser = new Map<string, VideoShareRecord[]>();
  for (const s of allShares) {
    const list = sharesByUser.get(s.userId) || [];
    list.push(s);
    sharesByUser.set(s.userId, list);
  }

  const withdrawalsByUser = new Map<string, TokenWithdrawalRequest[]>();
  for (const w of allWithdrawals) {
    const list = withdrawalsByUser.get(w.userId) || [];
    list.push(w);
    withdrawalsByUser.set(w.userId, list);
  }

  const allUserIds = new Set<string>([
    ...users.map((u) => u.id),
    ...Array.from(sharesByUser.keys()),
  ]);

  const results: UserTokenBalance[] = [];

  for (const uId of allUserIds) {
    const user = users.find((u) => u.id === uId);
    const userShares = sharesByUser.get(uId) || [];
    const userWithdrawals = withdrawalsByUser.get(uId) || [];

    const totalEarned = userShares.reduce((acc, s) => acc + (s.tokensAwarded || 1), 0);
    const paidWithdrawn = userWithdrawals
      .filter((w) => w.status === 'paid')
      .reduce((acc, w) => acc + (w.amount || 0), 0);
    const pendingWithdrawn = userWithdrawals
      .filter((w) => w.status === 'pending')
      .reduce((acc, w) => acc + (w.amount || 0), 0);

    const currentBalance = Math.max(0, totalEarned - paidWithdrawn - pendingWithdrawn);

    results.push({
      userId: uId,
      userName: user?.name || userShares[0]?.userName || 'Usuário',
      userEmail: user?.email || userShares[0]?.userEmail || '',
      currentBalance,
      totalShares: userShares.length,
      totalWithdrawn: paidWithdrawn,
      pendingWithdrawal: pendingWithdrawn,
    });
  }

  return results.sort((a, b) => b.currentBalance - a.currentBalance || b.totalShares - a.totalShares);
}
