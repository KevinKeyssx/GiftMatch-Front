export interface AuthenticatedUser {
    readonly uid           : string;
    readonly email         : string;
    readonly displayName   : string;
    readonly photoURL      : string | null;
    readonly emailVerified : boolean;
    readonly isAnonymous   : boolean;
}

export interface IAuthService {
    signInWithGoogle(): Promise<AuthenticatedUser | null>;
    resolveRedirectResult(): Promise<AuthenticatedUser | null>;
    signInAnonymously(): Promise<AuthenticatedUser>;
    signOut(): Promise<void>;
    getIdToken(): Promise<string | null>;
    onAuthStateChanged( callback: ( user: AuthenticatedUser | null ) => void ): () => void;
}
