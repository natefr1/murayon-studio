/**
 * MURAYON Studio mark: the MURAYON range with a cursor summit (caret over a
 * text cursor). Large renditions (app icon, brand files in resources/brand)
 * fill the range with a bitstream; in-app sizes use the solid range, which
 * stays legible below 48 px. Colors follow the theme (see style/index.css).
 */
export const Mark = ({ size = 16 }: { size?: number }) => (
    <svg className='mu-mark' width={size} height={size} viewBox='212 212 600 600' aria-hidden='true'>
        <path className='mu-mark-body' d='M227 788 L383 430 L503 613 L580 443 L695 443 L797 788 Z' />
        <path className='mu-mark-caret' d='M598 330 L637 262 L676 330' fill='none' strokeWidth='22' strokeLinecap='round' strokeLinejoin='round' />
        <rect className='mu-mark-peak' x='618' y='352' width='38' height='36' rx='4' />
    </svg>
);

export const Wordmark = () => (
    <span className='mu-wordmark'>
        <Mark size={17} />
        <span className='mu-wordmark-name'>MURAYON</span>
        <span className='mu-wordmark-sub'>STUDIO</span>
    </span>
);
