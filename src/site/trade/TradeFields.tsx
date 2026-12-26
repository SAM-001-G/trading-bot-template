import clsx from 'clsx';
import { formatMoney, SymbolGroup } from '../market';
import {
    buildProposalRequest,
    buyLabel,
    DIGIT_CONTRACTS,
    DigitContract,
    GROWTH_RATES,
    Proposal,
    TRADE_MODES,
    TradeForm,
    TradeMode,
} from './form';

type Notice = { kind: 'success' | 'error'; text: string } | null;

type TradeFieldsProps = {
    form: TradeForm;
    update: <K extends keyof TradeForm>(key: K, value: TradeForm[K]) => void;
    onModeChange: (mode: TradeMode) => void;
    groups: SymbolGroup[];
    pip_size: number;
    proposal: Proposal | null;
    proposal_error: string | null;
    connected: boolean;
    currency: string;
    is_authorized: boolean;
    buying: boolean;
    balance?: string;
    notice: Notice;
    onLogin: () => void;
    onBuy: () => void;
};

const TradeFields = ({
    form,
    update,
    onModeChange,
    groups,
    pip_size,
    proposal,
    proposal_error,
    connected,
    currency,
    is_authorized,
    buying,
    balance,
    notice,
    onLogin,
    onBuy,
}: TradeFieldsProps) => {
    const request_ready = buildProposalRequest(form, currency) !== null;
    const digits_contract = DIGIT_CONTRACTS.find(item => item.id === form.digit_contract);

    return (
        <aside id='fields' className='jx-ticket' aria-label='Trade fields'>
            <header className='jx-ticket__head'>
                <span className='jx-ticket__title'>Fields</span>
                <span className={clsx('jx-ticket__status', { 'is-live': connected })}>
                    <span className={connected ? 'jx-pulse-dot' : 'jx-pulse-dot is-offline'} />
                    {connected ? 'Live quote' : 'Connecting'}
                </span>
            </header>

            <div className='jx-seg' role='tablist' aria-label='Contract type'>
                {TRADE_MODES.map(mode => (
                    <button
                        key={mode.id}
                        type='button'
                        role='tab'
                        aria-selected={form.mode === mode.id}
                        className={clsx('jx-seg__btn', { 'is-active': form.mode === mode.id })}
                        onClick={() => onModeChange(mode.id)}
                    >
                        {mode.label}
                    </button>
                ))}
            </div>

            <div className='jx-field'>
                <label className='jx-field__label' htmlFor='jx-symbol'>
                    Symbol
                </label>
                <select
                    id='jx-symbol'
                    className='jx-input jx-select'
                    value={form.symbol}
                    onChange={event => update('symbol', event.target.value)}
                >
                    {!groups.some(group => group.symbols.some(item => item.underlying_symbol === form.symbol)) && (
                        <option value={form.symbol}>{form.symbol}</option>
                    )}
                    {groups.map(group => (
                        <optgroup key={group.label} label={group.label}>
                            {group.symbols.map(item => (
                                <option key={item.underlying_symbol} value={item.underlying_symbol}>
                                    {item.underlying_symbol_name}
                                </option>
                            ))}
                        </optgroup>
                    ))}
                </select>
            </div>

            {form.mode === 'risefall' && (
                <>
                    <div className='jx-field'>
                        <span className='jx-field__label'>Direction</span>
                        <div className='jx-direction'>
                            <button
                                type='button'
                                className={clsx('jx-direction__btn jx-direction__btn--rise', {
                                    'is-active': form.direction === 'CALL',
                                })}
                                aria-pressed={form.direction === 'CALL'}
                                onClick={() => update('direction', 'CALL')}
                            >
                                Rise
                            </button>
                            <button
                                type='button'
                                className={clsx('jx-direction__btn jx-direction__btn--fall', {
                                    'is-active': form.direction === 'PUT',
                                })}
                                aria-pressed={form.direction === 'PUT'}
                                onClick={() => update('direction', 'PUT')}
                            >
                                Fall
                            </button>
                        </div>
                    </div>

                    <div className='jx-field'>
                        <label className='jx-field__label' htmlFor='jx-ticks'>
                            Duration <span className='jx-field__value'>{form.ticks} ticks</span>
                        </label>
                        <input
                            id='jx-ticks'
                            className='jx-range'
                            type='range'
                            min={1}
                            max={10}
                            step={1}
                            value={form.ticks}
                            onChange={event => update('ticks', Number(event.target.value))}
                        />
                    </div>
                </>
            )}

            {form.mode === 'digits' && (
                <>
                    <div className='jx-field'>
                        <span className='jx-field__label'>Prediction</span>
                        <div className='jx-digits' role='group' aria-label='Last digit prediction'>
                            {Array.from({ length: 10 }, (_, digit) => (
                                <button
                                    key={digit}
                                    type='button'
                                    className={clsx('jx-digits__btn', { 'is-active': form.digit === digit })}
                                    aria-pressed={form.digit === digit}
                                    onClick={() => update('digit', digit)}
                                >
                                    {digit}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className='jx-field'>
                        <span className='jx-field__label'>
                            Contract <span className='jx-field__value'>{digits_contract?.hint} {form.digit}</span>
                        </span>
                        <div className='jx-quads'>
                            {DIGIT_CONTRACTS.map(contract => (
                                <button
                                    key={contract.id}
                                    type='button'
                                    className={clsx('jx-quads__btn', {
                                        'is-active': form.digit_contract === contract.id,
                                    })}
                                    aria-pressed={form.digit_contract === contract.id}
                                    onClick={() => update('digit_contract', contract.id as DigitContract)}
                                >
                                    {contract.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </>
            )}

            {form.mode === 'accumulators' && (
                <div className='jx-field'>
                    <span className='jx-field__label'>Growth rate</span>
                    <div className='jx-quints' role='group' aria-label='Growth rate'>
                        {GROWTH_RATES.map(rate => (
                            <button
                                key={rate}
                                type='button'
                                className={clsx('jx-quints__btn', { 'is-active': form.growth_rate === rate })}
                                aria-pressed={form.growth_rate === rate}
                                onClick={() => update('growth_rate', rate)}
                            >
                                {rate}%
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className='jx-field'>
                <label className='jx-field__label' htmlFor='jx-stake'>
                    Stake
                    {is_authorized && balance && (
                        <span className='jx-field__value'>
                            {formatMoney(balance, currency)} available
                        </span>
                    )}
                </label>
                <div className='jx-stake'>
                    <input
                        id='jx-stake'
                        className='jx-input jx-input--stake'
                        type='number'
                        inputMode='decimal'
                        min={0.35}
                        step={0.5}
                        value={form.stake}
                        onChange={event => update('stake', event.target.value)}
                    />
                    <span className='jx-stake__currency'>{currency}</span>
                </div>
            </div>

            <div className='jx-quote' aria-live='polite'>
                {proposal ? (
                    form.mode === 'accumulators' ? (
                        <>
                            <div className='jx-quote__row'>
                                <span>Max payout</span>
                                <strong>
                                    {formatMoney(proposal.contract_details?.maximum_payout ?? proposal.payout, currency)}
                                </strong>
                            </div>
                            <div className='jx-quote__row'>
                                <span>Barriers</span>
                                <strong className='jx-quote__mono'>
                                    {proposal.contract_details?.low_barrier ?? '—'} /{' '}
                                    {proposal.contract_details?.high_barrier ?? '—'}
                                </strong>
                            </div>
                            <div className='jx-quote__row'>
                                <span>Max ticks</span>
                                <strong>{proposal.contract_details?.maximum_ticks ?? '—'}</strong>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className='jx-quote__row'>
                                <span>Payout</span>
                                <strong>{formatMoney(proposal.payout, currency)}</strong>
                            </div>
                            <div className='jx-quote__row'>
                                <span>Cost</span>
                                <strong>{formatMoney(proposal.ask_price, currency)}</strong>
                            </div>
                            <p className='jx-quote__longcode'>{proposal.longcode}</p>
                        </>
                    )
                ) : (
                    <p className='jx-quote__empty'>
                        {!request_ready
                            ? 'Enter a stake to see a live quote.'
                            : proposal_error
                              ? proposal_error
                              : connected
                                ? 'Waiting for a live quote…'
                                : 'Connecting to Deriv…'}
                    </p>
                )}
            </div>

            {notice && (
                <p className={clsx('jx-notice', `jx-notice--${notice.kind}`)} role='status'>
                    {notice.text}
                </p>
            )}

            {is_authorized ? (
                <button
                    type='button'
                    className='jx-btn jx-btn--lime jx-ticket__buy'
                    onClick={onBuy}
                    disabled={!proposal || buying}
                >
                    {buying ? 'Placing…' : proposal ? buyLabel(form) : 'Waiting for quote…'}
                </button>
            ) : (
                <>
                    <button type='button' className='jx-btn jx-btn--lime jx-ticket__buy' onClick={onLogin}>
                        Log in to trade
                    </button>
                    <p className='jx-ticket__footnote'>
                        Live quotes are public. Log in with Deriv to buy on your own account.
                    </p>
                </>
            )}

            <span className='jx-ticket__pip'>Pip size {pip_size}</span>
        </aside>
    );
};

export default TradeFields;
