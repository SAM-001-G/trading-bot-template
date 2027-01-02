import { webcrypto } from 'crypto';
import { DerivWSAccountsService } from '@/services/derivws-accounts.service';
import { OAuthTokenExchangeService } from '@/services/oauth-token-exchange.service';
import brandConfig from '../../../../../../brand.config.json';
import {
    generateOAuthURL,
    getAuth2BaseURL,
    getDefaultServerURL,
    getDerivWSBaseURL,
    getOAuthRedirectURI,
    getSocketURL,
    isLocal,
    isProduction,
    LOCAL_DEV_DEFAULT_ENVIRONMENT,
    locationAccessor,
    resolveDerivEnvironment,
    WS_SERVERS,
} from '../config';

jest.mock('@/external/bot-skeleton', () => ({
    api_base: {
        init: jest.fn().mockResolvedValue(undefined),
    },
}));

describe('Deriv environment resolution and OAuth/WebSocket consistency', () => {
    const originalEnv = process.env;
    const originalFetch = global.fetch;

    const setWindowLocation = (url: string) => {
        const parsed = new URL(url);
        jest.spyOn(locationAccessor, 'get').mockReturnValue({
            protocol: parsed.protocol,
            host: parsed.host,
            hostname: parsed.hostname,
        });
    };

    beforeAll(() => {
        if (!globalThis.crypto?.subtle) {
            Object.defineProperty(globalThis, 'crypto', {
                configurable: true,
                value: webcrypto,
            });
        }
    });

    beforeEach(() => {
        jest.restoreAllMocks();
        process.env = { ...originalEnv };
        delete process.env.APP_ENV;
        process.env.CLIENT_ID = 'test-client-id';
        delete process.env.APP_ID;
        sessionStorage.clear();
        localStorage.clear();
        DerivWSAccountsService.clearCache();
        global.fetch = jest.fn();
        jest.spyOn(console, 'error').mockImplementation(() => {});
        jest.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
        process.env = originalEnv;
        global.fetch = originalFetch;
        jest.restoreAllMocks();
    });

    describe('1. Explicit production selection (APP_ENV=production)', () => {
        it('selects production even on an unknown or staging hostname', async () => {
            process.env.APP_ENV = 'production';
            setWindowLocation('https://trading-bot-template.pages.dev/');

            expect(resolveDerivEnvironment()).toBe('production');
            expect(isProduction()).toBe(true);
            expect(getAuth2BaseURL()).toBe(brandConfig.platform.auth2_url.production);
            expect(getDerivWSBaseURL()).toBe(brandConfig.platform.derivws.url.production);
            expect(getDefaultServerURL()).toBe(WS_SERVERS.PRODUCTION);
            await expect(getSocketURL()).resolves.toBe(WS_SERVERS.PRODUCTION);

            const oauthUrl = await generateOAuthURL();
            expect(oauthUrl).toContain(`${brandConfig.platform.auth2_url.production}auth?`);
            expect(oauthUrl).not.toContain('staging-auth.deriv.com');
        });

        it('overrides a recognized staging hostname when APP_ENV=production', () => {
            process.env.APP_ENV = 'production';
            setWindowLocation(`https://${brandConfig.platform.hostname.staging.com}/`);

            expect(resolveDerivEnvironment()).toBe('production');
            expect(getAuth2BaseURL()).toBe(brandConfig.platform.auth2_url.production);
            expect(getDerivWSBaseURL()).toBe(brandConfig.platform.derivws.url.production);
        });
    });

    describe('2. Explicit staging selection (APP_ENV=staging)', () => {
        it('selects staging even on a recognized production hostname', async () => {
            process.env.APP_ENV = 'staging';
            setWindowLocation(`https://${brandConfig.platform.hostname.production.com}/`);

            expect(resolveDerivEnvironment()).toBe('staging');
            expect(isProduction()).toBe(false);
            expect(getAuth2BaseURL()).toBe(brandConfig.platform.auth2_url.staging);
            expect(getDerivWSBaseURL()).toBe(brandConfig.platform.derivws.url.staging);
            expect(getDefaultServerURL()).toBe(WS_SERVERS.STAGING);
            await expect(getSocketURL()).resolves.toBe(WS_SERVERS.STAGING);

            const oauthUrl = await generateOAuthURL();
            expect(oauthUrl).toContain(`${brandConfig.platform.auth2_url.staging}auth?`);
        });
    });

    describe('3. Recognized production hostname', () => {
        it('selects production when APP_ENV is not set', async () => {
            setWindowLocation(`https://${brandConfig.platform.hostname.production.com}/`);

            expect(resolveDerivEnvironment()).toBe('production');
            expect(isProduction()).toBe(true);
            expect(getAuth2BaseURL()).toBe(brandConfig.platform.auth2_url.production);
            expect(getDerivWSBaseURL()).toBe(brandConfig.platform.derivws.url.production);
            expect(getDefaultServerURL()).toBe(WS_SERVERS.PRODUCTION);
            await expect(getSocketURL()).resolves.toBe(WS_SERVERS.PRODUCTION);

            const oauthUrl = await generateOAuthURL();
            expect(oauthUrl).toContain(`${brandConfig.platform.auth2_url.production}auth?`);
        });
    });

    describe('4. Recognized staging hostname', () => {
        it('selects staging when APP_ENV is not set', async () => {
            setWindowLocation(`https://${brandConfig.platform.hostname.staging.com}/`);

            expect(resolveDerivEnvironment()).toBe('staging');
            expect(isProduction()).toBe(false);
            expect(getAuth2BaseURL()).toBe(brandConfig.platform.auth2_url.staging);
            expect(getDerivWSBaseURL()).toBe(brandConfig.platform.derivws.url.staging);
            expect(getDefaultServerURL()).toBe(WS_SERVERS.STAGING);
            await expect(getSocketURL()).resolves.toBe(WS_SERVERS.STAGING);

            const oauthUrl = await generateOAuthURL();
            expect(oauthUrl).toContain(`${brandConfig.platform.auth2_url.staging}auth?`);
        });
    });

    describe('5. Local development', () => {
        it('uses the explicit documented default (staging) on localhost when APP_ENV is unset', async () => {
            setWindowLocation('https://localhost:8443/');

            expect(isLocal()).toBe(true);
            expect(LOCAL_DEV_DEFAULT_ENVIRONMENT).toBe('staging');
            expect(resolveDerivEnvironment()).toBe(LOCAL_DEV_DEFAULT_ENVIRONMENT);
            expect(isProduction()).toBe(false);
            expect(getAuth2BaseURL()).toBe(brandConfig.platform.auth2_url.staging);
            expect(getDerivWSBaseURL()).toBe(brandConfig.platform.derivws.url.staging);
            await expect(getSocketURL()).resolves.toBe(WS_SERVERS.STAGING);
        });

        it('uses the explicit documented default on 127.0.0.1 when APP_ENV is unset', () => {
            setWindowLocation('http://127.0.0.1:8443/');

            expect(isLocal()).toBe(true);
            expect(resolveDerivEnvironment()).toBe(LOCAL_DEV_DEFAULT_ENVIRONMENT);
        });
    });

    describe('6. Unknown public hostname', () => {
        it('fails safely with a clear diagnostic and never silently routes to staging', async () => {
            setWindowLocation('https://trading-bot-template.pages.dev/');

            expect(() => resolveDerivEnvironment()).toThrow(
                /unrecognized hostname "trading-bot-template\.pages\.dev"/i
            );
            expect(() => getAuth2BaseURL()).toThrow(/APP_ENV/);
            expect(() => getDerivWSBaseURL()).toThrow(/APP_ENV/);
            expect(() => getDefaultServerURL()).toThrow(/APP_ENV/);
            expect(isProduction()).toBe(false);

            // OAuth initiation must fail safely without returning staging-auth.deriv.com
            const oauthUrl = await generateOAuthURL();
            expect(oauthUrl).toBe('');

            // WebSocket URL resolution must fail safely without returning staging WS
            await expect(getSocketURL()).rejects.toThrow(/APP_ENV/);

            // Token exchange must not call staging OAuth endpoint
            sessionStorage.setItem('oauth_code_verifier', 'test-verifier');
            sessionStorage.setItem('oauth_code_verifier_timestamp', Date.now().toString());
            const tokenResult = await OAuthTokenExchangeService.exchangeCodeForToken('auth-code');
            expect(tokenResult.error).toBeDefined();
            expect(tokenResult.error_description).toMatch(/APP_ENV/i);
            expect(global.fetch).not.toHaveBeenCalled();

            // DerivWS accounts service must not call staging DerivWS endpoint
            await expect(DerivWSAccountsService.fetchAccountsList('access-token')).rejects.toThrow(/APP_ENV/);
            expect(global.fetch).not.toHaveBeenCalled();
        });
    });

    describe('7. OAuth and WebSocket environment consistency', () => {
        it('uses consistent production endpoints, redirect_uri, PKCE, and state across OAuth and DerivWS', async () => {
            process.env.APP_ENV = 'production';
            setWindowLocation('https://custom-prod.example.com:8443/dashboard');

            const oauthUrl = await generateOAuthURL();
            const parsedOAuth = new URL(oauthUrl);

            expect(`${parsedOAuth.origin}${parsedOAuth.pathname}`).toBe(
                `${brandConfig.platform.auth2_url.production}auth`
            );
            expect(parsedOAuth.searchParams.get('client_id')).toBe('test-client-id');
            expect(parsedOAuth.searchParams.get('redirect_uri')).toBe('https://custom-prod.example.com:8443');
            expect(getOAuthRedirectURI()).toBe('https://custom-prod.example.com:8443');
            expect(parsedOAuth.searchParams.get('code_challenge_method')).toBe('S256');
            expect(parsedOAuth.searchParams.get('code_challenge')).toBeTruthy();
            expect(parsedOAuth.searchParams.get('state')).toBeTruthy();
            expect(sessionStorage.getItem('oauth_code_verifier')).toBeTruthy();
            expect(sessionStorage.getItem('oauth_csrf_token')).toBe(parsedOAuth.searchParams.get('state'));

            const fetchMock = global.fetch as jest.Mock;
            fetchMock
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({
                        access_token: 'mock-access-token',
                        token_type: 'bearer',
                        expires_in: 3600,
                    }),
                })
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({
                        data: [
                            {
                                account_id: 'CR12345',
                                balance: '1000',
                                currency: 'USD',
                                group: 'real',
                                status: 'active',
                                account_type: 'real',
                            },
                        ],
                    }),
                });

            const tokenResult = await OAuthTokenExchangeService.exchangeCodeForToken('auth-code');
            expect(tokenResult.access_token).toBe('mock-access-token');

            expect(fetchMock).toHaveBeenNthCalledWith(
                1,
                `${brandConfig.platform.auth2_url.production}token`,
                expect.objectContaining({
                    method: 'POST',
                })
            );
            expect(fetchMock).toHaveBeenNthCalledWith(
                2,
                `${brandConfig.platform.derivws.url.production}${brandConfig.platform.derivws.directories.options}accounts`,
                expect.objectContaining({
                    method: 'GET',
                })
            );
            expect(getDefaultServerURL()).toBe(WS_SERVERS.PRODUCTION);
        });
    });

    describe('8. Invalid APP_ENV values', () => {
        it.each(['invalid', 'prod', 'development', 'qa'])('rejects invalid APP_ENV="%s" safely', async invalidEnv => {
            process.env.APP_ENV = invalidEnv;
            setWindowLocation(`https://${brandConfig.platform.hostname.production.com}/`);

            expect(() => resolveDerivEnvironment()).toThrow(/Invalid APP_ENV value/i);
            expect(() => getAuth2BaseURL()).toThrow(/Invalid APP_ENV value/i);
            expect(() => getDerivWSBaseURL()).toThrow(/Invalid APP_ENV value/i);
            expect(() => getDefaultServerURL()).toThrow(/Invalid APP_ENV value/i);
            expect(isProduction()).toBe(false);

            const oauthUrl = await generateOAuthURL();
            expect(oauthUrl).toBe('');
            await expect(getSocketURL()).rejects.toThrow(/Invalid APP_ENV value/i);
            expect(global.fetch).not.toHaveBeenCalled();
        });
    });
});
