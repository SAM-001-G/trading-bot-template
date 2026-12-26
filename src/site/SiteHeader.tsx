import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import clsx from 'clsx';
import { observer } from 'mobx-react-lite';
import brandConfig from '@/../brand.config.json';
import { generateOAuthURL } from '@/components/shared';
import { useApiBase } from '@/hooks/useApiBase';
import { useLogout } from '@/hooks/useLogout';
import { useStore } from '@/hooks/useStore';
import { formatMoney } from './market';
import { SITE_NAV, SiteNavItem } from './nav';
import './site-header.scss';

/** Higher score = more specific match. Zero means the item does not match the current route. */
const matchScore = (item: SiteNavItem, pathname: string, search: string, hash: string) => {
    const [pathWithQuery, itemHash] = item.to.split('#');
    const [itemPath, itemQuery] = pathWithQuery.split('?');
    if (pathname !== itemPath) return 0;

    const itemType = new URLSearchParams(itemQuery ?? '').get('type');
    const currentType = new URLSearchParams(search).get('type');
    if (itemType !== null) return itemType === currentType ? 3 : 0;
    if (currentType) return 0;

    if (itemHash) return hash === `#${itemHash}` ? 2 : 0;
    return hash ? 0 : 1;
};

const SiteHeader = observer(() => {
    const location = useLocation();
    const { isAuthorized, activeLoginid, authData } = useApiBase();
    const store = useStore();
    const client = store?.client;
    const handleLogout = useLogout();
    const [menu_open, setMenuOpen] = useState(false);
    const [redirecting, setRedirecting] = useState(false);

    useEffect(() => {
        setMenuOpen(false);
    }, [location.pathname, location.search, location.hash]);

    // One item is highlighted: the most specific match wins, later items break ties
    // (so "Dashboard" beats the shared "Bot" link on the dashboard tab).
    let active_label: string | null = null;
    let active_score = 0;
    SITE_NAV.forEach(item => {
        const score = matchScore(item, location.pathname, location.search, location.hash);
        if (score > 0 && score >= active_score) {
            active_label = item.label;
            active_score = score;
        }
    });

    const handleLogin = async () => {
        setRedirecting(true);
        try {
            const oauthUrl = await generateOAuthURL();
            if (oauthUrl) {
                window.location.replace(oauthUrl);
                return;
            }
            console.error('[JX] OAuth URL could not be generated');
        } finally {
            setRedirecting(false);
        }
    };

    const handleSignOut = async () => {
        await handleLogout();
        window.location.assign('/');
    };

    const is_demo = activeLoginid?.startsWith('VRT') || activeLoginid?.startsWith('VRTC');
    const balance = client?.balance ?? authData?.balance;

    return (
        <header className='jx-header'>
            <div className='jx-header__inner'>
                <Link to='/' className='jx-header__brand' aria-label={`${brandConfig.brand_name} home`}>
                    <img
                        src='/brand/jx-wordmark-alpha.png'
                        alt={brandConfig.brand_name}
                        className='jx-header__wordmark'
                        width={150}
                        height={27}
                    />
                </Link>

                <nav className='jx-header__nav' aria-label='Primary'>
                    {SITE_NAV.map(item => {
                        const active = item.label === active_label;
                        return (
                            <Link
                                key={item.label}
                                to={item.to}
                                className={clsx('jx-header__link', { 'is-active': active })}
                                aria-current={active ? 'page' : undefined}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className='jx-header__account'>
                    {isAuthorized ? (
                        <>
                            <span className='jx-header__balance' title={activeLoginid}>
                                <span className={clsx('jx-dot', is_demo ? 'jx-dot--demo' : 'jx-dot--live')} />
                                <span className='jx-header__account-id'>{activeLoginid}</span>
                                <span className='jx-header__balance-value'>
                                    {formatMoney(balance, client?.currency ?? 'USD')}
                                </span>
                            </span>
                            <button type='button' className='jx-btn jx-btn--ghost jx-btn--sm' onClick={handleSignOut}>
                                Log out
                            </button>
                        </>
                    ) : (
                        <button
                            type='button'
                            className='jx-btn jx-btn--lime jx-btn--sm'
                            onClick={handleLogin}
                            disabled={redirecting}
                        >
                            {redirecting ? 'Connecting…' : 'Log in with Deriv'}
                        </button>
                    )}
                </div>

                <button
                    type='button'
                    className='jx-header__toggle'
                    aria-expanded={menu_open}
                    aria-controls='jx-mobile-nav'
                    aria-label={menu_open ? 'Close menu' : 'Open menu'}
                    onClick={() => setMenuOpen(open => !open)}
                >
                    <span className={clsx('jx-burger', { 'is-open': menu_open })}>
                        <span />
                        <span />
                    </span>
                </button>
            </div>

            <nav
                id='jx-mobile-nav'
                className={clsx('jx-header__mobile-nav', { 'is-open': menu_open })}
                aria-label='Primary mobile'
            >
                {SITE_NAV.map(item => {
                    const active = item.label === active_label;
                    return (
                        <Link
                            key={item.label}
                            to={item.to}
                            className={clsx('jx-header__mobile-link', { 'is-active': active })}
                            aria-current={active ? 'page' : undefined}
                        >
                            {item.label}
                        </Link>
                    );
                })}
            </nav>
        </header>
    );
});

export default SiteHeader;
