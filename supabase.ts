/// <reference types="vite/client" />
import { createClient } from '@supabase/supabase-js';
import { createLocalSupabaseClient } from './lib/localSupabase';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const hasSupabaseEnv = Boolean(supabaseUrl && supabaseAnonKey);

export const isLocalMode =
  import.meta.env.VITE_LOCAL_MODE === 'true' ||
  (import.meta.env.DEV && !hasSupabaseEnv);

export const supabaseConfigError =
  !isLocalMode && !hasSupabaseEnv
    ? 'Configuração do servidor ausente em produção (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).'
    : null;

function createFailClosedClient(message: string) {
  const err = { message };
  const resolvedError = Promise.resolve({ data: null, error: err });
  const createChain = (): any =>
    new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            return resolvedError.then.bind(resolvedError);
          }
          if (prop === 'catch') {
            return resolvedError.catch.bind(resolvedError);
          }
          if (prop === 'finally') {
            return resolvedError.finally.bind(resolvedError);
          }
          return () => createChain();
        },
      }
    );

  return {
    auth: {
      async getSession() {
        return { data: { session: null }, error: err };
      },
      async getUser() {
        return { data: { user: null }, error: err };
      },
      async refreshSession() {
        return { data: { session: null, user: null }, error: err };
      },
      async signInWithPassword() {
        return { data: { user: null, session: null }, error: err };
      },
      async signUp() {
        return { data: { user: null, session: null }, error: err };
      },
      async signInWithOAuth() {
        return { data: { provider: null, url: null }, error: err };
      },
      async signOut() {
        return { error: null };
      },
      async updateUser() {
        return { data: { user: null }, error: err };
      },
      async resend() {
        return { data: { user: null, session: null, messageId: null }, error: err };
      },
      async resetPasswordForEmail() {
        return { data: {}, error: err };
      },
      onAuthStateChange() {
        return { data: { subscription: { unsubscribe() {} } } };
      },
    },
    from() {
      return createChain();
    },
    rpc() {
      return Promise.resolve({ data: null, error: err });
    },
    channel() {
      const ch = {
        on() {
          return ch;
        },
        subscribe() {
          return ch;
        },
      };
      return ch;
    },
    async removeChannel() {
      return 'ok';
    },
    functions: {
      async invoke() {
        return { data: null, error: err };
      },
    },
  };
}

if (supabaseConfigError) {
  console.error(`[Supabase] ${supabaseConfigError}`);
}

export const supabase = isLocalMode
  ? (createLocalSupabaseClient() as any)
  : supabaseConfigError
    ? (createFailClosedClient(supabaseConfigError) as any)
    : createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: 'pkce',
        },
      });
