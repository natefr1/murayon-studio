import { injectable } from '@theia/core/shared/inversify';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';

/**
 * Theia hides the whole top panel when the menu bar is compact or hidden.
 * MURAYON's top bar lives in that panel, so it always stays visible; the menu
 * itself is still compact (opened from the side rail).
 */
@injectable()
export class MurayonShell extends ApplicationShell {
    protected override setTopPanelVisibility(_preference: string): void {
        this.topPanel.setHidden(false);
    }
}
