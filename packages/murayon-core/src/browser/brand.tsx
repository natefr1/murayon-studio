
/**
 * MURAYON mark: a two-peak "M" range with its summit lifted above it.
 * Monochrome; inherits currentColor.
 */
export const Mark = ({ size = 16 }: { size?: number }) => (
    <svg className='mu-mark' width={size} height={size} viewBox='0 0 24 24' aria-hidden='true'>
        <path d='M2.5 20.5 L8.2 10.6 L12 16.2 L15.8 10.6 L21.5 20.5' fill='none' stroke='currentColor'
            strokeWidth='1.7' strokeLinejoin='round' strokeLinecap='round' />
        <path d='M12 3.2 L14.6 7.4 L9.4 7.4 Z' fill='currentColor' />
    </svg>
);

export const Wordmark = () => (
    <span className='mu-wordmark'>
        <Mark size={15} />
        <span className='mu-wordmark-name'>MURAYON</span>
        <span className='mu-wordmark-sub'>STUDIO</span>
    </span>
);
