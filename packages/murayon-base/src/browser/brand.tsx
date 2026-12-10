/**
 * MURAYON emblem: two-peak "M" range with the summit lifted above it.
 * Vector trace of MURAYON_Emblem_01_Basalt_Signature / _02_Bone (1024 grid).
 * Colors follow the theme: Bone + glacier in dark mode, ink + steel in light mode.
 */
export const Mark = ({ size = 16 }: { size?: number }) => (
    <svg className='mu-mark' width={size} height={size} viewBox='212 212 600 600' aria-hidden='true'>
        <path className='mu-mark-body' d='M227 788 L383 430 L503 613 L580 443 L695 443 L797 788 Z' />
        <path className='mu-mark-peak' d='M650 237 L580 388 L695 388 Z' />
    </svg>
);

export const Wordmark = ({ sub = 'STUDIO' }: { sub?: string }) => (
    <span className='mu-wordmark'>
        <Mark size={16} />
        <span className='mu-wordmark-name'>MURAYON</span>
        <span className='mu-wordmark-sub'>{sub}</span>
    </span>
);
