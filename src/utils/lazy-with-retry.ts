import { ComponentType, LazyExoticComponent, lazy } from 'react';
import { recoverFromChunkError } from './chunk-recovery';

/**
 * React.lazy for route and feature chunks: if the chunk is missing because the page was loaded from
 * an older build, the browser reloads once; until then Suspense keeps showing its fallback.
 */
export const lazyWithRetry = <T extends ComponentType<any>>(
    importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> =>
    lazy(async () => {
        try {
            return await importer();
        } catch (error) {
            if (recoverFromChunkError(error)) return new Promise<{ default: T }>(() => {});
            throw error;
        }
    });
