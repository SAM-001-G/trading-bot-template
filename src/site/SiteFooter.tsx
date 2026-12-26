import { Link } from 'react-router-dom';
import brandConfig from '@/../brand.config.json';

const SiteFooter = () => (
    <footer className='jx-footer'>
        <div className='jx-footer__inner'>
            <span className='jx-footer__brand'>{brandConfig.brand_name}</span>
            <span className='jx-footer__meta'>Live market data and trading via Deriv&apos;s official API.</span>
            <nav className='jx-footer__links' aria-label='Footer'>
                <Link to='/trade'>Trade</Link>
                <Link to='/app#chart'>Charts</Link>
                <Link to='/app#bot_builder'>Bot Builder</Link>
            </nav>
        </div>
    </footer>
);

export default SiteFooter;
