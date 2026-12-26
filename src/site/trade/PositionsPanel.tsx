import clsx from 'clsx';
import { formatMoney } from '../market';

export type Position = {
    contract_id: number;
    contract_type: string;
    underlying_symbol: string;
    longcode: string;
    buy_price: number | string;
    bid_price?: number;
    payout?: number | string;
    profit?: number | string;
    currency?: string;
    is_sold?: number;
    is_expired?: number;
    is_valid_to_sell?: number;
    status?: string;
    entry_spot?: number;
    current_spot?: number;
};

type PositionsPanelProps = {
    positions: Position[];
    currency: string;
    selling_id: number | null;
    onSell: (contract_id: number) => void;
};

export const isPositionClosed = (position: Position) =>
    Boolean(position.is_sold || position.is_expired) || (position.status !== undefined && position.status !== 'open');

const PositionsPanel = ({ positions, currency, selling_id, onSell }: PositionsPanelProps) => (
    <section id='positions' className='jx-positions' aria-label='Open positions'>
        <header className='jx-positions__head'>
            <h2>Positions</h2>
            <span>{positions.length ? `${positions.length} open` : 'Nothing open'}</span>
        </header>

        {positions.length === 0 ? (
            <p className='jx-positions__empty'>Buy a contract and it will show up here with live profit and loss.</p>
        ) : (
            <ul className='jx-positions__list'>
                {positions.map(position => {
                    const closed = isPositionClosed(position);
                    const profit = Number(position.profit ?? 0);
                    const position_currency = position.currency ?? currency;

                    return (
                        <li key={position.contract_id} className={clsx('jx-position', { 'is-closed': closed })}>
                            <div className='jx-position__main'>
                                <span className='jx-position__type'>
                                    {position.contract_type.replace(/_/g, ' ')}
                                    <span className='jx-position__id'>#{position.contract_id}</span>
                                </span>
                                <span className='jx-position__longcode'>{position.longcode}</span>
                            </div>

                            <div className='jx-position__numbers'>
                                <span>
                                    <i>Stake</i>
                                    {formatMoney(position.buy_price, position_currency)}
                                </span>
                                <span className={clsx(profit >= 0 ? 'is-up' : 'is-down')}>
                                    <i>{closed ? 'Result' : 'P/L'}</i>
                                    {profit >= 0 ? '+' : '−'}
                                    {formatMoney(Math.abs(profit), position_currency)}
                                </span>
                            </div>

                            {closed ? (
                                <span className={clsx('jx-position__tag', profit >= 0 ? 'is-win' : 'is-loss')}>
                                    {profit >= 0 ? 'Won' : 'Lost'}
                                </span>
                            ) : (
                                <button
                                    type='button'
                                    className='jx-btn jx-btn--ghost jx-btn--sm'
                                    disabled={!position.is_valid_to_sell || selling_id === position.contract_id}
                                    onClick={() => onSell(position.contract_id)}
                                >
                                    {selling_id === position.contract_id ? 'Selling…' : 'Sell'}
                                </button>
                            )}
                        </li>
                    );
                })}
            </ul>
        )}
    </section>
);

export default PositionsPanel;
