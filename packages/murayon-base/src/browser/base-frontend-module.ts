import { ContainerModule, inject, injectable } from '@theia/core/shared/inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { MonacoThemingService } from '@theia/monaco/lib/browser/monaco-theming-service';
import { MURAYON_THEMES } from './theme.js';

/** Registers the MURAYON Graphite / Porcelain themes in every MURAYON app. */
@injectable()
export class ThemeReg implements FrontendApplicationContribution {
    @inject(MonacoThemingService) protected theming!: MonacoThemingService;
    initialize(): void {
        for (const t of MURAYON_THEMES) { this.theming.registerParsedTheme(t); }
    }
}

export default new ContainerModule(bind => {
    bind(ThemeReg).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(ThemeReg);
});
