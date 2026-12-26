export type TradeMode = 'risefall' | 'digits' | 'accumulators';

export type DigitContract = 'DIGITOVER' | 'DIGITUNDER' | 'DIGITMATCH' | 'DIGITDIFF';

export type TradeForm = {
    mode: TradeMode;
    symbol: string;
    stake: string;
    ticks: number;
    direction: 'CALL' | 'PUT';
    digit: number;
    digit_contract: DigitContract;
    growth_rate: number;
};

export const DEFAULT_FORM: TradeForm = {
    mode: 'risefall',
    symbol: 'R_100',
    stake: '10',
    ticks: 5,
    direction: 'CALL',
    digit: 5,
    digit_contract: 'DIGITOVER',
    growth_rate: 1,
};

export const TRADE_MODES: Array<{ id: TradeMode; label: string }> = [
    { id: 'risefall', label: 'Rise/Fall' },
    { id: 'digits', label: 'Digits' },
    { id: 'accumulators', label: 'Accumulators' },
];

export const DIGIT_CONTRACTS: Array<{ id: DigitContract; label: string; hint: string }> = [
    { id: 'DIGITOVER', label: 'Over', hint: 'Last digit is higher than' },
    { id: 'DIGITUNDER', label: 'Under', hint: 'Last digit is lower than' },
    { id: 'DIGITMATCH', label: 'Match', hint: 'Last digit equals' },
    { id: 'DIGITDIFF', label: 'Differ', hint: 'Last digit is not' },
];

export const GROWTH_RATES = [1, 2, 3, 4, 5];

export const parseMode = (value: string | null): TradeMode => {
    if (value === 'digits') return 'digits';
    if (value === 'accumulators' || value === 'accu') return 'accumulators';
    return 'risefall';
};

export type Proposal = {
    id: string;
    ask_price: number;
    payout: number;
    longcode: string;
    spot: number;
    contract_details?: {
        barrier?: string;
        high_barrier?: string;
        low_barrier?: string;
        barrier_spot_distance?: string;
        maximum_payout?: number;
        maximum_ticks?: number;
    };
};

/** Builds the Deriv proposal request for the current form. Returns null while the form is incomplete. */
export const buildProposalRequest = (form: TradeForm, currency: string): Record<string, unknown> | null => {
    const amount = Number(form.stake);
    if (!Number.isFinite(amount) || amount <= 0 || !form.symbol) return null;

    const base = {
        proposal: 1,
        amount,
        basis: 'stake',
        currency,
        underlying_symbol: form.symbol,
    };

    if (form.mode === 'risefall') {
        return { ...base, contract_type: form.direction, duration: form.ticks, duration_unit: 't' };
    }

    if (form.mode === 'digits') {
        return {
            ...base,
            contract_type: form.digit_contract,
            duration: 1,
            duration_unit: 't',
            barrier: form.digit,
        };
    }

    return { ...base, contract_type: 'ACCU', growth_rate: form.growth_rate / 100 };
};

export const buyLabel = (form: TradeForm) => {
    if (form.mode === 'risefall') return form.direction === 'CALL' ? 'Buy Rise' : 'Buy Fall';
    if (form.mode === 'digits') {
        const contract = DIGIT_CONTRACTS.find(item => item.id === form.digit_contract);
        return `Buy ${contract?.label ?? 'Digit'} ${form.digit}`;
    }
    return `Start Accumulator · ${form.growth_rate}%`;
};

/** Last digit of a quote, respecting the symbol's pip size. */
export const lastDigit = (quote: number, pip_size = 2) => Math.abs(Math.round(quote * 10 ** pip_size)) % 10;
