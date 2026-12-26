import clsx from 'clsx';
import { formatQuote, TAPE_SYMBOLS, TickQuote } from '../market';

type TickerTapeProps = {
    quotes: Record<string, TickQuote>;
    connected: boolean;
};

const TickerTape = ({ quotes, connected }: TickerTapeProps) => {
    const cells = [...TAPE_SYMBOLS, ...TAPE_SYMBOLS];

    return (
        <div className='jx-tape' role='region' aria-label='Live Deriv market prices'>
            <div className='jx-tape__track'>
                {cells.map(({ symbol, label }, index) => {
                    const quote = quotes[symbol];
                    const delta = quote?.previous !== undefined ? quote.quote - quote.previous : 0;
                    const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
                    const is_duplicate = index >= TAPE_SYMBOLS.length;

                    return (
                        <div
                            key={`${symbol}-${index}`}
                            className='jx-tape__cell'
                            aria-hidden={is_duplicate ? true : undefined}
                        >
                            <span className='jx-tape__label'>{label}</span>
                            <span className='jx-tape__value'>{formatQuote(quote?.quote)}</span>
                            <span className={clsx('jx-tape__delta', `is-${direction}`)}>
                                {direction === 'up' ? '▲' : direction === 'down' ? '▼' : '•'}
                            </span>
                        </div>
                    );
                })}
            </div>
            {!connected && <span className='jx-tape__status'>Reconnecting to Deriv…</span>}
        </div>
    );
};

export default TickerTape;
