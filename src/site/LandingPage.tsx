import { CSSProperties, useMemo } from 'react';
import { Link } from 'react-router-dom';
import HeroLivePanel from './landing/HeroLivePanel';
import TickerTape from './landing/TickerTape';
import ToolDeck from './landing/ToolDeck';
import SiteFooter from './SiteFooter';
import SiteHeader from './SiteHeader';
import {
    HERO_SYMBOL,
    PUBLIC_WS_URL,
    TAPE_SYMBOLS,
    useDerivFeed,
    useLiveTicks,
    useTickHistory,
} from './market';
import './landing.scss';

const tape_symbols = TAPE_SYMBOLS.map(item => item.symbol);
const hero_label = TAPE_SYMBOLS.find(item => item.symbol === HERO_SYMBOL)?.label ?? 'Volatility 100';

const rise = (delay: string) => ({ '--d': delay }) as CSSProperties;

const LandingPage = () => {
    const { feed, connected } = useDerivFeed(PUBLIC_WS_URL);
    const quotes = useLiveTicks(feed, connected, tape_symbols);
    const history = useTickHistory(feed, connected, HERO_SYMBOL, 80);
    const live_quote = quotes[HERO_SYMBOL];

    const prices = useMemo(() => {
        if (!history.length) return [];
        if (live_quote && live_quote.quote !== history[history.length - 1]) {
            return [...history.slice(-79), live_quote.quote];
        }
        return history;
    }, [history, live_quote]);

    return (
        <div className='jx-landing'>
            <SiteHeader />

            <main className='jx-landing__main'>
                <section className='jx-hero'>
                    <div className='jx-hero__inner'>
                        <div className='jx-hero__copy'>
                            <p className='jx-hero__eyebrow jx-rise' style={rise('0.05s')}>
                                <span className={connected ? 'jx-pulse-dot' : 'jx-pulse-dot is-offline'} />
                                Deriv official API · live
                            </p>

                            <h1 className='jx-hero__title'>
                                <span className='jx-rise' style={rise('0.12s')}>
                                    Trade.
                                </span>
                                <span className='jx-rise' style={rise('0.2s')}>
                                    Automate.
                                </span>
                                <span className='jx-hero__title-lime jx-rise' style={rise('0.28s')}>
                                    Grow.
                                </span>
                            </h1>

                            <p className='jx-hero__sub jx-rise' style={rise('0.36s')}>
                                Live charts, manual trading and no-code bots, all on Deriv&apos;s official feed.
                            </p>

                            <div className='jx-hero__actions jx-rise' style={rise('0.44s')}>
                                <Link to='/trade' className='jx-btn jx-btn--lime jx-btn--lg'>
                                    Open Manual Trader
                                    <svg width='18' height='18' viewBox='0 0 24 24' fill='none' aria-hidden='true'>
                                        <path
                                            d='M5 12h14M13 6l6 6-6 6'
                                            stroke='currentColor'
                                            strokeWidth='2'
                                            strokeLinecap='round'
                                            strokeLinejoin='round'
                                        />
                                    </svg>
                                </Link>
                                <Link to='/app#chart' className='jx-btn jx-btn--ghost jx-btn--lg'>
                                    Live charts
                                </Link>
                            </div>
                        </div>

                        <div className='jx-hero__panel jx-rise' style={rise('0.2s')}>
                            <HeroLivePanel
                                label={hero_label}
                                symbol={HERO_SYMBOL}
                                quote={live_quote}
                                prices={prices}
                                connected={connected}
                            />
                        </div>
                    </div>
                </section>

                <TickerTape quotes={quotes} connected={connected} />

                <ToolDeck />
            </main>

            <SiteFooter />
        </div>
    );
};

export default LandingPage;
