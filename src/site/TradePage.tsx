import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { observer } from 'mobx-react-lite';
import { generateOAuthURL } from '@/components/shared';
import { useApiBase } from '@/hooks/useApiBase';
import { useStore } from '@/hooks/useStore';
import { DerivWSAccountsService } from '@/services/derivws-accounts.service';
import { OAuthTokenExchangeService } from '@/services/oauth-token-exchange.service';
import SiteFooter from './SiteFooter';
import SiteHeader from './SiteHeader';
import Sparkline from './Sparkline';
import {
    formatQuote,
    pipDecimals,
    PUBLIC_WS_URL,
    useActiveSymbols,
    useDerivFeed,
    useGroupedSymbols,
    useLiveTicks,
    useTickHistory,
} from './market';
import { buildProposalRequest, DEFAULT_FORM, lastDigit, parseMode, Proposal, TradeForm, TradeMode } from './trade/form';
import PositionsPanel, { isPositionClosed, Position } from './trade/PositionsPanel';
import TradeFields from './trade/TradeFields';
import './trade.scss';

const CLOSED_POSITION_TTL_MS = 8000;

const TradePage = observer(() => {
    const { isAuthorized, activeLoginid, authData } = useApiBase();
    const store = useStore();
    const client = store?.client;
    const [search_params, setSearchParams] = useSearchParams();
    const location = useLocation();

    const [form, setForm] = useState<TradeForm>(() => ({ ...DEFAULT_FORM, mode: parseMode(search_params.get('type')) }));
    const [feed_url, setFeedUrl] = useState(PUBLIC_WS_URL);
    const [proposal, setProposal] = useState<Proposal | null>(null);
    const [proposal_error, setProposalError] = useState<string | null>(null);
    const [quote_nonce, setQuoteNonce] = useState(0);
    const [buying, setBuying] = useState(false);
    const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
    const [positions, setPositions] = useState<Record<number, Position>>({});
    const [selling_id, setSellingId] = useState<number | null>(null);
    const removal_timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

    const { feed, connected } = useDerivFeed(feed_url);
    const currency = isAuthorized ? authData?.currency || client?.currency || 'USD' : 'USD';

    const symbols = useActiveSymbols(feed, connected);
    const groups = useGroupedSymbols(symbols);
    const live_ticks = useLiveTicks(feed, connected, [form.symbol]);
    const live_quote = live_ticks[form.symbol];
    const history = useTickHistory(feed, connected, form.symbol, 60);

    const pip_size = pipDecimals(symbols.find(item => item.underlying_symbol === form.symbol)?.pip_size);
    const symbol_name =
        symbols.find(item => item.underlying_symbol === form.symbol)?.underlying_symbol_name ?? form.symbol;

    const prices = useMemo(() => {
        if (!history.length) {
            return live_quote ? [live_quote.quote] : [];
        }
        if (live_quote && live_quote.quote !== history[history.length - 1]) {
            return [...history.slice(-59), live_quote.quote];
        }
        return history;
    }, [history, live_quote]);

    const recent_digits = useMemo(
        () => prices.slice(-24).map(price => lastDigit(price, pip_size)),
        [prices, pip_size]
    );

    const visible_groups = useMemo(() => {
        if (form.mode === 'risefall') return groups;
        return groups
            .map(group => ({
                ...group,
                symbols: group.symbols.filter(item => item.submarket === 'random_index'),
            }))
            .filter(group => group.symbols.length > 0);
    }, [groups, form.mode]);

    const update = useCallback(<K extends keyof TradeForm>(key: K, value: TradeForm[K]) => {
        setForm(previous => ({ ...previous, [key]: value }));
    }, []);

    /* URL type param <-> active contract tab */
    const url_type = search_params.get('type');
    useEffect(() => {
        if (url_type === null) return;
        const next_mode = parseMode(url_type);
        setForm(previous => (previous.mode === next_mode ? previous : { ...previous, mode: next_mode }));
    }, [url_type]);

    /* "Fields" opens /trade#fields: bring the order ticket into view on narrow screens */
    const scroll_to_fields = useCallback(() => {
        const ticket = document.getElementById('fields');
        if (!ticket) return;
        const top = ticket.getBoundingClientRect().top + window.scrollY - 80;
        window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
    }, []);

    useEffect(() => {
        if (location.hash !== '#fields') return;
        scroll_to_fields();
        // the chart and digit strip grow as market data arrives, so settle the scroll afterwards
        const timer = setTimeout(scroll_to_fields, 1500);
        return () => clearTimeout(timer);
    }, [location.hash, scroll_to_fields]);

    const changeMode = useCallback(
        (mode: TradeMode) => {
            setForm(previous => ({ ...previous, mode }));
            setSearchParams({ type: mode }, { replace: true });
        },
        [setSearchParams]
    );

    /* Digits and Accumulators are offered on the volatility indices only. */
    useEffect(() => {
        if (!symbols.length) return;
        const symbol_available = visible_groups.some(group =>
            group.symbols.some(item => item.underlying_symbol === form.symbol)
        );
        if (!symbol_available) setForm(previous => ({ ...previous, symbol: 'R_100' }));
    }, [symbols.length, visible_groups, form.symbol]);

    /* Authenticated socket once the user logs in through Deriv OAuth. */
    useEffect(() => {
        if (!isAuthorized) {
            setFeedUrl(PUBLIC_WS_URL);
            return;
        }
        const auth_info = OAuthTokenExchangeService.getAuthInfo();
        if (!auth_info?.access_token) return;

        let cancelled = false;
        DerivWSAccountsService.getAuthenticatedWebSocketURL(auth_info.access_token)
            .then(url => {
                if (!cancelled) setFeedUrl(url);
            })
            .catch(error => console.error('[JX] Could not open the authenticated Deriv socket', error));

        return () => {
            cancelled = true;
        };
    }, [isAuthorized, activeLoginid]);

    /* Live proposal for the current fields. */
    const proposal_request = useMemo(() => buildProposalRequest(form, currency), [form, currency]);
    const proposal_key = JSON.stringify(proposal_request);

    useEffect(() => {
        if (!feed || !connected) return;
        if (!proposal_request) {
            setProposal(null);
            setProposalError(null);
            return;
        }

        let cancelled = false;
        let forget: (() => void) | undefined;
        setProposalError(null);

        feed.subscribe(proposal_request, data => {
            if (cancelled) return;
            if (data.proposal) {
                setProposal(data.proposal as Proposal);
                setProposalError(null);
            } else if (data.error) {
                setProposal(null);
                setProposalError(data.error.message || 'This combination is not available.');
            }
        })
            .then(cleanup => {
                if (cancelled) cleanup();
                else forget = cleanup;
            })
            .catch((error: Error) => {
                if (cancelled) return;
                setProposal(null);
                setProposalError(error.message);
            });

        return () => {
            cancelled = true;
            forget?.();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [feed, connected, proposal_key, quote_nonce]);

    /* Open positions stream (authorized connection only). */
    useEffect(() => {
        if (!feed || !connected || !isAuthorized) return;

        let cancelled = false;
        let forget: (() => void) | undefined;
        const timers = removal_timers.current;

        feed.subscribe({ proposal_open_contract: 1 }, data => {
            if (cancelled) return;
            const contract = data.proposal_open_contract as Position | undefined;
            if (!contract?.contract_id) return;

            setPositions(previous => ({
                ...previous,
                [contract.contract_id]: { ...previous[contract.contract_id], ...contract },
            }));

            if (isPositionClosed(contract) && !timers.has(contract.contract_id)) {
                const timer = setTimeout(() => {
                    setPositions(previous => {
                        const next = { ...previous };
                        delete next[contract.contract_id];
                        return next;
                    });
                    timers.delete(contract.contract_id);
                }, CLOSED_POSITION_TTL_MS);
                timers.set(contract.contract_id, timer);
            }
        })
            .then(cleanup => {
                if (cancelled) cleanup();
                else forget = cleanup;
            })
            .catch(() => {
                // Stream is best-effort; buying still works without it.
            });

        return () => {
            cancelled = true;
            forget?.();
        };
    }, [feed, connected, isAuthorized]);

    useEffect(() => {
        if (!isAuthorized) setPositions({});
    }, [isAuthorized]);

    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(null), 6000);
        return () => clearTimeout(timer);
    }, [notice]);

    const handleLogin = async () => {
        const oauth_url = await generateOAuthURL();
        if (oauth_url) window.location.replace(oauth_url);
        else setNotice({ kind: 'error', text: 'Login is not configured for this domain.' });
    };

    const handleBuy = async () => {
        if (!feed || !proposal) return;
        setBuying(true);
        setNotice(null);
        try {
            const result = await feed.request<{ buy: { contract_id: number } }>({
                buy: proposal.id,
                price: proposal.ask_price,
            });
            setNotice({ kind: 'success', text: `Contract #${result.buy.contract_id} is open on ${symbol_name}.` });
            setQuoteNonce(value => value + 1);
        } catch (error) {
            setNotice({ kind: 'error', text: (error as Error).message });
        } finally {
            setBuying(false);
        }
    };

    const handleSell = async (contract_id: number) => {
        if (!feed) return;
        setSellingId(contract_id);
        try {
            await feed.request({ sell: contract_id, price: 0 });
            setNotice({ kind: 'success', text: `Sell order placed for contract #${contract_id}.` });
        } catch (error) {
            setNotice({ kind: 'error', text: (error as Error).message });
        } finally {
            setSellingId(null);
        }
    };

    const delta = live_quote?.previous !== undefined ? live_quote.quote - live_quote.previous : 0;
    const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
    const open_positions = Object.values(positions).sort(
        (a, b) => Number(isPositionClosed(a)) - Number(isPositionClosed(b))
    );

    return (
        <div className='jx-landing jx-trade-page'>
            <SiteHeader />

            <main className='jx-trade'>
                <div className='jx-trade__inner'>
                    <div className='jx-trade__grid'>
                        <section className='jx-market' aria-label='Live market'>
                            <div className='jx-market__head'>
                                <div>
                                    <p className='jx-market__eyebrow'>Manual Trader</p>
                                    <h1 className='jx-market__symbol'>{symbol_name}</h1>
                                </div>
                                <div className='jx-market__price'>
                                    <span className='jx-market__quote'>
                                        {formatQuote(live_quote?.quote, pip_size)}
                                    </span>
                                    <span className={clsx('jx-live-panel__delta', `is-${direction}`)}>
                                        {direction === 'up' ? '▲' : direction === 'down' ? '▼' : '•'}{' '}
                                        {Math.abs(delta).toFixed(pip_size)}
                                    </span>
                                </div>
                            </div>

                            <Sparkline
                                prices={prices}
                                height={264}
                                className='jx-market__chart'
                                ariaLabel={`${symbol_name} live tick chart`}
                            />

                            {form.mode === 'digits' && (
                                <div className='jx-digit-strip'>
                                    <span className='jx-digit-strip__label'>Recent last digits</span>
                                    <div className='jx-digit-strip__cells'>
                                        {recent_digits.length === 0 ? (
                                            <span className='jx-digit-strip__empty'>Waiting for ticks…</span>
                                        ) : (
                                            recent_digits.map((digit, index) => (
                                                <span
                                                    key={`${index}-${digit}`}
                                                    className={clsx('jx-digit-strip__cell', {
                                                        'is-current': index === recent_digits.length - 1,
                                                        'is-match':
                                                            index !== recent_digits.length - 1 && digit === form.digit,
                                                    })}
                                                >
                                                    {digit}
                                                </span>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className='jx-market__meta'>
                                <span>
                                    <i>Symbol</i>
                                    {form.symbol}
                                </span>
                                <span>
                                    <i>Feed</i>
                                    {connected ? 'Deriv live' : 'Reconnecting'}
                                </span>
                                <span>
                                    <i>Window</i>
                                    {prices.length ? `${prices.length} ticks` : 'Loading'}
                                </span>
                            </div>
                        </section>

                        <TradeFields
                            form={form}
                            update={update}
                            onModeChange={changeMode}
                            groups={visible_groups}
                            pip_size={pip_size}
                            proposal={proposal}
                            proposal_error={proposal_error}
                            connected={connected}
                            currency={currency}
                            is_authorized={isAuthorized}
                            buying={buying}
                            balance={isAuthorized ? (authData?.balance?.toString() ?? client?.balance) : undefined}
                            notice={notice}
                            onLogin={handleLogin}
                            onBuy={handleBuy}
                        />
                    </div>

                    {isAuthorized && (
                        <PositionsPanel
                            positions={open_positions}
                            currency={currency}
                            selling_id={selling_id}
                            onSell={handleSell}
                        />
                    )}
                </div>
            </main>

            <SiteFooter />
        </div>
    );
});

export default TradePage;
