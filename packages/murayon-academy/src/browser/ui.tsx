import React from '@theia/core/shared/react';
import markdownit from '@theia/core/shared/markdown-it';
import * as monaco from '@theia/monaco-editor-core';
import { LangId } from '../common/content.js';
import { MONACO_LANG } from '../common/langs.js';

const md = markdownit({ html: false, linkify: true, breaks: false });

/** Markdown from course content (raw HTML disabled). */
export const Md = ({ src, className }: { src?: string; className?: string }) =>
    src ? <div className={`acad-md ${className ?? ''}`} dangerouslySetInnerHTML={{ __html: md.render(src) }} /> : null;

/** Syntax-highlighted code using the editor's own tokenizer and theme. */
export const Code = ({ code, lang }: { code: string; lang?: LangId | string }) => {
    const [html, setHtml] = React.useState<string>();
    React.useEffect(() => {
        let live = true;
        const id = lang && (MONACO_LANG as Record<string, string>)[lang] || lang || 'plaintext';
        monaco.editor.colorize(code, id, { tabSize: 4 }).then(h => { if (live) { setHtml(h); } }, () => undefined);
        return () => { live = false; };
    }, [code, lang]);
    return html
        ? <pre className='acad-code' dangerouslySetInnerHTML={{ __html: html }} />
        : <pre className='acad-code'>{code}</pre>;
};

export const Bar = ({ pct, label, small }: { pct: number; label?: string; small?: boolean }) =>
    <div className={`acad-bar ${small ? 'small' : ''}`}>
        <div className='acad-bar-track'><div className='acad-bar-fill' style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>
        {label !== undefined && <span className='acad-num'>{label}</span>}
    </div>;

export const Ring = ({ pct, size = 40 }: { pct: number; size?: number }) => {
    const r = (size - 6) / 2, c = 2 * Math.PI * r;
    if (pct >= 100) {
        return <span className='acad-ring done' style={{ width: size, height: size }}><span className='codicon codicon-check' /></span>;
    }
    return <svg className='acad-ring' width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} className='acad-ring-track' />
        <circle cx={size / 2} cy={size / 2} r={r} className='acad-ring-fill' strokeDasharray={`${c * pct / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x='50%' y='50%' dominantBaseline='central' textAnchor='middle'>{pct}%</text>
    </svg>;
};

export type PillKind = 'available' | 'partial' | 'planned' | 'ok' | 'warn' | 'err' | 'info';
export const Pill = ({ kind, children }: { kind: PillKind; children: React.ReactNode }) =>
    <span className={`acad-pill ${kind}`}>{children}</span>;

export const Icon = ({ name, title }: { name: string; title?: string }) => <span className={`codicon codicon-${name}`} title={title} />;

export const Stat = ({ value, label }: { value: React.ReactNode; label: string }) =>
    <div className='acad-stat'><div className='acad-stat-v'>{value}</div><div className='acad-stat-l'>{label}</div></div>;

export const Section = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) =>
    <section className='acad-section'>
        <div className='acad-section-head'><h2>{title}</h2>{right}</div>
        {children}
    </section>;

export const Empty = ({ children }: { children: React.ReactNode }) => <div className='acad-empty'>{children}</div>;

export const Btn = ({ onClick, children, kind = 'primary', disabled, title }:
    { onClick: () => void; children: React.ReactNode; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; disabled?: boolean; title?: string }) =>
    <button className={`acad-btn ${kind}`} onClick={onClick} disabled={disabled} title={title}>{children}</button>;

export const EX_KIND: Record<string, { label: string; icon: string }> = {
    guided: { label: 'Guided', icon: 'edit' },
    independent: { label: 'Independent', icon: 'code' },
    debug: { label: 'Debugging', icon: 'debug' },
    mastery: { label: 'Mastery', icon: 'star-full' }
};
