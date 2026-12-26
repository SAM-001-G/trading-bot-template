import brandConfig from '@/../brand.config.json';

type TBrandLogoProps = {
    width?: number;
    height?: number;
    fill?: string;
    className?: string;
};

export const BrandLogo = ({ height = 32, className = '' }: TBrandLogoProps) => {
    return (
        <img
            src='/brand/jx-wordmark-alpha.png'
            alt={brandConfig.platform.logo.alt_text}
            className={`brand-logo ${className}`.trim()}
            style={{ height, width: 'auto', display: 'block' }}
            height={height}
        />
    );
};
