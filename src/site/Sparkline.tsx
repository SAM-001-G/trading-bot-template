import { useId, useMemo } from 'react';
import clsx from 'clsx';
import { useElementWidth } from './market';

type SparklineProps = {
    prices: number[];
    height?: number;
    className?: string;
    showArea?: boolean;
    ariaLabel?: string;
};

const PADDING_Y = 8;
const PADDING_X = 2;

export const Sparkline = ({
    prices,
    height = 140,
    className,
    showArea = true,
    ariaLabel = 'Live price chart',
}: SparklineProps) => {
    const { ref, width } = useElementWidth<HTMLDivElement>();
    const gradient_id = useId();

    const geometry = useMemo(() => {
        if (width <= 0 || prices.length < 2) return null;

        const min = Math.min(...prices);
        const max = Math.max(...prices);
        const span = max - min || 1;
        const usable_height = height - PADDING_Y * 2;
        const usable_width = width - PADDING_X * 2;

        const points = prices.map((price, index) => {
            const x = PADDING_X + (index / (prices.length - 1)) * usable_width;
            const y = PADDING_Y + (1 - (price - min) / span) * usable_height;
            return [x, y] as const;
        });

        const line = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
        const last = points[points.length - 1];
        const area = `${line} L${last[0].toFixed(2)} ${height} L${points[0][0].toFixed(2)} ${height} Z`;

        return { line, area, last };
    }, [prices, width, height]);

    return (
        <div ref={ref} className={clsx('jx-spark', className)} style={{ height }}>
            {geometry && (
                <svg
                    width={width}
                    height={height}
                    viewBox={`0 0 ${width} ${height}`}
                    role='img'
                    aria-label={ariaLabel}
                >
                    {showArea && (
                        <>
                            <defs>
                                <linearGradient id={gradient_id} x1='0' y1='0' x2='0' y2='1'>
                                    <stop offset='0%' stopColor='#c6ff00' stopOpacity='0.28' />
                                    <stop offset='100%' stopColor='#c6ff00' stopOpacity='0' />
                                </linearGradient>
                            </defs>
                            <path d={geometry.area} fill={`url(#${gradient_id})`} />
                        </>
                    )}
                    <path d={geometry.line} className='jx-spark__line' fill='none' />
                    <circle cx={geometry.last[0]} cy={geometry.last[1]} r='7' className='jx-spark__pulse' />
                    <circle cx={geometry.last[0]} cy={geometry.last[1]} r='3' className='jx-spark__dot' />
                </svg>
            )}
        </div>
    );
};

export default Sparkline;
