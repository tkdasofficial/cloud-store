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
}

/**
 * Linked Supabase project configuration for Cloud Store (HEAVEN).
 * Uses only the public project URL and public browser anon/publishable keys
 * protected by PostgreSQL Row-Level Security (RLS).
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
};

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
