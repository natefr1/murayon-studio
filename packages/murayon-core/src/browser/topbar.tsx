import { ReactNode } from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { Wordmark } from './brand.js';
import { ProjectService } from './project-service.js';

export const TOPBAR_ID = 'murayon.topbar';

/**
 * Title strip. Deliberately has no buttons: on the desktop the whole strip is
 * the window's drag handle (window controls sit at its right). Actions live in
 * the rail (see rail-actions.tsx).
 */
@injectable()
export class TopBar extends ReactWidget {
    @inject(ProjectService) protected proj!: ProjectService;

    @postConstruct()
    protected init(): void {
        this.id = TOPBAR_ID;
        this.addClass('mu-topbar');
        this.toDispose.push(this.proj.onChange(() => this.update()));
        this.update();
    }

    protected render(): ReactNode {
        const p = this.proj.state;
        const name = p.manifest?.name ?? p.root?.path.base;
        return <div className='mu-strip'>
            <Wordmark />
            {name && <span className='mu-strip-project'><span className='mu-strip-dot'>·</span>{name}</span>}
        </div>;
    }
}
