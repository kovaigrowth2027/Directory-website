import {
  mockDataService,
  simulateDelay
} from './mockDataService';
import {
  buildSupabaseError,
  getConfigError,
  getMissingSupabaseVars,
  isMissingRpcError,
  isMockModeAllowed,
  isSupabaseConfigured,
  logSupabaseError,
  supabase
} from './supabaseClient';
import { USER_ROLES } from '../utils/constants';
import { normalizeIndianPhoneE164 } from '../utils/validationHelper';

let liveUser = null;
let liveFavourites = [];
let sessionInitialized = false;
let authLoading = isSupabaseConfigured() && Boolean(supabase) && typeof window !== 'undefined';
let authError = '';
let activeHydrationPromise = null;
let activeHydrationUserId = null;

const SYNTHETIC_MOBILE_DOMAIN = '@mobile.kovaigrowth.in';
let liveAuthProvider = 'mobile';

function cleanVisibleEmail(rawEmail) {
  const email = String(rawEmail || '').trim();
  if (!email || email.toLowerCase().endsWith(SYNTHETIC_MOBILE_DOMAIN)) {
    return '';
  }
  return email;
}

function toSyntheticMobileEmail(phoneE164) {
  const digits = String(phoneE164 || '').replace(/\D/g, '');
  return digits ? `m${digits}${SYNTHETIC_MOBILE_DOMAIN}` : '';
}

function detectAuthProvider(profile, fallbackEmail = '', rawAuthUser = null) {
  const appProvider = String(rawAuthUser?.app_metadata?.provider || '').toLowerCase();
  const appProviders = Array.isArray(rawAuthUser?.app_metadata?.providers)
    ? rawAuthUser.app_metadata.providers.map((p) => String(p).toLowerCase())
    : [];
  if (appProvider === 'google' || appProviders.includes('google')) {
    return 'google';
  }
  const emailStr = String(fallbackEmail || rawAuthUser?.email || profile?.email || '').trim().toLowerCase();
  if (emailStr && !emailStr.endsWith(SYNTHETIC_MOBILE_DOMAIN)) {
    return 'google';
  }
  if (profile?.auth_provider === 'google') {
    return 'google';
  }
  return 'mobile';
}

async function hashMockPassword(password, salt) {
  const input = `${salt}:${String(password || '')}`;
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Synchronous non-crypto fallback only if Web Crypto is unavailable
  let acc = 0;
  for (let i = 0; i < input.length; i += 1) {
    acc = (acc * 31 + input.charCodeAt(i)) >>> 0;
  }
  return `h-${acc.toString(16)}`;
}

const PROFILE_FIELD_MAP = [
  ['accountSegment', 'account_segment'],
  ['userIntent', 'user_intent'],
  ['intentCompanyName', 'intent_company_name'],
  ['intentBusinessType', 'intent_business_type'],
  ['intentCategory', 'intent_category'],
  ['intentLookingFor', 'intent_looking_for'],
  ['intentRequirementType', 'intent_requirement_type'],
  ['customerInterests', 'customer_interests'],
  ['discoveryScope', 'discovery_scope'],
  ['decisionPriorities', 'decision_priorities'],
  ['preferredActions', 'preferred_actions'],
  ['areaLocality', 'area_locality'],
  ['pincode', 'pincode'],
  ['businessGoals', 'business_goals'],
  ['promotionReach', 'promotion_reach'],
  ['profession', 'profession'],
  ['professionalServices', 'professional_services'],
  ['serviceReach', 'service_reach'],
  ['professionalGoals', 'professional_goals'],
  ['onboardingAnswers', 'onboarding_answers'],
  ['onboardingCompleted', 'onboarding_completed'],
  ['referralSource', 'referral_source'],
  ['referralDetail', 'referral_detail'],
  ['profileCompleted', 'profile_completed'],
  ['termsAcceptedAt', 'terms_accepted_at'],
  ['onboardingDismissed', 'onboarding_dismissed']
];

function mapProfileRow(profile, fallbackEmail = '', fallbackName = '', rawAuthUser = null) {
  if (!profile) return null;
  const role = profile.role || USER_ROLES.CUSTOMER;
  const isPrivileged = ['admin', 'staff', 'owner'].includes(role);
  const fullName = profile.full_name || fallbackName || '';
  const mobile = profile.mobile || profile.phone_e164 || '';
  const authProvider = detectAuthProvider(profile, fallbackEmail, rawAuthUser);
  const hasExplicitComplete = typeof profile.profile_completed === 'boolean';
  const profileCompleted = isPrivileged
    ? true
    : hasExplicitComplete
    ? profile.profile_completed
    : Boolean(fullName && mobile && profile.referral_source);

  return mockDataService.hydrateUser({
    id: profile.id,
    fullName,
    email: cleanVisibleEmail(profile.email || fallbackEmail || ''),
    mobile,
    role,
    city: profile.city || 'Coimbatore',
    authProvider,
    accountSegment:
      profile.account_segment ||
      (role === 'owner' || profile.user_intent === 'business_owner'
        ? 'business'
        : profile.user_intent === 'professional'
        ? 'professional'
        : 'customer'),
    userIntent: profile.user_intent || '',
    intentCompanyName: profile.intent_company_name || '',
    intentBusinessType: profile.intent_business_type || '',
    intentCategory: profile.intent_category || '',
    intentLookingFor: profile.intent_looking_for || '',
    intentRequirementType: profile.intent_requirement_type || '',
    customerInterests: Array.isArray(profile.customer_interests) ? profile.customer_interests : [],
    discoveryScope: profile.discovery_scope || '',
    decisionPriorities: Array.isArray(profile.decision_priorities) ? profile.decision_priorities : [],
    preferredActions: Array.isArray(profile.preferred_actions) ? profile.preferred_actions : [],
    areaLocality: profile.area_locality || '',
    pincode: profile.pincode || '',
    businessGoals: Array.isArray(profile.business_goals) ? profile.business_goals : [],
    promotionReach: profile.promotion_reach || '',
    profession: profile.profession || '',
    professionalServices: Array.isArray(profile.professional_services) ? profile.professional_services : [],
    serviceReach: profile.service_reach || '',
    professionalGoals: Array.isArray(profile.professional_goals) ? profile.professional_goals : [],
    onboardingAnswers:
      profile.onboarding_answers && typeof profile.onboarding_answers === 'object'
        ? profile.onboarding_answers
        : {},
    onboardingCompleted: Boolean(profile.onboarding_completed ?? isPrivileged),
    referralSource: profile.referral_source || '',
    referralDetail: profile.referral_detail || '',
    profileCompleted,
    termsAcceptedAt: profile.terms_accepted_at || null,
    onboardingDismissed: Boolean(profile.onboarding_dismissed ?? isPrivileged),
    isActive: profile.is_active ?? true,
    createdAt: profile.created_at
  });
}

function getAuthStateSignature() {
  return [
    liveUser?.id || 'anon',
    liveUser?.role || '',
    liveUser?.authProvider || '',
    liveUser?.accountSegment || '',
    liveUser?.userIntent || '',
    liveUser?.fullName || '',
    liveUser?.mobile || '',
    liveUser?.city || '',
    liveUser?.referralSource || '',
    (liveUser?.customerInterests || []).join('|'),
    (liveUser?.businessGoals || []).join('|'),
    (liveUser?.professionalServices || []).join('|'),
    Boolean(liveUser?.onboardingCompleted),
    Boolean(liveUser?.profileCompleted),
    Boolean(liveUser?.onboardingDismissed),
    liveUser?.termsAcceptedAt || '',
    liveFavourites.join(','),
    authLoading,
    authError
  ].join('::');
}

function notifyIfChanged(prevSig) {
  if (getAuthStateSignature() !== prevSig) {
    mockDataService.notify();
  }
}

function consumeOAuthUrlError() {
  if (typeof window === 'undefined') return '';
  try {
    const url = new URL(window.location.href);
    const errDesc = url.searchParams.get('error_description') || url.searchParams.get('error') || '';
    if (errDesc) {
      url.searchParams.delete('error');
      url.searchParams.delete('error_description');
      url.searchParams.delete('error_code');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      return errDesc;
    }
  } catch {
    // Ignore malformed URL inspection
  }
  return '';
}

function stripAuthCodeFromUrl() {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('code') || url.searchParams.has('state')) {
      url.searchParams.delete('code');
      url.searchParams.delete('state');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // Ignore history errors
  }
}

async function hydrateSupabaseSession(authUser, { silentLoading = false } = {}) {
  const prevSig = getAuthStateSignature();

  if (!authUser || !supabase) {
    liveUser = null;
    liveFavourites = [];
    authLoading = false;
    notifyIfChanged(prevSig);
    return null;
  }

  if (activeHydrationPromise && activeHydrationUserId === authUser.id) {
    return activeHydrationPromise;
  }

  if (!silentLoading) {
    authLoading = true;
    authError = '';
    notifyIfChanged(prevSig);
  }

  activeHydrationUserId = authUser.id;
  activeHydrationPromise = (async () => {
    const startSig = getAuthStateSignature();
    try {
      let [{ data: profile, error: profileErr }, { data: favRows, error: favErr }] =
        await Promise.all([
          supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle(),
          supabase.from('favourites').select('company_id').eq('user_id', authUser.id)
        ]);

      // Allow on_auth_user_created trigger a brief window right after first signup
      if (!profile && !profileErr) {
        await simulateDelay(220);
        const retry = await supabase.from('profiles').select('*').eq('id', authUser.id).maybeSingle();
        profile = retry.data;
        profileErr = retry.error;
      }

      // Self-heal missing profile rows safely via ensure_my_profile() RPC or customer-scoped insert
      if (!profile && !profileErr) {
        // First confirm the cached JWT still resolves to a real auth.users record on Supabase.
        // If a test user was deleted in Supabase Auth, clear the stale local session cleanly on refresh.
        const { data: verifiedUserRes, error: verifyErr } = await supabase.auth.getUser();
        if (verifyErr || !verifiedUserRes?.user || verifiedUserRes.user.id !== authUser.id) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          liveUser = null;
          liveFavourites = [];
          authError = '';
          return null;
        }

        const { data: ensured, error: ensureErr } = await supabase.rpc('ensure_my_profile');
        if (!ensureErr && ensured) {
          profile = Array.isArray(ensured) ? ensured[0] : ensured;
        } else if (ensureErr && isMissingRpcError(ensureErr)) {
          const metaName = authUser.user_metadata?.full_name || authUser.user_metadata?.name || '';
          const metaMobile = normalizeIndianPhoneE164(
            authUser.phone || authUser.user_metadata?.mobile || ''
          ) || authUser.phone || authUser.user_metadata?.mobile || '';
          const { data: inserted, error: insertErr } = await supabase
            .from('profiles')
            .insert({
              id: authUser.id,
              full_name: metaName,
              email: cleanVisibleEmail(authUser.email || ''),
              mobile: metaMobile,
              role: USER_ROLES.CUSTOMER,
              city: authUser.user_metadata?.city || 'Coimbatore',
              is_active: true
            })
            .select('*')
            .maybeSingle();
          if (!insertErr && inserted) {
            profile = inserted;
          }
        } else if (ensureErr) {
          const ensureMsg = String(ensureErr.message || '').toLowerCase();
          if (ensureMsg.includes('auth user record not found') || ensureMsg.includes('authentication required')) {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
            liveUser = null;
            liveFavourites = [];
            authError = '';
            return null;
          }
          logSupabaseError('rpc:ensure_my_profile', ensureErr, { op: 'hydrateSupabaseSession' });
        }
      }

      if (profileErr) {
        logSupabaseError('table:profiles', profileErr, { op: 'hydrateSupabaseSession' });
        authError = `Unable to load your profile (${profileErr.message}). Ensure supabase/005_onboarding_and_mobile_auth.sql is executed.`;
        liveUser = null;
        liveFavourites = [];
        return null;
      }

      if (!profile) {
        authError =
          'Profile row missing in public.profiles. Run supabase/005_onboarding_and_mobile_auth.sql in Supabase SQL Editor and refresh.';
        liveUser = null;
        liveFavourites = [];
        return null;
      }

      if (profile.is_active === false) {
        authError = 'Your account is currently deactivated.';
        liveUser = null;
        liveFavourites = [];
        await supabase.auth.signOut().catch(() => {});
        return null;
      }

      const metaName = authUser.user_metadata?.full_name || authUser.user_metadata?.name || '';
      liveAuthProvider = detectAuthProvider(profile, authUser.email, authUser);
      liveUser = mapProfileRow(profile, authUser.email, metaName, authUser);
      liveFavourites = !favErr && Array.isArray(favRows) ? favRows.map((r) => r.company_id) : [];
      authError = '';
      stripAuthCodeFromUrl();
      return liveUser;
    } catch (err) {
      logSupabaseError('auth.hydrateSupabaseSession', err, { op: 'hydrateSupabaseSession' });
      authError = err?.message || 'Unable to verify your active session.';
      liveUser = null;
      liveFavourites = [];
      return null;
    } finally {
      authLoading = false;
      activeHydrationPromise = null;
      activeHydrationUserId = null;
      notifyIfChanged(startSig);
    }
  })();

  return activeHydrationPromise;
}

if (isSupabaseConfigured() && supabase && !sessionInitialized && typeof window !== 'undefined') {
  sessionInitialized = true;
  authLoading = true;
  const oauthCallbackErr = consumeOAuthUrlError();
  if (oauthCallbackErr) {
    authError = `Google sign-in returned an error: ${oauthCallbackErr}`;
  }

  supabase.auth
    .getSession()
    .then(({ data, error }) => {
      if (error) {
        logSupabaseError('auth.getSession', error, { op: 'bootSessionCheck' });
        const sig = getAuthStateSignature();
        authError = error.message || 'Session verification failed.';
        liveUser = null;
        liveFavourites = [];
        authLoading = false;
        notifyIfChanged(sig);
        return;
      }
      if (data?.session?.user) {
        hydrateSupabaseSession(data.session.user);
      } else {
        const sig = getAuthStateSignature();
        liveUser = null;
        liveFavourites = [];
        authLoading = false;
        notifyIfChanged(sig);
      }
    })
    .catch((err) => {
      logSupabaseError('auth.getSession', err, { op: 'bootSessionCheckCatch' });
      const sig = getAuthStateSignature();
      authError = err?.message || 'Unable to restore session.';
      liveUser = null;
      liveFavourites = [];
      authLoading = false;
      notifyIfChanged(sig);
    });

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION') {
      return;
    }
    if (event === 'SIGNED_OUT' || !session?.user) {
      const sig = getAuthStateSignature();
      liveUser = null;
      liveFavourites = [];
      authLoading = false;
      if (event === 'SIGNED_OUT') {
        authError = '';
      }
      notifyIfChanged(sig);
      return;
    }
    const alreadyHydratedSameUser = liveUser?.id === session.user.id;
    if (event === 'TOKEN_REFRESHED' && alreadyHydratedSameUser) {
      return;
    }
    hydrateSupabaseSession(session.user, { silentLoading: alreadyHydratedSameUser });
  });
}

export const authService = {
  isLiveBackend() {
    return isSupabaseConfigured();
  },

  isMockModeAllowed() {
    return isMockModeAllowed();
  },

  getConfigStatus() {
    const errorMessage = getConfigError();
    return {
      isLiveBackend: isSupabaseConfigured(),
      isMockAllowed: isMockModeAllowed(),
      hasError: Boolean(errorMessage),
      errorMessage,
      missingVars: getMissingSupabaseVars()
    };
  },

  getAuthLoadingSync() {
    return authLoading;
  },

  getAuthErrorSync() {
    return authError;
  },

  clearAuthError() {
    const sig = getAuthStateSignature();
    authError = '';
    notifyIfChanged(sig);
  },

  getCurrentUserSync() {
    if (getConfigError()) {
      return null;
    }
    if (isSupabaseConfigured()) {
      return liveUser;
    }
    const store = mockDataService.getStore('current user');
    if (!store.currentUserId) return null;
    const raw = store.users.find((u) => u.id === store.currentUserId);
    return mockDataService.hydrateUser(raw);
  },

  /**
   * Google OAuth via Supabase Auth. Never assigns admin/owner roles from client metadata.
   */
  async loginWithGoogle({ redirectPath = '/login' } = {}) {
    if (isSupabaseConfigured() && supabase) {
      const origin =
        typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';
      const redirectTo = `${origin}${redirectPath.startsWith('/') ? redirectPath : '/login'}`;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account'
          }
        }
      });

      if (error) {
        logSupabaseError('auth.signInWithOAuth', error, { provider: 'google' });
        const msg = String(error.message || '').toLowerCase();
        if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
          throw new Error(
            'Google provider is not enabled yet in Supabase Authentication -> Providers -> Google. Add your Google OAuth Client ID and Client Secret in the Supabase Dashboard.'
          );
        }
        throw new Error(error.message || 'Unable to start Google Sign In.');
      }

      return { url: data?.url || '', initiated: true };
    }

    // Explicit opt-in dev mock flow (`VITE_USE_MOCK_DATA=true`)
    await simulateDelay(150);
    const store = mockDataService.getStore('google login mock');
    const mockCustomer =
      store.users.find((u) => u.role === USER_ROLES.CUSTOMER) || store.users[0];
    if (!mockCustomer) {
      throw new Error('No mock user available.');
    }
    mockCustomer.authProvider = 'google';
    store.currentUserId = mockCustomer.id;
    mockDataService.notify();
    return {
      initiated: true,
      user: mockDataService.hydrateUser(mockCustomer)
    };
  },

  async loginWithMobilePassword({ mobile, password } = {}) {
    const e164 = normalizeIndianPhoneE164(mobile);
    if (!e164) {
      throw new Error('Enter a valid 10-digit Indian mobile number.');
    }
    if (!String(password || '')) {
      throw new Error('Enter your password.');
    }

    if (isSupabaseConfigured() && supabase) {
      let loginEmail = '';
      try {
        const { data: resolved, error: resolveErr } = await supabase.rpc('resolve_login_email', {
          p_identifier: e164
        });
        if (!resolveErr && resolved) {
          loginEmail = String(resolved).trim();
        }
      } catch {
        // Fallback below
      }
      if (!loginEmail) {
        loginEmail = toSyntheticMobileEmail(e164);
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password: String(password)
      });

      if (error) {
        logSupabaseError('auth.signInWithPassword', error, { op: 'loginWithMobilePassword' });
        const msg = String(error.message || '').toLowerCase();
        if (msg.includes('invalid login credentials')) {
          throw new Error('Incorrect mobile number or password.');
        }
        if (msg.includes('email not confirmed')) {
          throw new Error(
            'Account pending activation in Supabase Auth. Disable "Confirm email" under Authentication -> Providers -> Email for instant Mobile + Password login.'
          );
        }
        throw new Error(error.message || 'Unable to sign in with mobile number.');
      }

      const hydrated = await hydrateSupabaseSession(data.user);
      return { user: hydrated };
    }

    await simulateDelay(140);
    const store = mockDataService.getStore('mobile password login');
    const found = store.users.find((u) => normalizeIndianPhoneE164(u.mobile) === e164);
    if (!found) {
      throw new Error('Incorrect mobile number or password.');
    }
    if (found.passwordHash && found.passwordSalt) {
      const candidateHash = await hashMockPassword(password, found.passwordSalt);
      if (candidateHash !== found.passwordHash) {
        throw new Error('Incorrect mobile number or password.');
      }
    } else if (found.password && found.password !== String(password)) {
      throw new Error('Incorrect mobile number or password.');
    }
    store.currentUserId = found.id;
    mockDataService.notify();
    return { user: mockDataService.hydrateUser(found) };
  },

  async checkMobileInDirectory(mobile) {
    const e164 = normalizeIndianPhoneE164(mobile);
    if (!e164) {
      return { valid: false, normalized: null, accountExists: false, companyListed: false };
    }

    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.rpc('check_mobile_in_directory', {
        p_mobile: e164
      });
      if (error) {
        if (!isMissingRpcError(error)) {
          logSupabaseError('rpc:check_mobile_in_directory', error, { op: 'checkMobileInDirectory' });
        }
        return { valid: true, normalized: e164, accountExists: false, companyListed: false };
      }
      return {
        valid: Boolean(data?.valid ?? true),
        normalized: data?.normalized || e164,
        accountExists: Boolean(data?.account_exists),
        companyListed: Boolean(data?.company_listed)
      };
    }

    await simulateDelay(90);
    const store = mockDataService.getStore('check mobile in directory');
    const accountExists = store.users.some((u) => normalizeIndianPhoneE164(u.mobile) === e164);
    const companyListed = store.companies.some(
      (c) =>
        normalizeIndianPhoneE164(c.phone) === e164 ||
        normalizeIndianPhoneE164(c.whatsapp) === e164
    );
    return {
      valid: true,
      normalized: e164,
      accountExists,
      companyListed
    };
  },

  async registerWithMobilePassword({ fullName = '', mobile, password, city = 'Coimbatore' } = {}) {
    const cleanName = String(fullName || '').trim();
    const e164 = normalizeIndianPhoneE164(mobile);
    if (!e164) {
      throw new Error('Enter a valid 10-digit Indian mobile number.');
    }
    if (!String(password || '') || String(password).length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    if (isSupabaseConfigured() && supabase) {
      const syntheticEmail = toSyntheticMobileEmail(e164);
      const { data, error } = await supabase.auth.signUp({
        email: syntheticEmail,
        password: String(password),
        options: {
          data: {
            full_name: cleanName,
            mobile: e164,
            city: String(city || 'Coimbatore').trim() || 'Coimbatore',
            signup_method: 'mobile'
          }
        }
      });

      if (error) {
        logSupabaseError('auth.signUp', error, { op: 'registerWithMobilePassword' });
        const msg = String(error.message || '').toLowerCase();
        if (msg.includes('already registered') || msg.includes('already exists')) {
          throw new Error('Unable to create account or mobile number is already registered. Try signing in instead.');
        }
        throw new Error(error.message || 'Unable to create account right now.');
      }

      if (!data?.session?.user) {
        throw new Error(
          'Account created, but email confirmation is active in Supabase Auth. Open Supabase Dashboard -> Authentication -> Providers -> Email and turn OFF "Confirm email" so Mobile + Password users sign in immediately.'
        );
      }

      const hydrated = await hydrateSupabaseSession(data.session.user);
      return { user: hydrated, isNewSignup: true };
    }

    await simulateDelay(150);
    const store = mockDataService.getStore('mobile password register');
    const exists = store.users.some((u) => normalizeIndianPhoneE164(u.mobile) === e164);
    if (exists) {
      throw new Error('Unable to create account or mobile number is already registered. Try signing in instead.');
    }

    const salt = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const passwordHash = await hashMockPassword(password, salt);
    const newId = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newUser = {
      id: newId,
      fullName: cleanName,
      email: '',
      mobile: e164,
      passwordHash,
      passwordSalt: salt,
      authProvider: 'mobile',
      userIntent: '',
      intentCompanyName: '',
      intentBusinessType: '',
      intentCategory: '',
      intentLookingFor: '',
      intentRequirementType: '',
      role: USER_ROLES.CUSTOMER,
      city: String(city || 'Coimbatore').trim() || 'Coimbatore',
      referralSource: '',
      referralDetail: '',
      profileCompleted: false,
      termsAcceptedAt: null,
      onboardingDismissed: false,
      companyId: null,
      isActive: true,
      createdAt: new Date().toISOString()
    };
    store.users.unshift(newUser);
    store.currentUserId = newId;
    mockDataService.notify();
    return { user: mockDataService.hydrateUser(newUser), isNewSignup: true };
  },

  async refreshCurrentUser() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data?.user) {
        const sig = getAuthStateSignature();
        liveUser = null;
        liveFavourites = [];
        notifyIfChanged(sig);
        return null;
      }
      return hydrateSupabaseSession(data.user);
    }
    return this.getCurrentUserSync();
  },

  async adminUpdateUserAccount(userId, { role, isActive } = {}) {
    if (isSupabaseConfigured() && supabase) {
      const { error } = await supabase.rpc('admin_update_user_account', {
        p_user_id: userId,
        p_role: role || null,
        p_is_active: typeof isActive === 'boolean' ? isActive : null
      });
      if (error) {
        if (isMissingRpcError(error)) {
          const patch = {};
          if (role) patch.role = role;
          if (typeof isActive === 'boolean') patch.is_active = isActive;
          const { error: tblErr } = await supabase.from('profiles').update(patch).eq('id', userId);
          if (tblErr) {
            throw buildSupabaseError('table:profiles', tblErr, { op: 'adminUpdateUserAccountFallback' });
          }
        } else {
          throw buildSupabaseError('rpc:admin_update_user_account', error, { op: 'adminUpdateUserAccount' });
        }
      }
      if (liveUser?.id === userId) {
        await this.refreshCurrentUser();
      }
      return true;
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('admin update user');
    const target = store.users.find((u) => u.id === userId);
    if (!target) throw new Error('User profile not found.');
    if (role) target.role = role;
    if (typeof isActive === 'boolean') target.isActive = isActive;
    mockDataService.notify();
    return true;
  },

  async logout() {
    if (isSupabaseConfigured() && supabase) {
      const sig = getAuthStateSignature();
      const { error } = await supabase.auth.signOut();
      liveUser = null;
      liveFavourites = [];
      authError = error ? error.message : '';
      authLoading = false;
      notifyIfChanged(sig);
      if (error) throw buildSupabaseError('auth.signOut', error, { op: 'logout' });
      return;
    }
    const store = mockDataService.getStore('logout');
    store.currentUserId = null;
    mockDataService.notify();
  },

  async updateCurrentUserProfile(updates) {
    let safeMobile;
    if (updates.mobile !== undefined) {
      const trimmedMobile = String(updates.mobile || '').trim();
      if (trimmedMobile) {
        const normalized = normalizeIndianPhoneE164(trimmedMobile);
        if (!normalized) {
          throw new Error('Enter a valid 10-digit Indian mobile number (+91).');
        }
        safeMobile = normalized;
      } else {
        safeMobile = '';
      }
    }

    if (isSupabaseConfigured() && supabase) {
      if (!liveUser?.id) throw new Error('Not signed in');
      const sig = getAuthStateSignature();
      const basePatch = {
        full_name: updates.fullName ?? liveUser.fullName,
        city: updates.city ?? liveUser.city
      };
      if (safeMobile !== undefined) {
        basePatch.mobile = safeMobile;
      }
      if (updates.email !== undefined) {
        const cleanEmail = cleanVisibleEmail(updates.email);
        if (cleanEmail) basePatch.email = cleanEmail;
      }

      const fullPatch = { ...basePatch };
      for (const [jsKey, dbCol] of PROFILE_FIELD_MAP) {
        if (updates[jsKey] !== undefined) {
          fullPatch[dbCol] = updates[jsKey];
        }
      }

      let { data, error } = await supabase
        .from('profiles')
        .update(fullPatch)
        .eq('id', liveUser.id)
        .select('*')
        .single();

      // Graceful fallback before 005 / 006 migrations are applied
      if (error && String(error.code || '') === '42703') {
        const retryPatch = { ...basePatch };
        for (const col of ['referral_source', 'referral_detail', 'profile_completed', 'terms_accepted_at', 'onboarding_dismissed']) {
          if (fullPatch[col] !== undefined) retryPatch[col] = fullPatch[col];
        }

        let retry = await supabase
          .from('profiles')
          .update(retryPatch)
          .eq('id', liveUser.id)
          .select('*')
          .single();

        if (retry.error && String(retry.error.code || '') === '42703') {
          retry = await supabase
            .from('profiles')
            .update(basePatch)
            .eq('id', liveUser.id)
            .select('*')
            .single();
        }

        data = retry.data;
        error = retry.error;
        if (!error && data) {
          const fallbackOverlay = { ...data };
          for (const [jsKey, dbCol] of PROFILE_FIELD_MAP) {
            fallbackOverlay[dbCol] = updates[jsKey] ?? liveUser[jsKey];
          }
          data = fallbackOverlay;
        }
      }

      if (error) throw buildSupabaseError('table:profiles', error, { op: 'updateCurrentUserProfile' });
      liveUser = mapProfileRow(data, liveUser.email, liveUser.fullName, {
        app_metadata: { provider: liveAuthProvider }
      });
      notifyIfChanged(sig);
      return liveUser;
    }

    await simulateDelay(140);
    const store = mockDataService.getStore('update profile');
    if (!store.currentUserId) throw new Error('Not signed in');
    const user = store.users.find((u) => u.id === store.currentUserId);
    if (!user) throw new Error('User not found');
    if (updates.fullName !== undefined) user.fullName = updates.fullName;
    if (updates.email !== undefined) user.email = cleanVisibleEmail(updates.email);
    if (updates.city !== undefined) user.city = updates.city;
    if (safeMobile !== undefined) user.mobile = safeMobile;
    for (const [jsKey] of PROFILE_FIELD_MAP) {
      if (updates[jsKey] !== undefined) {
        user[jsKey] = updates[jsKey];
      }
    }
    mockDataService.notify();
    return mockDataService.hydrateUser(user);
  },

  async getAllUsers() {
    if (isSupabaseConfigured() && supabase) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw buildSupabaseError('table:profiles', error, { op: 'getAllUsers' });
      return (data || []).map((p) => mapProfileRow(p));
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('list users');
    return store.users.map((u) => mockDataService.hydrateUser(u));
  },

  async getUsersPage({ page = 1, pageSize = 20, query = '', role = 'all' } = {}) {
    const safePage = Math.max(1, Number(page) || 1);
    const safeSize = Math.max(1, Math.min(100, Number(pageSize) || 20));
    const q = String(query || '').trim();

    if (isSupabaseConfigured() && supabase) {
      let builder = supabase
        .from('profiles')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (role && role !== 'all') {
        builder = builder.eq('role', role);
      }
      if (q) {
        const cleanQ = q.replace(/[,%()]/g, ' ').trim();
        if (cleanQ) {
          builder = builder.or(
            `full_name.ilike.%${cleanQ}%,email.ilike.%${cleanQ}%,mobile.ilike.%${cleanQ}%,city.ilike.%${cleanQ}%`
          );
        }
      }

      const from = (safePage - 1) * safeSize;
      const to = from + safeSize - 1;
      let { data, count, error } = await builder.range(from, to);
      if (error) throw buildSupabaseError('table:profiles', error, { op: 'getUsersPage', page: safePage });
      const totalCount = Number(count || 0);
      const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
      const resolvedPage = Math.min(safePage, totalPages);
      if (safePage > totalPages && totalCount > 0) {
        const clampedFrom = (resolvedPage - 1) * safeSize;
        let retryBuilder = supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false });
        if (role && role !== 'all') retryBuilder = retryBuilder.eq('role', role);
        if (q) {
          const cleanQ = q.replace(/[,%()]/g, ' ').trim();
          if (cleanQ) {
            retryBuilder = retryBuilder.or(
              `full_name.ilike.%${cleanQ}%,email.ilike.%${cleanQ}%,mobile.ilike.%${cleanQ}%,city.ilike.%${cleanQ}%`
            );
          }
        }
        const retry = await retryBuilder.range(clampedFrom, clampedFrom + safeSize - 1);
        if (!retry.error) data = retry.data;
      }
      return {
        items: (data || []).map((p) => mapProfileRow(p)),
        totalCount,
        page: resolvedPage,
        pageSize: safeSize,
        totalPages
      };
    }

    await simulateDelay(90);
    const store = mockDataService.getStore('paginated users');
    let list = store.users.map((u) => mockDataService.hydrateUser(u));
    if (role && role !== 'all') {
      list = list.filter((u) => u.role === role);
    }
    if (q) {
      const ql = q.toLowerCase();
      list = list.filter(
        (u) =>
          u.fullName.toLowerCase().includes(ql) ||
          u.email.toLowerCase().includes(ql) ||
          u.mobile.includes(ql) ||
          (u.city || '').toLowerCase().includes(ql)
      );
    }
    const totalCount = list.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / safeSize));
    const resolvedPage = Math.min(safePage, totalPages);
    const from = (resolvedPage - 1) * safeSize;
    return {
      items: list.slice(from, from + safeSize),
      totalCount,
      page: resolvedPage,
      pageSize: safeSize,
      totalPages
    };
  },

  getFavouriteIdsSync() {
    if (getConfigError()) {
      return [];
    }
    if (isSupabaseConfigured()) {
      return [...liveFavourites];
    }
    return [...mockDataService.getStore('favourites').favourites];
  },

  async getFavouriteCompanies() {
    if (isSupabaseConfigured() && supabase) {
      if (!liveUser?.id || liveFavourites.length === 0) return [];
      const { data, error } = await supabase.rpc('get_public_companies_feed', {
        p_featured_only: false,
        p_limit: 50,
        p_ids: liveFavourites
      });
      if (error) {
        throw buildSupabaseError('rpc:get_public_companies_feed', error, { op: 'getFavouriteCompanies' });
      }
      return (Array.isArray(data) ? data : []).map((row) =>
        mockDataService.hydrateCompany({
          id: row.id,
          name: row.name,
          slug: row.slug,
          shortProfile: row.short_profile || '',
          businessType: row.business_type,
          phone: row.masked_phone || '',
          logoUrl: row.logo_url,
          coverUrl: row.cover_url,
          isVerified: row.is_verified,
          isTrusted: row.is_trusted,
          isFeatured: row.is_featured,
          rating: row.rating ? Number(row.rating) : null,
          reviewCount: row.review_count || 0,
          profileViews: row.profile_views || 0,
          status: row.status,
          branches: Array.isArray(row.branches) ? row.branches : [],
          categories: Array.isArray(row.categories) ? row.categories : []
        })
      );
    }

    await simulateDelay(100);
    const store = mockDataService.getStore('favourite companies');
    return store.favourites
      .map((id) => store.companies.find((c) => c.id === id))
      .filter(Boolean)
      .map((raw) => mockDataService.hydrateCompany(raw));
  },

  toggleFavourite(companyId) {
    if (isSupabaseConfigured() && supabase) {
      if (!liveUser?.id) {
        return false;
      }
      const sig = getAuthStateSignature();
      const exists = liveFavourites.includes(companyId);
      liveFavourites = exists
        ? liveFavourites.filter((id) => id !== companyId)
        : [companyId, ...liveFavourites];
      notifyIfChanged(sig);

      const action = exists
        ? supabase.from('favourites').delete().eq('user_id', liveUser.id).eq('company_id', companyId)
        : supabase.from('favourites').insert({ user_id: liveUser.id, company_id: companyId });

      action.then(({ error }) => {
        if (error) {
          logSupabaseError('table:favourites', error, { op: 'toggleFavourite' });
          const errSig = getAuthStateSignature();
          liveFavourites = exists
            ? [companyId, ...liveFavourites.filter((id) => id !== companyId)]
            : liveFavourites.filter((id) => id !== companyId);
          authError = error.message;
          notifyIfChanged(errSig);
        }
      });
      return !exists;
    }

    const store = mockDataService.getStore('toggle favourite');
    const exists = store.favourites.includes(companyId);
    if (exists) {
      store.favourites = store.favourites.filter((id) => id !== companyId);
    } else {
      store.favourites = [companyId, ...store.favourites];
    }
    mockDataService.notify();
    return !exists;
  }
};
