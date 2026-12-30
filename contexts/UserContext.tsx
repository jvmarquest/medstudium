import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../supabase';
import { Session } from '@supabase/supabase-js';
import { isUserPremium } from '../lib/premiumUtils';
import { clearStudyDataOnLogout, hydrateStudyDataFromCloud } from '../lib/cloudStudySync';
import { recordUserConsent } from '../lib/lgpd';

export interface UserProfile {
    nome?: string;
    sexo?: string | null;
    data_prova?: string;
    dias_disponiveis_semana?: number;
    especialidades?: string[];
    prioridades_por_especialidade?: Record<string, string>;
    onboarding_completed?: boolean;
    plan?: 'free' | 'monthly' | 'lifetime';
    subscription_status?: string;
    is_premium?: boolean;
    trial_expires_at?: string | null;
    trial_started_at?: string | null;
    current_period_end?: string | null;
}

interface Subscription {
    status: string;
    plan: string;
    expires_at: string | null;
}

interface UserContextData {
    profile: UserProfile | null;
    loading: boolean;
    profileError: string | null;
    refreshProfile: () => Promise<void>;
    session: Session | null;
    dataVersion: number;
    refreshUserData: () => Promise<void>;
    subscription: Subscription | null;
    isPremium: boolean;
    trialExpiresAt: string | null;
}

const UserContext = createContext<UserContextData>({
    profile: null,
    loading: true,
    profileError: null,
    refreshProfile: async () => { },
    session: null,
    dataVersion: 0,
    refreshUserData: async () => { },
    subscription: null,
    isPremium: false,
    trialExpiresAt: null,
});

const parseSpecialties = (raw: unknown): string[] => {
    if (Array.isArray(raw)) {
        return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    }
    if (typeof raw === 'string') {
        try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
            }
        } catch {
            return [];
        }
    }
    return [];
};

export const UserProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [subscription, setSubscription] = useState<Subscription | null>(null);
    const [loading, setLoading] = useState(true);
    const [profileError, setProfileError] = useState<string | null>(null);
    const [trialExpiresAt, setTrialExpiresAt] = useState<string | null>(null);
    const [dataVersion, setDataVersion] = useState(0);
    const lastFocusRefreshRef = useRef<number>(0);
    const consentCheckedUserRef = useRef<string | null>(null);
    const hydratedUserRef = useRef<string | null>(null);
    const fetchSeqRef = useRef<number>(0);

    const isPremium = React.useMemo(() => {
        return isUserPremium(profile);
    }, [profile]);

    const ensureConsentRecorded = useCallback(async (currentSession: Session) => {
        const userId = currentSession.user.id;
        if (consentCheckedUserRef.current === userId) return;
        consentCheckedUserRef.current = userId;

        try {
            const { data: existingConsent, error: consentError } = await supabase
                .from('user_consents')
                .select('id')
                .eq('user_id', userId)
                .eq('accepted', true)
                .limit(1)
                .maybeSingle();

            if (consentError) {
                consentCheckedUserRef.current = null;
                if (import.meta.env.DEV) {
                    console.warn('[UserContext] Failed to verify consent:', consentError.message);
                }
                return;
            }

            if (existingConsent) return;

            const meta = currentSession.user.user_metadata || {};
            const appMeta = currentSession.user.app_metadata || {};
            const provider = typeof appMeta.provider === 'string' ? appMeta.provider.toLowerCase() : '';
            const providers = Array.isArray(appMeta.providers)
                ? appMeta.providers.map((p: unknown) => String(p).toLowerCase())
                : [];
            const isOAuth =
                provider === 'google' ||
                (provider !== '' && provider !== 'email') ||
                providers.some((p: string) => p !== '' && p !== 'email');
            const hasTermsAcceptedAt = Boolean(meta.terms_accepted_at);

            if (hasTermsAcceptedAt || isOAuth) {
                await recordUserConsent({ source: isOAuth && !hasTermsAcceptedAt ? 'oauth' : 'signup' });
            }
        } catch (err) {
            consentCheckedUserRef.current = null;
            if (import.meta.env.DEV) {
                console.warn('[UserContext] Background consent check error:', err);
            }
        }
    }, []);

    const fetchProfile = useCallback(async (
        currentSession: Session | null,
        options?: { forceHydrate?: boolean }
    ) => {
        const seq = ++fetchSeqRef.current;

        if (!currentSession?.user) {
            consentCheckedUserRef.current = null;
            hydratedUserRef.current = null;
            clearStudyDataOnLogout();
            setProfile(null);
            setSubscription(null);
            setTrialExpiresAt(null);
            setProfileError(null);
            setLoading(false);
            return;
        }

        const userId = currentSession.user.id;
        const switchedUser = hydratedUserRef.current !== null && hydratedUserRef.current !== userId;
        const shouldHydrate = options?.forceHydrate === true || hydratedUserRef.current !== userId;

        if (switchedUser) {
            consentCheckedUserRef.current = null;
            setProfile(null);
            setSubscription(null);
            setTrialExpiresAt(null);
        }

        try {
            setProfileError(null);

            // 1. Fetch Core Profile
            let { data: coreProfile, error: coreError } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .maybeSingle() as any;

            if (seq !== fetchSeqRef.current) return;

            if (coreError) {
                if (import.meta.env.DEV) {
                    console.warn('[UserContext] Error fetching profile:', coreError.message);
                }
                setProfileError('Não foi possível carregar seu perfil.');
                setLoading(false);
                return;
            }

            // 2. Auto-create Profile if missing
            if (!coreProfile) {
                const { data: newProfile, error: createError } = await supabase
                    .from('profiles')
                    .insert({
                        id: userId,
                        onboarding_completed: false,
                    })
                    .select('trial_expires_at, onboarding_completed, plan, subscription_status, is_premium, current_period_end, trial_started_at')
                    .single();

                if (seq !== fetchSeqRef.current) return;

                if (createError) {
                    const { error: authError } = await supabase.auth.getUser();
                    if (seq !== fetchSeqRef.current) return;
                    if (authError) {
                        await supabase.auth.signOut();
                        clearStudyDataOnLogout();
                        setSession(null);
                        setProfile(null);
                        setSubscription(null);
                        setTrialExpiresAt(null);
                        setProfileError(null);
                        setLoading(false);
                        return;
                    }
                    if (import.meta.env.DEV) {
                        console.error('[UserContext] Failed to create profile:', createError.message);
                    }
                    setProfileError('Não foi possível carregar seu perfil.');
                    setLoading(false);
                    return;
                }

                coreProfile = newProfile;
            }

            // 3. Update State from Core Profile
            setTrialExpiresAt(coreProfile?.trial_expires_at || null);
            const isOnboardingCompleted = coreProfile?.onboarding_completed === true;

            // 4. Fetch User Preferences
            const { data, error: prefsError } = await supabase
                .from('user_preferences')
                .select('*')
                .eq('user_id', userId)
                .maybeSingle();

            if (seq !== fetchSeqRef.current) return;

            if (prefsError && import.meta.env.DEV) {
                console.warn('[UserContext] Error fetching user_preferences:', prefsError.message);
            }

            if (data) {
                const parsedSpecialties = parseSpecialties(data.especialidades);
                let parsedDate = data.data_prova;
                if (typeof parsedDate === 'string' && parsedDate.includes('T')) {
                    parsedDate = parsedDate.split('T')[0];
                }

                const finalProfile: UserProfile = {
                    ...data,
                    especialidades: parsedSpecialties,
                    data_prova: parsedDate,
                    onboarding_completed: isOnboardingCompleted || data.onboarding_completed === true,
                    plan: (coreProfile?.plan || 'free') as UserProfile['plan'],
                    subscription_status: coreProfile?.subscription_status || 'free',
                    is_premium: coreProfile?.is_premium || false,
                    current_period_end: coreProfile?.current_period_end ?? null,
                    trial_expires_at: coreProfile?.trial_expires_at ?? null,
                    trial_started_at: coreProfile?.trial_started_at ?? null,
                };

                const metaName = currentSession.user.user_metadata?.full_name || currentSession.user.user_metadata?.name;
                if (!finalProfile.nome && typeof metaName === 'string' && metaName.trim()) {
                    const { error: syncErr } = await supabase
                        .from('user_preferences')
                        .update({ nome: metaName.trim() })
                        .eq('user_id', userId);
                    if (syncErr && import.meta.env.DEV) {
                        console.warn('[UserContext] Failed to sync name:', syncErr.message);
                    }
                    if (seq !== fetchSeqRef.current) return;
                    setProfile({ ...finalProfile, nome: metaName.trim() });
                } else {
                    setProfile(finalProfile);
                }
            } else {
                const defaultProfile: UserProfile = {
                    onboarding_completed: isOnboardingCompleted,
                    plan: (coreProfile?.plan || 'free') as UserProfile['plan'],
                    subscription_status: coreProfile?.subscription_status || 'free',
                    is_premium: coreProfile?.is_premium || false,
                    trial_expires_at: coreProfile?.trial_expires_at ?? null,
                    trial_started_at: coreProfile?.trial_started_at ?? null,
                    current_period_end: coreProfile?.current_period_end ?? null,
                };

                const metaName = currentSession.user.user_metadata?.full_name || currentSession.user.user_metadata?.name;
                if (typeof metaName === 'string' && metaName.trim()) {
                    const { error: upsertErr } = await supabase
                        .from('user_preferences')
                        .upsert({ user_id: userId, nome: metaName.trim() });
                    if (upsertErr && import.meta.env.DEV) {
                        console.warn('[UserContext] Failed to upsert default name:', upsertErr.message);
                    }
                    defaultProfile.nome = metaName.trim();
                }
                if (seq !== fetchSeqRef.current) return;
                setProfile(defaultProfile);
            }

            // 5. Fetch Subscription
            const { data: subData, error: subError } = await supabase
                .from('subscriptions')
                .select('status, plan, expires_at')
                .eq('user_id', userId)
                .maybeSingle();

            if (seq !== fetchSeqRef.current) return;

            if (subError && import.meta.env.DEV) {
                console.warn('[UserContext] Error fetching subscription:', subError.message);
            }
            setSubscription(subData || null);

            // 6. Hydrate cloud study stores (exam strategy, mock exams, focus sessions)
            if (shouldHydrate) {
                await hydrateStudyDataFromCloud(userId, { force: options?.forceHydrate === true });
                if (seq !== fetchSeqRef.current) return;
                hydratedUserRef.current = userId;
                setDataVersion(prev => prev + 1);
            }

            // 7. Check LGPD consent idempotently once per user session in background
            void ensureConsentRecorded(currentSession);
        } catch (err) {
            if (seq !== fetchSeqRef.current) return;
            if (import.meta.env.DEV) {
                console.error('[UserContext] Error fetching data:', err);
            }
            setProfileError('Erro ao sincronizar dados da conta.');
        } finally {
            if (seq === fetchSeqRef.current) {
                setLoading(false);
            }
        }
    }, [ensureConsentRecorded]);

    const refreshUserData = useCallback(async () => {
        setLoading(true);
        try {
            const { data: { session: currentSession } } = await supabase.auth.getSession();
            if (currentSession) {
                await fetchProfile(currentSession, { forceHydrate: true });
            } else {
                await fetchProfile(null);
            }
        } catch (e) {
            if (import.meta.env.DEV) {
                console.error('[UserContext] refreshUserData error:', e);
            }
            setLoading(false);
        }
    }, [fetchProfile]);

    const refreshProfile = useCallback(async () => {
        await refreshUserData();
    }, [refreshUserData]);

    useEffect(() => {
        let mounted = true;
        supabase.auth.getSession().then(({ data: { session: initSession } }) => {
            if (!mounted) return;
            setSession(initSession);
            fetchProfile(initSession);
        });

        const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
            if (!mounted) return;
            setSession(nextSession);
            fetchProfile(nextSession);
        });

        return () => {
            mounted = false;
            authSub.unsubscribe();
        };
    }, [fetchProfile]);

    useEffect(() => {
        const userId = session?.user?.id;
        if (!userId || !session) return;

        const channel = supabase
            .channel(`public:profiles:${userId}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'profiles',
                    filter: `id=eq.${userId}`,
                },
                () => {
                    fetchProfile(session);
                }
            )
            .subscribe();

        const handleFocus = () => {
            if (document.visibilityState && document.visibilityState !== 'visible') return;
            const now = Date.now();
            // Throttle de 30s para evitar tempestade de requisições ao alternar abas
            if (now - lastFocusRefreshRef.current < 30000) return;
            lastFocusRefreshRef.current = now;
            fetchProfile(session);
        };

        window.addEventListener('visibilitychange', handleFocus);
        window.addEventListener('focus', handleFocus);

        return () => {
            supabase.removeChannel(channel);
            window.removeEventListener('visibilitychange', handleFocus);
            window.removeEventListener('focus', handleFocus);
        };
    }, [fetchProfile, session]);

    return (
        <UserContext.Provider value={{
            profile,
            loading,
            profileError,
            refreshProfile,
            session,
            dataVersion,
            refreshUserData,
            subscription,
            isPremium,
            trialExpiresAt,
        }}>
            {children}
        </UserContext.Provider>
    );
};

export const useUser = () => useContext(UserContext);
