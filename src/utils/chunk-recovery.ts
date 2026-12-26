const RELOAD_STAMP_KEY = 'jx-chunk-reload-at';
const RELOAD_COOLDOWN_MS = 15_000;
const CHUNK_FILE_PATTERN = /\/static\/js\/|\.(?:m?js|css)(\?|$)/;

const CHUNK_ERROR_PATTERN =
    /ChunkLoadError|Loading chunk [\w-]+ failed|Loading CSS chunk [\w-]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;

export const isChunkLoadError = (error: unknown): boolean => {
    if (!error) return false;
    if (typeof error === 'object' && (error as { name?: string }).name === 'ChunkLoadError') return true;
    const message = error instanceof Error ? error.message : String(error);
    return CHUNK_ERROR_PATTERN.test(message);
};

/**
 * Builds give every chunk a new file name. A tab loaded from an older build then fails to fetch its
 * lazy chunks; reloading once fetches the current build. Never reloads twice in quick succession.
 */
export const recoverFromChunkError = (error: unknown): boolean => {
    if (!isChunkLoadError(error)) return false;
    try {
        const last_reload = Number(sessionStorage.getItem(RELOAD_STAMP_KEY) ?? 0);
        if (Date.now() - last_reload < RELOAD_COOLDOWN_MS) return false;
        sessionStorage.setItem(RELOAD_STAMP_KEY, String(Date.now()));
    } catch {
        return false;
    }
    window.location.reload();
    return true;
};

let listeners_installed = false;

/** Catches chunk failures that escape React (route chunks, dynamic imports, script tags). */
export const installChunkErrorRecovery = () => {
    if (listeners_installed || typeof window === 'undefined') return;
    listeners_installed = true;

    window.addEventListener('unhandledrejection', event => {
        recoverFromChunkError(event.reason);
    });

    window.addEventListener('error', event => {
        const target = event.target;
        if (target instanceof HTMLScriptElement) {
            if (CHUNK_FILE_PATTERN.test(target.src)) {
                recoverFromChunkError(new Error(`Loading chunk failed: ${target.src}`));
            }
            return;
        }
        recoverFromChunkError(event.error ?? event.message);
    });
};
