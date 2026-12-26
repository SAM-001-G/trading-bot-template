import clsx from 'clsx';
import { formatQuote, TickQuote } from '../market';
import Sparkline from '../Sparkline';

type HeroLivePanelProps = {
    label: string;
    symbol: string;
    quote?: TickQuote;
    prices: number[];
    connected: boolean;
};

const HeroLivePanel = ({ label, symbol, quote, prices, connected }: HeroLivePanelProps) => {
    const delta = quote && quote.previous !== undefined ? quote.quote - quote.previous : 0;
    const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';

    return (
        <article className='jx-live-panel' aria-label={`${label} live price`}>
            <header className='jx-live-panel__head'>
                <span className='jx-live-panel__symbol'>
                    <span className={clsx('jx-pulse-dot', { 'is-offline': !connected })} />
                    {label}
                </span>
                <span className='jx-live-panel__source'>DERIV · LIVE FEED</span>
            </header>

            <div className='jx-live-panel__price-row'>
                <span className='jx-live-panel__price'>{formatQuote(quote?.quote)}</span>
                <span className={clsx('jx-live-panel__delta', `is-${direction}`)}>
                    {direction === 'up' ? '▲' : direction === 'down' ? '▼' : '•'}{' '}
                    {Math.abs(delta).toFixed(2)}
                </span>
            </div>

            <Sparkline
                prices={prices}
                height={168}
                className='jx-live-panel__chart'
                ariaLabel={`${label} tick chart`}
            />

            <footer className='jx-live-panel__foot'>
                <span>
                    <i>Symbol</i>
                    {symbol}
                </span>
                <span>
                    <i>Window</i>
                    {prices.length ? `${prices.length} ticks` : 'Loading'}
                </span>
                <span>
                    <i>Feed</i>
                    {connected ? 'Connected' : 'Reconnecting'}
                </span>
            </footer>
        </article>
    );
};

export default HeroLivePanel;
