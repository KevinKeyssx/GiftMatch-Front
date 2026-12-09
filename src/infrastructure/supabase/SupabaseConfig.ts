/**
 * Optional Supabase environment configuration reader.
 * Because all domain use cases depend strictly on repository interfaces
 * (ISessionRepository, IWishlistRepository, IAssignmentRepository, IReminderRepository),
 * plugging in Supabase repositories only requires setting VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY in .env and binding them in ServiceContainer.ts.
 */
export interface SupabaseEnvConfig {
  readonly url: string;
  readonly anonKey: string;
  readonly isConfigured: boolean;
}

export function readSupabaseEnvConfig(): SupabaseEnvConfig {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
  return {
    url,
    anonKey,
    isConfigured: Boolean(url && anonKey),
  };
}
