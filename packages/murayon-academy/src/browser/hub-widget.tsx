import React from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { Mark } from '@murayon/base/lib/browser/brand.js';
import { AcademyState, View } from './state.js';
import { AcademyNav, HUB_ID } from './nav.js';
import { Icon, Pill } from './ui.js';
import { CourseView, CoursesView, OverviewView } from './views/learn.js';
import { ChallengesView, DebugView, InterviewView, ProjectView, ProjectsView, ReviewView } from './views/practice.js';
import { CareerView, CertsView, PortfolioView, SkillsView, SpecsView } from './views/career.js';
import { SettingsView, ToolsView } from './views/system.js';

export interface Ctx { s: AcademyState; nav: AcademyNav; }

type NavItem = { v: View['v']; label: string; icon: string; planned?: boolean; track?: string };
const NAV: [string, NavItem[]][] = [
    ['LEARNING', [
        { v: 'overview', label: 'Overview', icon: 'dashboard' },
        { v: 'courses', label: 'Courses', icon: 'book' },
        { v: 'courses', label: 'Computer Science', icon: 'circuit-board', track: 'cs' },
        { v: 'specializations', label: 'Specializations', icon: 'layers', planned: true }
    ]],
    ['PRACTICE', [
        { v: 'review', label: 'Review', icon: 'history' },
        { v: 'challenges', label: 'Challenges', icon: 'symbol-event' },
        { v: 'debug', label: 'Debugging Lab', icon: 'debug-alt' },
        { v: 'interview', label: 'Interview Academy', icon: 'comment-discussion' },
        { v: 'projects', label: 'Projects', icon: 'rocket' }
    ]],
    ['CAREER', [
        { v: 'certs', label: 'Certifications', icon: 'verified', planned: true },
        { v: 'portfolio', label: 'Portfolio', icon: 'github' },
        { v: 'career', label: 'Career Readiness', icon: 'briefcase' },
        { v: 'skills', label: 'Skill Analytics', icon: 'graph' }
    ]],
    ['SYSTEM', [
        { v: 'tools', label: 'Toolchains', icon: 'tools' },
        { v: 'settings', label: 'Settings', icon: 'settings-gear' }
    ]]
];

/** The Academy hub: left navigation + the current view. Lessons open beside the editor. */
@injectable()
export class HubWidget extends ReactWidget {
    @inject(AcademyState) protected s!: AcademyState;
    @inject(AcademyNav) protected nav!: AcademyNav;

    @postConstruct()
    protected init(): void {
        this.id = HUB_ID;
        this.title.label = 'Academy';
        this.title.caption = 'MURAYON Academy';
        this.title.iconClass = codicon('mortar-board');
        this.title.closable = false;
        this.addClass('acad');
        this.toDispose.push(this.s.onChange(() => this.update()));
        this.update();
    }

    private active(i: NavItem): boolean {
        const v = this.s.view;
        if (i.v === 'courses') {
            const cur = v.v === 'course' ? (this.s.course(v.id)?.track === 'cs' ? 'cs' : '') : v.v === 'courses' ? (v.track ?? '') : undefined;
            return cur === (i.track ?? '');
        }
        if (i.v === 'projects') { return v.v === 'projects' || v.v === 'project'; }
        return v.v === i.v;
    }

    protected render(): React.ReactNode {
        const ctx: Ctx = { s: this.s, nav: this.nav };
        return <div className='acad-hub'>
            <nav className='acad-nav'>
                <div className='acad-brand'><Mark size={18} /><span className='acad-brand-n'>MURAYON</span><span className='acad-brand-s'>ACADEMY</span></div>
                {NAV.map(([group, items]) => <div key={group} className='acad-nav-group'>
                    <div className='acad-nav-label'>{group}</div>
                    {items.map(i => <button key={i.label} className={`acad-nav-item ${this.active(i) ? 'on' : ''}`}
                        onClick={() => this.s.go(i.v === 'courses' ? { v: 'courses', track: i.track } : { v: i.v } as View)}>
                        <Icon name={i.icon} /><span>{i.label}</span>{i.planned && <Pill kind='planned'>PLANNED</Pill>}
                    </button>)}
                </div>)}
                <div className='acad-nav-foot'>Content {this.s.cat.version}</div>
            </nav>
            <main className='acad-main'>{this.body(ctx)}</main>
        </div>;
    }

    private body(ctx: Ctx): React.ReactNode {
        if (this.s.error) { return <div className='acad-empty'>Could not load the Academy: {this.s.error}</div>; }
        if (!this.s.ready) { return <div className='acad-empty'>Loading…</div>; }
        const v = this.s.view;
        switch (v.v) {
            case 'overview': return <OverviewView {...ctx} />;
            case 'courses': return <CoursesView {...ctx} track={v.track} />;
            case 'course': return <CourseView key={v.id} {...ctx} id={v.id} />;
            case 'review': return <ReviewView {...ctx} />;
            case 'challenges': return <ChallengesView {...ctx} />;
            case 'debug': return <DebugView {...ctx} />;
            case 'interview': return <InterviewView {...ctx} />;
            case 'projects': return <ProjectsView {...ctx} />;
            case 'project': return <ProjectView key={v.id} {...ctx} id={v.id} />;
            case 'specializations': return <SpecsView {...ctx} />;
            case 'certs': return <CertsView {...ctx} />;
            case 'portfolio': return <PortfolioView {...ctx} />;
            case 'career': return <CareerView {...ctx} />;
            case 'skills': return <SkillsView {...ctx} />;
            case 'tools': return <ToolsView {...ctx} />;
            case 'settings': return <SettingsView {...ctx} />;
        }
    }
}
