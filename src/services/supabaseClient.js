import { createClient } from '@supabase/supabase-js';

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
const supabaseUrl = String(env.VITE_SUPABASE_URL || '').trim();
const supabasePublishableKey = String(env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

export const IS_PROD = Boolean(env.PROD);
export const IS_DEV = Boolean(env.DEV);
const EXPLICIT_MOCK_OPT_IN = !IS_PROD && String(env.VITE_USE_MOCK_DATA || '').trim().toLowerCase() === 'true';

const PLACEHOLDER_PATTERN = /(your_project|your-project|your_public_publishable_key|your_anon_key|placeholder|replace_me|<[^>]+>)/i;

const SENSITIVE_KEY_PATTERN = /(password|token|secret|key|authorization|cookie|otp|phone|mobile|whatsapp|email|fullname)/i;

function isValidSupabaseUrl(value) {
  if (!value || PLACEHOLDER_PATTERN.test(value)) return false;
  try {
    const parsed = new URL(value);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function isValidPublishableKey(value) {
  if (!value || PLACEHOLDER_PATTERN.test(value)) return false;
  if (value.toLowerCase().includes('service_role')) return false;
  return value.length >= 16;
}

export const isSupabaseConfigured = () =>
  isValidSupabaseUrl(supabaseUrl) && isValidPublishableKey(supabasePublishableKey);

export const isMockModeAllowed = () => EXPLICIT_MOCK_OPT_IN && !isSupabaseConfigured();

export const getMissingSupabaseVars = () => {
  const missing = [];
  if (!isValidSupabaseUrl(supabaseUrl)) {
    missing.push('VITE_SUPABASE_URL');
  }
  if (!isValidPublishableKey(supabasePublishableKey)) {
    missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  }
  return missing;
};

export const getConfigError = () => {
  if (isSupabaseConfigured()) return '';
  if (isMockModeAllowed()) return '';

  const missing = getMissingSupabaseVars();
  const hasPlaceholder =
    (supabaseUrl && PLACEHOLDER_PATTERN.test(supabaseUrl)) ||
    (supabasePublishableKey && PLACEHOLDER_PATTERN.test(supabasePublishableKey));

  if (supabasePublishableKey.toLowerCase().includes('service_role')) {
    return 'Security configuration error: never place a Supabase service_role or secret key inside VITE_SUPABASE_PUBLISHABLE_KEY. Use the public publishable key only.';
  }

  if (hasPlaceholder) {
    return `Supabase environment variables in .env.local still contain template placeholders (${missing.join(', ')}). Replace them with your live Supabase Project URL and Publishable Key, then restart Vite.`;
  }

  return `Supabase client configuration is missing or invalid (${missing.join(', ')}). Add valid VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY values in .env.local (or hosting env settings) without falling back to mock listings.`;
};

export const assertMockAllowed = (featureName = 'operation') => {
  if (isSupabaseConfigured()) {
    throw new Error(`Live Supabase backend is configured; mock fallback is disabled for ${featureName}.`);
  }
  if (!isMockModeAllowed()) {
    throw new Error(getConfigError() || `Mock fallback is disabled for ${featureName}.`);
  }
};

function sanitizeLogContext(context) {
  if (!context || typeof context !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(context)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) continue;
    if (v === undefined || v === null || v === '') continue;
    clean[k] = typeof v === 'string' && v.length > 160 ? `${v.slice(0, 157)}...` : v;
  }
  return clean;
}

/**
 * Logs non-sensitive Supabase diagnostic metadata in development console.
 */
export function logSupabaseError(target, error, context = {}) {
  if (!IS_DEV && typeof console === 'undefined') return;
  const code = error?.code || error?.status || 'SUPABASE_ERROR';
  const message = error?.message || String(error || 'Unknown database error');
  if (IS_DEV) {
    // eslint-disable-next-line no-console
    console.error(`[KovaiGrowth] Query failed on ${target}`, {
      target,
      code,
      message,
      details: error?.details || undefined,
      hint: error?.hint || undefined,
      context: sanitizeLogContext(context)
    });
  }
}

export function isMissingRpcError(error) {
  const code = String(error?.code || '').toUpperCase();
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    (msg.includes('could not find the function') && msg.includes('schema cache'))
  );
}

export function buildSupabaseError(target, error, context = {}, fallbackMessage = '') {
  logSupabaseError(target, error, context);
  const rawMessage = error?.message || fallbackMessage || 'Database request failed.';
  const code = String(error?.code || '');
  if (code === '42501') {
    return new Error(
      `${target}: ${rawMessage} [42501]. Run supabase/COMPLETE_SINGLE_FIX.sql in Supabase SQL Editor to apply GRANTs and RLS.`
    );
  }
  if (code === 'PGRST202' || code === '42883') {
    return new Error(
      `${target}: ${rawMessage} [${code}]. Run supabase/COMPLETE_SINGLE_FIX.sql in Supabase SQL Editor to install required RPCs.`
    );
  }
  const codeTag = code ? ` [${code}]` : '';
  return new Error(`${target}: ${rawMessage}${codeTag}`);
}

export const supabase = isSupabaseConfigured()
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      }
    })
  : null;
