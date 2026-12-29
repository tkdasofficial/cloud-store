import { createClient } from '@supabase/supabase-js';

export interface SupabaseLinkConfig {
  projectRef: string;
  projectName: string;
  organizationId: string;
  organizationSlug: string;
  region: string;
  url: string;
  anonKey: string;
  publishableKey: string;
  siteUrl: string;
}

/**
 * Self-contained public configuration for Cloud Store (HEAVEN).
 *
 * All browser-safe public values and public Supabase API keys are stored
 * directly here with zero `.env` / `VITE_*` dependency, so deployments on
 * Vercel and local builds work out of the box.
 *
 * Public keys are safe to expose in browser bundles because access is enforced
 * by PostgreSQL Row-Level Security (RLS). Never place private secrets here
 * (service-role key, Google OAuth secret/refresh token, SMTP password, or
 * Gemini API key) — those live exclusively in Supabase Edge Function secrets.
 */
export const SUPABASE_LINK_CONFIG: SupabaseLinkConfig = {
  projectRef: 'dmefngokavfhliyzxqjm',
  projectName: 'HEAVEN',
  organizationId: 'ganivumrektqvugyikoc',
  organizationSlug: 'ganivumrektqvugyikoc',
  region: 'ap-northeast-1',
  url: 'https://dmefngokavfhliyzxqjm.supabase.co',
  anonKey:
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRtZWZuZ29rYXZmaGxpeXp4cWptIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MDM5MjcsImV4cCI6MjExMjQ3OTkyN30.fLfhNcaFbbceKfh4FcV3unsH1JJOfuwBJVnAGHnxt64',
  publishableKey: 'sb_publishable_ba3ZYfkfQw3MYPF4DAzh4g_ywBMTVcq',
  siteUrl: 'https://heavencloudstore.vercel.app',
};

export const PUBLIC_ENV = {
  appName: 'Cloud Store',
  companyName: 'HEAVEN',
  siteUrl: SUPABASE_LINK_CONFIG.siteUrl,
  supabaseUrl: SUPABASE_LINK_CONFIG.url,
  supabaseAnonKey: SUPABASE_LINK_CONFIG.anonKey,
  supabasePublishableKey: SUPABASE_LINK_CONFIG.publishableKey,
  supabaseProjectRef: SUPABASE_LINK_CONFIG.projectRef,
} as const;

export const supabase = createClient(
  SUPABASE_LINK_CONFIG.url,
  SUPABASE_LINK_CONFIG.anonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);
