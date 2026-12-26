import { useEffect, useMemo, useRef, useState } from 'react';
import brandConfig from '@/../brand.config.json';
import { isProduction } from '@/components/shared';
import { DerivFeed } from './deriv-feed';

const deriv_ws_base = isProduction()
    ? brandConfig.platform.derivws.url.production
    : brandConfig.platform.derivws.url.staging;

/** Official Deriv public market-data socket (no login required). */
export const PUBLIC_WS_URL = `${deriv_ws_base}options/ws/public`;

export type ActiveSymbol = {
    underlying_symbol: string;
    underlying_symbol_name: string;
    market: string;
    submarket: string;
    pip_size: number;
    exchange_is_open: number;
};

export type TickQuote = {
    quote: number;
    previous?: number;
    epoch: number;
};

export const TAPE_SYMBOLS = [
    { symbol: 'R_100', label: 'Volatility 100' },
    { symbol: 'R_75', label: 'Volatility 75' },
    { symbol: 'R_50', label: 'Volatility 50' },
    { symbol: 'R_25', label: 'Volatility 25' },
    { symbol: '1HZ100V', label: 'Volatility 100 (1s)' },
    { symbol: 'BOOM1000', label: 'Boom 1000' },
    { symbol: 'CRASH1000', label: 'Crash 1000' },
] as const;

export const HERO_SYMBOL = 'R_100';

/** active_symbols reports pip_size as the pip value (e.g. 0.01); convert it to decimal places. */
export const pipDecimals = (pip_size: number | undefined, fallback = 2) =>
    typeof pip_size === 'number' && pip_size > 0 ? Math.max(0, Math.round(-Math.log10(pip_size))) : fallback;

export const formatQuote = (quote: number | undefined, pip_size = 2) => {
    if (quote === undefined || Number.isNaN(quote)) return '—';
    return quote.toFixed(pip_size);
};

export const formatMoney = (value: number | string | undefined, currency = 'USD') => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return '—';
    return `${currency} ${numeric.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/** Creates a DerivFeed for the given URL and tracks its connection state. */
export function useDerivFeed(url: string) {
    const [feed, setFeed] = useState<DerivFeed | null>(null);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        const instance = new DerivFeed(url);
        instance.onStatus = setConnected;
        setFeed(instance);
        instance.connect();
        return () => {
            instance.onStatus = undefined;
            instance.close();
        };
    }, [url]);

    return { feed, connected };
}

/** Live tick stream for a list of symbols. Keyed by symbol so callers can render any subset. */
export function useLiveTicks(feed: DerivFeed | null, connected: boolean, symbols: readonly string[]) {
    const [ticks, setTicks] = useState<Record<string, TickQuote>>({});
    const key = symbols.join(',');

    useEffect(() => {
        if (!feed || !connected) return;

        let cancelled = false;
        const forgets: Array<() => void> = [];

        symbols.forEach(symbol => {
            feed.subscribe({ ticks: symbol }, data => {
                const tick = data.tick;
                if (!tick) return;
                setTicks(previous => {
                    const previousQuote = previous[symbol]?.quote;
                    return {
                        ...previous,
                        [symbol]: { quote: tick.quote, previous: previousQuote ?? tick.quote, epoch: tick.epoch },
                    };
                });
            })
                .then(forget => {
                    if (cancelled) forget();
                    else forgets.push(forget);
                })
                .catch(() => {
                    // The symbol may already be streaming on this connection; the existing stream keeps updating.
                });
        });

        return () => {
            cancelled = true;
            forgets.forEach(forget => forget());
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [feed, connected, key]);

    return ticks;
}

/** Recent tick history for sparklines and tick charts. */
export function useTickHistory(feed: DerivFeed | null, connected: boolean, symbol: string, count = 80) {
    const [prices, setPrices] = useState<number[]>([]);

    useEffect(() => {
        if (!feed || !connected) return;
        let cancelled = false;
        setPrices([]);

        feed.request({ ticks_history: symbol, adjust_start_time: 1, count, end: 'latest', start: 1, style: 'ticks' })
            .then(data => {
                if (cancelled) return;
                const history = data.history?.prices as number[] | undefined;
                if (history?.length) setPrices(history);
            })
            .catch(() => {
                // Keep the empty chart; live ticks will fill it in.
            });

        return () => {
            cancelled = true;
        };
    }, [feed, connected, symbol, count]);

    return prices;
}

/** Tradable symbols from Deriv's active_symbols feed, grouped for the symbol picker. */
export function useActiveSymbols(feed: DerivFeed | null, connected: boolean) {
    const [symbols, setSymbols] = useState<ActiveSymbol[]>([]);

    useEffect(() => {
        if (!feed || !connected || symbols.length) return;
        let cancelled = false;

        feed.request<{ active_symbols: ActiveSymbol[] }>({ active_symbols: 'brief' })
            .then(data => {
                if (cancelled) return;
                setSymbols(data.active_symbols.filter(symbol => symbol.exchange_is_open && symbol.market !== 'indices') ?? []);
            })
            .catch(error => console.error('[JX] Could not load symbols', error));

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [feed, connected]);

    return symbols;
}

export type SymbolGroup = { label: string; symbols: ActiveSymbol[] };

const GROUP_ORDER: Array<{ label: string; test: (symbol: ActiveSymbol) => boolean }> = [
    { label: 'Volatility', test: s => s.submarket === 'random_index' },
    { label: 'Boom & Crash', test: s => s.submarket === 'crash_index' },
    { label: 'Step & Jump', test: s => ['step_index', 'jump_index'].includes(s.submarket) },
    { label: 'Forex', test: s => s.market === 'forex' },
    { label: 'Commodities', test: s => s.market === 'commodities' },
    { label: 'Crypto', test: s => s.market === 'cryptocurrency' },
    { label: 'More', test: () => true },
];

export function useGroupedSymbols(symbols: ActiveSymbol[]) {
    return useMemo<SymbolGroup[]>(() => {
        const remaining = new Set(symbols);
        const groups: SymbolGroup[] = [];
        GROUP_ORDER.forEach(({ label, test }) => {
            const matched = symbols.filter(symbol => remaining.has(symbol) && test(symbol));
            matched.forEach(symbol => remaining.delete(symbol));
            if (matched.length) groups.push({ label, symbols: matched });
        });
        return groups;
    }, [symbols]);
}

/** Measures an element's width so SVG charts can render at native resolution. */
export function useElementWidth<T extends HTMLElement>() {
    const ref = useRef<T | null>(null);
    const [width, setWidth] = useState(0);

    useEffect(() => {
        const node = ref.current;
        if (!node) return;
        setWidth(node.clientWidth);
        const observer = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
        observer.observe(node);
        return () => observer.disconnect();
    }, []);

    return { ref, width };
}
