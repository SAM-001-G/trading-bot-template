import { useEffect } from 'react';
import { api_base } from '@/external/bot-skeleton';

/**
 * Opens the shared Deriv session socket on every route so OAuth callbacks,
 * balances and account data resolve on the landing page and manual trader too.
 */
const ApiBootstrap = () => {
    useEffect(() => {
        if (api_base.api?.connection?.readyState === 1) return;
        api_base.init().catch(error => console.error('[JX] Deriv session socket failed to open', error));
    }, []);

    return null;
};

export default ApiBootstrap;
