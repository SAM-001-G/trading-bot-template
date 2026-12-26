export type SiteNavItem = {
    label: string;
    to: string;
};

/** Top bar destinations. Trade tools live on /trade, the bot studio and its tabs on /app. */
export const SITE_NAV: SiteNavItem[] = [
    { label: 'Fields', to: '/trade#fields' },
    { label: 'Manual Trader', to: '/trade' },
    { label: 'Charts', to: '/app#chart' },
    { label: 'Bot Builder', to: '/app#bot_builder' },
    { label: 'Bot', to: '/app#dashboard' },
    { label: 'Dashboard', to: '/app#dashboard' },
    { label: 'Accumulators', to: '/trade?type=accumulators' },
    { label: 'Rise/Fall', to: '/trade?type=risefall' },
    { label: 'Digits', to: '/trade?type=digits' },
    { label: 'Tutorials', to: '/app#tutorial' },
];

export const TOOL_DECK = [
    {
        label: 'Manual Trader',
        hint: 'Rise, fall and digits',
        to: '/trade',
        icon: 'bolt',
    },
    {
        label: 'Accumulators',
        hint: 'Growth rate contracts',
        to: '/trade?type=accumulators',
        icon: 'stack',
    },
    {
        label: 'Live Charts',
        hint: 'Official Deriv charts',
        to: '/app#chart',
        icon: 'chart',
    },
    {
        label: 'Bot Builder',
        hint: 'Drag, drop, automate',
        to: '/app#bot_builder',
        icon: 'blocks',
    },
    {
        label: 'Bot',
        hint: 'Run your strategies',
        to: '/app#dashboard',
        icon: 'bot',
    },
    {
        label: 'Dashboard',
        hint: 'Strategies and logs',
        to: '/app#dashboard',
        icon: 'grid',
    },
] as const;
