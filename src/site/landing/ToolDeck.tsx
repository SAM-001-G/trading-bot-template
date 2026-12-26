import { Link } from 'react-router-dom';
import { TOOL_DECK } from '../nav';

type IconName = (typeof TOOL_DECK)[number]['icon'];

const ToolIcon = ({ name }: { name: IconName }) => {
    const common = {
        width: 22,
        height: 22,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round' as const,
        strokeLinejoin: 'round' as const,
        'aria-hidden': true,
    };

    switch (name) {
        case 'bolt':
            return (
                <svg {...common}>
                    <path d='M13 2 4 14h6l-1 8 9-12h-6l1-8Z' />
                </svg>
            );
        case 'stack':
            return (
                <svg {...common}>
                    <path d='m12 3 9 4.5-9 4.5-9-4.5L12 3Z' />
                    <path d='m3 12 9 4.5 9-4.5' />
                    <path d='m3 16.5 9 4.5 9-4.5' />
                </svg>
            );
        case 'chart':
            return (
                <svg {...common}>
                    <path d='M4 19V5' />
                    <path d='M4 19h16' />
                    <path d='m7 15 4-4 3 3 5-6' />
                </svg>
            );
        case 'blocks':
            return (
                <svg {...common}>
                    <rect x='3.5' y='3.5' width='7' height='7' rx='1.5' />
                    <rect x='13.5' y='3.5' width='7' height='7' rx='1.5' />
                    <rect x='3.5' y='13.5' width='7' height='7' rx='1.5' />
                    <path d='M17 13.5v7M13.5 17h7' />
                </svg>
            );
        case 'bot':
            return (
                <svg {...common}>
                    <rect x='4' y='8' width='16' height='11' rx='3' />
                    <path d='M12 8V4' />
                    <circle cx='9' cy='13.5' r='1.2' fill='currentColor' stroke='none' />
                    <circle cx='15' cy='13.5' r='1.2' fill='currentColor' stroke='none' />
                </svg>
            );
        default:
            return (
                <svg {...common}>
                    <rect x='3.5' y='3.5' width='7' height='7' rx='1.5' />
                    <rect x='13.5' y='3.5' width='7' height='7' rx='1.5' />
                    <rect x='3.5' y='13.5' width='7' height='7' rx='1.5' />
                    <rect x='13.5' y='13.5' width='7' height='7' rx='1.5' />
                </svg>
            );
    }
};

const ToolDeck = () => (
    <section className='jx-deck' aria-label='Trading tools'>
        <div className='jx-deck__grid'>
            {TOOL_DECK.map(tool => (
                <Link key={tool.label} to={tool.to} className='jx-deck__tile'>
                    <span className='jx-deck__icon'>
                        <ToolIcon name={tool.icon} />
                    </span>
                    <span className='jx-deck__copy'>
                        <span className='jx-deck__label'>{tool.label}</span>
                        <span className='jx-deck__hint'>{tool.hint}</span>
                    </span>
                    <span className='jx-deck__arrow' aria-hidden='true'>
                        <svg width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.8'>
                            <path d='M5 12h14M13 6l6 6-6 6' strokeLinecap='round' strokeLinejoin='round' />
                        </svg>
                    </span>
                </Link>
            ))}
        </div>
    </section>
);

export default ToolDeck;
