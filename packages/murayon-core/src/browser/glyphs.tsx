/**
 * Workspace glyphs for the launcher. 48-unit grid, 1.5 stroke, currentColor.
 * Drawn for MURAYON; no third-party artwork.
 */
import { ReactElement } from '@theia/core/shared/react';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const paths: Record<string, ReactElement> = {
    code: <g {...S}>
        <path d='M17 15 L8 24 L17 33' /><path d='M31 15 L40 24 L31 33' /><path d='M27 11 L21 37' />
    </g>,
    cad: <g {...S}>
        <path d='M24 7 L39 15.5 L39 32.5 L24 41 L9 32.5 L9 15.5 Z' />
        <path d='M9 15.5 L24 24 L39 15.5' /><path d='M24 24 L24 41' />
        <path d='M16.5 11.2 L31.5 19.8' strokeDasharray='2 2.5' opacity='0.5' />
    </g>,
    physics: <g {...S}>
        <ellipse cx='24' cy='24' rx='17' ry='6.5' /><ellipse cx='24' cy='24' rx='17' ry='6.5' transform='rotate(60 24 24)' />
        <ellipse cx='24' cy='24' rx='17' ry='6.5' transform='rotate(120 24 24)' />
        <circle cx='24' cy='24' r='2.2' fill='currentColor' stroke='none' />
    </g>,
    electronics: <g {...S}>
        <rect x='14' y='14' width='20' height='20' rx='2' />
        <rect x='19.5' y='19.5' width='9' height='9' rx='1' opacity='0.6' />
        {[18.5, 24, 29.5].map(v => <g key={v}>
            <path d={`M${v} 14 V8`} /><path d={`M${v} 34 V40`} /><path d={`M14 ${v} H8`} /><path d={`M34 ${v} H40`} />
        </g>)}
    </g>,
    math: <g {...S}>
        <path d='M28 9 C24 9 23.5 12 23 16 L21 32 C20.5 36 20 39 16 39' />
        <path d='M30 22 L38 32 M38 22 L30 32' opacity='0.75' />
        <path d='M10 24 H16' opacity='0.75' />
    </g>,
    robotics: <g {...S}>
        <path d='M10 40 H26' /><path d='M18 40 V34' /><circle cx='18' cy='31' r='3' />
        <path d='M20 29 L29 18' /><circle cx='30.5' cy='16' r='2.6' />
        <path d='M33 15 L39 12' /><path d='M39 12 L41 15.5 M39 12 L40.5 8.5' />
    </g>,
    research: <g {...S}>
        <path d='M24 13 C19 10 13 10 8 11.5 V37 C13 35.5 19 35.5 24 38.5' />
        <path d='M24 13 C29 10 35 10 40 11.5 V37 C35 35.5 29 35.5 24 38.5' /><path d='M24 13 V38.5' />
        <path d='M12 18 H19 M12 23 H19 M29 18 H36 M29 23 H34' opacity='0.55' />
    </g>,
    compute: <g {...S}>
        <rect x='9' y='9' width='30' height='8' rx='1.5' /><rect x='9' y='20' width='30' height='8' rx='1.5' />
        <rect x='9' y='31' width='30' height='8' rx='1.5' />
        {[13, 24, 35].map(y => <circle key={y} cx='14' cy={y} r='1.1' fill='currentColor' stroke='none' />)}
        <path d='M28 13 H35 M28 24 H35 M28 35 H35' opacity='0.55' />
    </g>,
    lab: <g {...S}>
        <rect x='7' y='11' width='34' height='24' rx='2' />
        <path d='M10 25 L15 25 L17.5 17 L21 31 L24.5 20 L27 25 L38 25' />
        <path d='M15 40 H33 M24 35 V40' />
    </g>
};

export const Glyph = ({ id, size = 44 }: { id: string; size?: number }) =>
    <svg className='mu-glyph' width={size} height={size} viewBox='0 0 48 48' aria-hidden='true'>
        {paths[id] ?? <g {...S}><rect x='10' y='10' width='28' height='28' rx='3' /></g>}
    </svg>;

export const hasGlyph = (id: string) => id in paths;
