export type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'sobre-secreto-theme';

class ThemeStore {
  public mode = $state<ThemeMode>('light');
  private initialized = false;

  public get isDark(): boolean {
    return this.mode === 'dark';
  }

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        this.mode = saved;
      } else {
        this.mode = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      }
    } catch {
      this.mode = 'light';
    }

    this.applyDomClass();
  }

  public toggle(): void {
    this.mode = this.mode === 'dark' ? 'light' : 'dark';
    this.applyDomClass();
    this.persist();
  }

  public setMode(next: ThemeMode): void {
    this.mode = next;
    this.applyDomClass();
    this.persist();
  }

  private applyDomClass(): void {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', this.mode === 'dark');
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, this.mode);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}

export const themeStore = new ThemeStore();
