import { getAutomaticExamDate } from './examIntelligence.ts';
import { notifyLocalDiskChange } from './localDiskSync.ts';

const DB_KEY = 'medstudium_local_db_v1';
const SESSION_KEY = 'medstudium_local_session_v1';
const LOGGED_OUT_KEY = 'medstudium_local_logged_out_v1';

export const LOCAL_ADMIN_ID = 'admin-local-user';
export const LOCAL_ADMIN_EMAIL = 'admin@medstudium.local';
export const LOCAL_ADMIN_NAME = 'Admin MedStudium';

type Row = Record<string, any>;
type LocalDB = Record<string, Row[]>;
type AuthChangeCallback = (event: string, session: any) => void;

// In-memory fallback for environments without localStorage (e.g. Node tests)
const memoryStorage = new Map<string, string>();

const storage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch {
      // ignore storage access errors
    }
    return memoryStorage.has(key) ? memoryStorage.get(key)! : null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch {
      // ignore storage access errors
    }
    memoryStorage.set(key, value);
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
        return;
      }
    } catch {
      // ignore storage access errors
    }
    memoryStorage.delete(key);
  },
};

function generateId(): string {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.randomUUID) {
      return globalThis.crypto.randomUUID();
    }
  } catch {
    // fallback below
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getDefaultExamDate(): string {
  return getAutomaticExamDate();
}

function createDefaultSeed(): LocalDB {
  const now = new Date().toISOString();
  return {
    profiles: [
      {
        id: LOCAL_ADMIN_ID,
        onboarding_completed: true,
        plan: 'lifetime',
        subscription_status: 'active',
        is_premium: true,
        trial_expires_at: null,
        trial_started_at: null,
        current_period_end: null,
        stripe_customer_id: null,
        stripe_subscription_id: null,
        stripe_price_id: null,
        updated_at: now,
      },
    ],
    user_preferences: [
      {
        user_id: LOCAL_ADMIN_ID,
        nome: 'Admin',
        sexo: 'M',
        data_prova: getDefaultExamDate(),
        dias_disponiveis_semana: 5,
        especialidades: [
          'Clínica Médica',
          'Cirurgia Geral',
          'Pediatria',
          'Ginecologia e Obstetrícia',
          'Medicina Preventiva',
        ],
        prioridades_por_especialidade: {},
        onboarding_completed: true,
      },
    ],
    subscriptions: [
      {
        user_id: LOCAL_ADMIN_ID,
        status: 'active',
        plan: 'lifetime',
        expires_at: null,
      },
    ],
    themes: [],
    reviews: [],
    theme_reviews: [],
    user_consents: [],
  };
}

function ensureAdminSeed(db: LocalDB): LocalDB {
  const defaults = createDefaultSeed();
  const next: LocalDB = { ...db };

  for (const table of Object.keys(defaults)) {
    if (!Array.isArray(next[table])) {
      next[table] = [];
    }
  }

  if (!next.profiles.some((p) => p.id === LOCAL_ADMIN_ID)) {
    next.profiles.push({ ...defaults.profiles[0] });
  }
  if (!next.user_preferences.some((p) => p.user_id === LOCAL_ADMIN_ID)) {
    next.user_preferences.push({ ...defaults.user_preferences[0] });
  }
  if (!next.subscriptions.some((s) => s.user_id === LOCAL_ADMIN_ID)) {
    next.subscriptions.push({ ...defaults.subscriptions[0] });
  }

  return next;
}

function loadDB(): LocalDB {
  const raw = storage.getItem(DB_KEY);
  let parsed: LocalDB | null = null;
  if (raw) {
    try {
      const candidate = JSON.parse(raw);
      if (candidate && typeof candidate === 'object') {
        parsed = candidate;
      }
    } catch {
      parsed = null;
    }
  }

  if (!parsed) {
    const seeded = createDefaultSeed();
    saveDB(seeded);
    return seeded;
  }

  const ensured = ensureAdminSeed(parsed);
  return ensured;
}

function saveDB(db: LocalDB): void {
  storage.setItem(DB_KEY, JSON.stringify(db));
  notifyLocalDiskChange();
}

function createAdminSession(email?: string, fullName?: string) {
  const finalEmail = email && email.trim() ? email.trim() : LOCAL_ADMIN_EMAIL;
  const finalName = fullName && fullName.trim() ? fullName.trim() : LOCAL_ADMIN_NAME;
  const now = new Date().toISOString();

  return {
    access_token: 'local-admin-access-token',
    refresh_token: 'local-admin-refresh-token',
    token_type: 'bearer',
    expires_in: 60 * 60 * 24 * 365,
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365,
    user: {
      id: LOCAL_ADMIN_ID,
      aud: 'authenticated',
      role: 'authenticated',
      email: finalEmail,
      email_confirmed_at: now,
      created_at: now,
      updated_at: now,
      app_metadata: {
        provider: 'local',
        providers: ['local'],
        role: 'admin',
      },
      user_metadata: {
        full_name: finalName,
        name: finalName,
        role: 'admin',
      },
    },
  };
}

function loadSession(): any | null {
  const raw = storage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function saveSession(session: any | null): void {
  if (session) {
    storage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    storage.removeItem(SESSION_KEY);
  }
}

function getNestedValue(row: Row, path: string): any {
  if (!path.includes('.')) return row[path];
  return path.split('.').reduce<any>((acc, part) => (acc == null ? undefined : acc[part]), row);
}

function parseInValues(raw: any): any[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const inner =
      trimmed.startsWith('(') && trimmed.endsWith(')') ? trimmed.slice(1, -1) : trimmed;
    if (!inner) return [];
    return inner.split(',').map((item) => {
      const s = item.trim();
      if (
        (s.startsWith('"') && s.endsWith('"')) ||
        (s.startsWith("'") && s.endsWith("'"))
      ) {
        return s.slice(1, -1);
      }
      return s;
    });
  }
  return [];
}

function cloneRow<T>(val: T): T {
  return JSON.parse(JSON.stringify(val));
}

type FilterFn = (row: Row) => boolean;
type QueryOp = 'select' | 'insert' | 'update' | 'upsert' | 'delete';

class LocalQueryBuilder implements PromiseLike<any> {
  private table: string;
  private op: QueryOp = 'select';
  private selectColumns = '*';
  private selectOptions: { count?: 'exact'; head?: boolean } = {};
  private payload: any = null;
  private upsertOptions: { onConflict?: string } = {};
  private filters: FilterFn[] = [];
  private orderSpec: { column: string; ascending: boolean } | null = null;
  private limitCount: number | null = null;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';
  private returnSelectAfterMutation = false;
  private cachedPromise: Promise<any> | null = null;

  constructor(table: string) {
    this.table = table;
  }

  select(columns = '*', options?: { count?: 'exact'; head?: boolean }): this {
    if (this.op === 'select') {
      this.selectColumns = columns;
      this.selectOptions = options ?? {};
    } else {
      this.returnSelectAfterMutation = true;
      this.selectColumns = columns;
      this.selectOptions = options ?? {};
    }
    return this;
  }

  insert(payload: Row | Row[]): this {
    this.op = 'insert';
    this.payload = payload;
    return this;
  }

  update(patch: Row): this {
    this.op = 'update';
    this.payload = patch;
    return this;
  }

  upsert(payload: Row | Row[], options?: { onConflict?: string }): this {
    this.op = 'upsert';
    this.payload = payload;
    this.upsertOptions = options ?? {};
    return this;
  }

  delete(): this {
    this.op = 'delete';
    return this;
  }

  eq(column: string, value: any): this {
    this.filters.push((row) => getNestedValue(row, column) === value);
    return this;
  }

  neq(column: string, value: any): this {
    this.filters.push((row) => getNestedValue(row, column) !== value);
    return this;
  }

  lte(column: string, value: any): this {
    this.filters.push((row) => {
      const actual = getNestedValue(row, column);
      return actual !== null && actual !== undefined && actual <= value;
    });
    return this;
  }

  gte(column: string, value: any): this {
    this.filters.push((row) => {
      const actual = getNestedValue(row, column);
      return actual !== null && actual !== undefined && actual >= value;
    });
    return this;
  }

  lt(column: string, value: any): this {
    this.filters.push((row) => {
      const actual = getNestedValue(row, column);
      return actual !== null && actual !== undefined && actual < value;
    });
    return this;
  }

  gt(column: string, value: any): this {
    this.filters.push((row) => {
      const actual = getNestedValue(row, column);
      return actual !== null && actual !== undefined && actual > value;
    });
    return this;
  }

  in(column: string, values: any[]): this {
    const list = parseInValues(values);
    this.filters.push((row) => list.includes(getNestedValue(row, column)));
    return this;
  }

  is(column: string, value: any): this {
    this.filters.push((row) => {
      const actual = getNestedValue(row, column);
      if (value === null) return actual === null || actual === undefined;
      return actual === value;
    });
    return this;
  }

  not(column: string, operator: string, value: any): this {
    const op = operator.toLowerCase();
    if (op === 'is') {
      this.filters.push((row) => {
        const actual = getNestedValue(row, column);
        if (value === null) return actual !== null && actual !== undefined;
        return actual !== value;
      });
    } else if (op === 'in') {
      const list = parseInValues(value);
      this.filters.push((row) => {
        const actual = getNestedValue(row, column);
        if (actual === null || actual === undefined) return false;
        return !list.includes(actual);
      });
    } else if (op === 'eq') {
      this.filters.push((row) => getNestedValue(row, column) !== value);
    }
    return this;
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.orderSpec = {
      column,
      ascending: options?.ascending !== false,
    };
    return this;
  }

  limit(count: number): this {
    this.limitCount = count;
    return this;
  }

  single(): this {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle(): this {
    this.singleMode = 'maybeSingle';
    return this;
  }

  private matchesFilters(row: Row): boolean {
    return this.filters.every((fn) => fn(row));
  }

  private applyJoinIfNeeded(rows: Row[], db: LocalDB): Row[] {
    if (this.table !== 'reviews') return rows;
    const isInnerJoin = /\bthemes!inner\b/.test(this.selectColumns);
    const hasThemesJoin = isInnerJoin || /\bthemes\s*\(/.test(this.selectColumns);
    if (!hasThemesJoin) return rows;

    const themesById = new Map<string, Row>();
    for (const t of db.themes || []) {
      if (t.id !== undefined) themesById.set(String(t.id), t);
    }

    const joined: Row[] = [];
    for (const row of rows) {
      const theme = themesById.get(String(row.theme_id));
      if (isInnerJoin && !theme) continue;
      joined.push({
        ...row,
        themes: theme ? cloneRow(theme) : null,
      });
    }
    return joined;
  }

  private finalizeRows(rows: Row[]) {
    let result = rows.slice();

    if (this.orderSpec) {
      const { column, ascending } = this.orderSpec;
      result.sort((a, b) => {
        const av = getNestedValue(a, column);
        const bv = getNestedValue(b, column);
        if (av === bv) return 0;
        if (av === null || av === undefined) return ascending ? 1 : -1;
        if (bv === null || bv === undefined) return ascending ? -1 : 1;
        if (av < bv) return ascending ? -1 : 1;
        return ascending ? 1 : -1;
      });
    }

    const totalCount = result.length;

    if (this.limitCount !== null && this.limitCount >= 0) {
      result = result.slice(0, this.limitCount);
    }

    if (this.selectOptions.count === 'exact' && this.selectOptions.head) {
      return { data: null, count: totalCount, error: null };
    }

    if (this.singleMode === 'single' || this.singleMode === 'maybeSingle') {
      return {
        data: result.length > 0 ? cloneRow(result[0]) : null,
        error: null,
        ...(this.selectOptions.count === 'exact' ? { count: totalCount } : {}),
      };
    }

    return {
      data: cloneRow(result),
      error: null,
      ...(this.selectOptions.count === 'exact' ? { count: totalCount } : {}),
    };
  }

  private execute() {
    try {
      const db = loadDB();
      if (!Array.isArray(db[this.table])) {
        db[this.table] = [];
      }
      const tableRows = db[this.table];

      if (this.op === 'select') {
        const joined = this.applyJoinIfNeeded(tableRows, db);
        const filtered = joined.filter((r) => this.matchesFilters(r));
        return this.finalizeRows(filtered);
      }

      if (this.op === 'insert') {
        const items = Array.isArray(this.payload) ? this.payload : [this.payload];
        const inserted: Row[] = items.map((raw) => {
          const item = cloneRow(raw || {});
          if (item.id === undefined || item.id === null) {
            item.id = generateId();
          }
          if (item.created_at === undefined) {
            item.created_at = new Date().toISOString();
          }
          return item;
        });
        tableRows.push(...inserted);
        saveDB(db);
        if (this.returnSelectAfterMutation || this.singleMode !== 'none') {
          return this.finalizeRows(inserted);
        }
        return { data: cloneRow(inserted), error: null };
      }

      if (this.op === 'update') {
        const updated: Row[] = [];
        for (let i = 0; i < tableRows.length; i++) {
          if (this.matchesFilters(tableRows[i])) {
            tableRows[i] = {
              ...tableRows[i],
              ...cloneRow(this.payload || {}),
            };
            updated.push(tableRows[i]);
          }
        }
        saveDB(db);
        if (this.returnSelectAfterMutation || this.singleMode !== 'none') {
          return this.finalizeRows(updated);
        }
        return { data: cloneRow(updated), error: null };
      }

      if (this.op === 'upsert') {
        const items = Array.isArray(this.payload) ? this.payload : [this.payload];
        const upserted: Row[] = [];

        for (const raw of items) {
          const item = cloneRow(raw || {});
          const conflictKey =
            this.upsertOptions.onConflict ||
            ((this.table === 'user_preferences' || this.table === 'subscriptions') &&
            item.user_id !== undefined
              ? 'user_id'
              : 'id');

          const conflictVal = item[conflictKey];
          const existingIdx =
            conflictVal !== undefined && conflictVal !== null
              ? tableRows.findIndex((r) => r[conflictKey] === conflictVal)
              : -1;

          if (existingIdx >= 0) {
            tableRows[existingIdx] = {
              ...tableRows[existingIdx],
              ...item,
            };
            upserted.push(tableRows[existingIdx]);
          } else {
            if (item.id === undefined || item.id === null) {
              item.id =
                conflictKey === 'id' && conflictVal !== undefined ? conflictVal : generateId();
            }
            if (item.created_at === undefined) {
              item.created_at = new Date().toISOString();
            }
            tableRows.push(item);
            upserted.push(item);
          }
        }

        saveDB(db);
        if (this.returnSelectAfterMutation || this.singleMode !== 'none') {
          return this.finalizeRows(upserted);
        }
        return { data: cloneRow(upserted), error: null };
      }

      if (this.op === 'delete') {
        const kept: Row[] = [];
        const removed: Row[] = [];
        for (const row of tableRows) {
          if (this.matchesFilters(row)) {
            removed.push(row);
          } else {
            kept.push(row);
          }
        }
        db[this.table] = kept;
        saveDB(db);
        if (this.returnSelectAfterMutation || this.singleMode !== 'none') {
          return this.finalizeRows(removed);
        }
        return { data: cloneRow(removed), error: null };
      }

      return { data: null, error: null };
    } catch (err: any) {
      return {
        data: null,
        error: { message: err?.message || 'Erro no banco local.' },
      };
    }
  }

  private getPromise(): Promise<any> {
    if (!this.cachedPromise) {
      this.cachedPromise = Promise.resolve(this.execute());
    }
    return this.cachedPromise;
  }

  then<TResult1 = any, TResult2 = never>(
    onfulfilled?: ((value: any) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.getPromise().then(onfulfilled, onrejected);
  }

  catch<TResult = never>(
    onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | null
  ): Promise<any | TResult> {
    return this.getPromise().catch(onrejected);
  }

  finally(onfinally?: (() => void) | null): Promise<any> {
    return this.getPromise().finally(onfinally);
  }
}

export function exportLocalAccountData(userId: string = LOCAL_ADMIN_ID): Record<string, unknown> {
  const db = loadDB();
  const session = loadSession();
  return {
    exported_at: new Date().toISOString(),
    source: 'local_mode',
    user: session?.user
      ? {
          id: session.user.id,
          email: session.user.email,
          user_metadata: session.user.user_metadata || {},
          created_at: session.user.created_at,
        }
      : { id: userId, email: LOCAL_ADMIN_EMAIL },
    profile: (db.profiles || []).find((p) => p.id === userId) || null,
    preferences: (db.user_preferences || []).find((p) => p.user_id === userId) || null,
    subscriptions: (db.subscriptions || []).filter((s) => s.user_id === userId),
    themes: (db.themes || []).filter((t) => t.user_id === userId),
    reviews: (db.reviews || []).filter((r) => r.user_id === userId),
    theme_reviews: (db.theme_reviews || []).filter((r) => r.user_id === userId),
    user_consents: (db.user_consents || []).filter((c) => c.user_id === userId),
  };
}

export function importLocalAccountData(payload: Record<string, any>): void {
  const current = loadDB();
  const next: LocalDB = { ...current };

  const tableNames = [
    'profiles',
    'user_preferences',
    'subscriptions',
    'themes',
    'reviews',
    'theme_reviews',
    'user_consents',
  ] as const;

  // Aceita tanto formato bruto (localDb: { themes: [...] }) quanto export LGPD (profile/preferences/themes/...)
  for (const table of tableNames) {
    if (Array.isArray(payload[table])) {
      next[table] = cloneRow(payload[table]);
    }
  }

  if (!Array.isArray(payload.profiles) && payload.profile && typeof payload.profile === 'object') {
    const profileRow = cloneRow(payload.profile);
    const id = profileRow.id || LOCAL_ADMIN_ID;
    const filtered = (next.profiles || []).filter((p) => p.id !== id);
    next.profiles = [{ ...profileRow, id }, ...filtered];
  }

  if (!Array.isArray(payload.user_preferences) && payload.preferences && typeof payload.preferences === 'object') {
    const prefRow = cloneRow(payload.preferences);
    const userId = prefRow.user_id || LOCAL_ADMIN_ID;
    const filtered = (next.user_preferences || []).filter((p) => p.user_id !== userId);
    next.user_preferences = [{ ...prefRow, user_id: userId }, ...filtered];
  }

  saveDB(ensureAdminSeed(next));
}

export function clearLocalAccountData(): void {
  storage.removeItem(DB_KEY);
  storage.removeItem(SESSION_KEY);
  storage.setItem(LOGGED_OUT_KEY, 'true');
  notifyLocalDiskChange();
}

export function createLocalSupabaseClient() {
  const authListeners = new Set<AuthChangeCallback>();

  const notifyAuthListeners = (event: string, session: any) => {
    for (const cb of authListeners) {
      try {
        cb(event, session);
      } catch (e) {
        console.error('[LocalSupabase] Error in auth listener:', e);
      }
    }
  };

  const getOrCreateActiveSession = () => {
    const existing = loadSession();
    if (existing?.user) return existing;
    const session = createAdminSession();
    saveSession(session);
    return session;
  };

  // Ensure DB seed exists immediately
  loadDB();

  const auth = {
    async getSession() {
      const loggedOut = storage.getItem(LOGGED_OUT_KEY) === 'true';
      if (loggedOut) {
        return { data: { session: null }, error: null };
      }
      saveDB(loadDB());
      const session = getOrCreateActiveSession();
      return { data: { session }, error: null };
    },

    async getUser() {
      const loggedOut = storage.getItem(LOGGED_OUT_KEY) === 'true';
      if (loggedOut) {
        return { data: { user: null }, error: null };
      }
      const session = loadSession();
      return { data: { user: session?.user ?? null }, error: null };
    },

    async refreshSession() {
      const loggedOut = storage.getItem(LOGGED_OUT_KEY) === 'true';
      if (loggedOut) {
        return { data: { session: null, user: null }, error: null };
      }
      const session = getOrCreateActiveSession();
      return { data: { session, user: session.user }, error: null };
    },

    async signInWithPassword(credentials?: { email?: string; password?: string }) {
      storage.removeItem(LOGGED_OUT_KEY);
      saveDB(loadDB());
      const session = createAdminSession(credentials?.email);
      saveSession(session);
      notifyAuthListeners('SIGNED_IN', session);
      return { data: { user: session.user, session }, error: null };
    },

    async signUp(credentials?: {
      email?: string;
      password?: string;
      options?: { data?: { full_name?: string; name?: string } };
    }) {
      storage.removeItem(LOGGED_OUT_KEY);
      saveDB(loadDB());
      const fullName =
        credentials?.options?.data?.full_name || credentials?.options?.data?.name;
      const session = createAdminSession(credentials?.email, fullName);
      saveSession(session);
      notifyAuthListeners('SIGNED_IN', session);
      return { data: { user: session.user, session }, error: null };
    },

    async signInWithOAuth(_options?: any) {
      storage.removeItem(LOGGED_OUT_KEY);
      saveDB(loadDB());
      const session = createAdminSession();
      saveSession(session);
      notifyAuthListeners('SIGNED_IN', session);
      return { data: { provider: 'google', url: null, session }, error: null };
    },

    async signOut() {
      storage.setItem(LOGGED_OUT_KEY, 'true');
      saveSession(null);
      notifyAuthListeners('SIGNED_OUT', null);
      return { error: null };
    },

    async updateUser(attributes: { data?: Record<string, any> }) {
      const session = getOrCreateActiveSession();
      const updatedSession = {
        ...session,
        user: {
          ...session.user,
          user_metadata: {
            ...(session.user.user_metadata || {}),
            ...(attributes?.data || {}),
          },
          updated_at: new Date().toISOString(),
        },
      };
      saveSession(updatedSession);
      notifyAuthListeners('USER_UPDATED', updatedSession);
      return { data: { user: updatedSession.user }, error: null };
    },

    async resend(_credentials?: any) {
      return {
        data: { user: null, session: null, messageId: null },
        error: { message: 'Modo Local ativo: envio de e-mails desativado.' },
      };
    },

    async resetPasswordForEmail(_email?: string, _options?: any) {
      return {
        data: {},
        error: { message: 'Modo Local ativo: recuperação de senha por e-mail desativada.' },
      };
    },

    onAuthStateChange(callback: AuthChangeCallback) {
      authListeners.add(callback);
      return {
        data: {
          subscription: {
            unsubscribe() {
              authListeners.delete(callback);
            },
          },
        },
      };
    },
  };

  return {
    auth,
    from(table: string) {
      return new LocalQueryBuilder(table);
    },
    channel(_name: string) {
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
    async removeChannel(_channel: any) {
      return 'ok';
    },
    async rpc(fnName: string, _params?: Record<string, any>) {
      if (fnName === 'activate_free_plan') {
        const db = loadDB();
        const session = getOrCreateActiveSession();
        const userId = session.user.id;
        const now = new Date().toISOString();
        const profile = db.profiles.find((p) => p.id === userId);

        if (profile) {
          if (
            profile.subscription_status === 'active' ||
            profile.subscription_status === 'canceled_pending'
          ) {
            return {
              data: {
                success: false,
                error: 'Você já possui um plano pago ativo.',
                plan: profile.plan,
                subscription_status: profile.subscription_status,
              },
              error: null,
            };
          }
          profile.plan = 'free';
          profile.subscription_status = 'free';
          profile.is_premium = false;
          profile.updated_at = now;
          saveDB(db);
          return {
            data: {
              success: true,
              plan: 'free',
              subscription_status: 'free',
              is_premium: false,
            },
            error: null,
          };
        }
        return {
          data: { success: false, error: 'Perfil local não encontrado.' },
          error: null,
        };
      }
      return {
        data: null,
        error: {
          message: `Função local não suportada: ${fnName}`,
        },
      };
    },
    functions: {
      async invoke(_functionName: string, _options?: any) {
        return {
          data: null,
          error: {
            message: 'Modo Local Admin ativo: funções em nuvem desativadas sem Supabase.',
          },
        };
      },
    },
  };
}
