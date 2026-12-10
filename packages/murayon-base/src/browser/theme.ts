/**
 * MURAYON design tokens expressed as VS Code-format color themes, so editors,
 * terminals, Theia chrome and installed VS Code extensions all read one palette.
 * Spec: docs/design-system.md.
 */

// Graphite scale (dark) — low-chroma, slightly cool.
const g = {
    g0: '#0e0f11', // title bar, activity bar
    g1: '#121315', // side bars, panels
    g2: '#16171a', // editor
    g3: '#1c1d21', // raised: inputs, hovers, dropdowns
    g4: '#24262b', // borders strong
    line: '#222428', // hairlines
    t0: '#e6e7ea', // primary text
    t1: '#a9adb6', // secondary text
    t2: '#70747d', // tertiary / disabled
    acc: '#7ea6e0', // signal blue — the only accent
    accDim: '#2c3a50',
    ok: '#6fbf8a',
    warn: '#d9a95b',
    err: '#e07474'
};

const darkColors: Record<string, string> = {
    'foreground': g.t1,
    'descriptionForeground': g.t2,
    'focusBorder': g.acc + '99',
    'widget.border': g.line,
    'widget.shadow': '#00000066',
    'selection.background': g.accDim,
    'icon.foreground': g.t1,
    'errorForeground': g.err,

    'titleBar.activeBackground': g.g0,
    'titleBar.inactiveBackground': g.g0,
    'titleBar.activeForeground': g.t1,
    'titleBar.border': g.line,
    'menubar.selectionBackground': g.g3,
    'menu.background': g.g3,
    'menu.foreground': g.t0,
    'menu.selectionBackground': g.accDim,
    'menu.separatorBackground': g.line,
    'menu.border': g.g4,

    'activityBar.background': g.g0,
    'activityBar.foreground': g.t0,
    'activityBar.inactiveForeground': g.t2,
    'activityBar.activeBorder': g.acc,
    'activityBar.border': g.line,
    'activityBarBadge.background': g.acc,
    'activityBarBadge.foreground': g.g0,

    'sideBar.background': g.g1,
    'sideBar.foreground': g.t1,
    'sideBar.border': g.line,
    'sideBarTitle.foreground': g.t1,
    'sideBarSectionHeader.background': g.g1,
    'sideBarSectionHeader.foreground': g.t1,
    'sideBarSectionHeader.border': g.line,

    'editor.background': g.g2,
    'editor.foreground': g.t0,
    'editorLineNumber.foreground': '#4a4e56',
    'editorLineNumber.activeForeground': g.t1,
    'editorCursor.foreground': g.acc,
    'editor.selectionBackground': '#2e3b52',
    'editor.inactiveSelectionBackground': '#252b36',
    'editor.lineHighlightBackground': '#1b1c20',
    'editor.lineHighlightBorder': '#00000000',
    'editor.findMatchBackground': '#5a4a2a',
    'editor.findMatchHighlightBackground': '#3b3324',
    'editorIndentGuide.background1': '#24262b',
    'editorIndentGuide.activeBackground1': '#3a3d44',
    'editorWhitespace.foreground': '#2e3036',
    'editorRuler.foreground': '#24262b',
    'editorBracketMatch.background': '#2c3a5055',
    'editorBracketMatch.border': '#7ea6e077',
    'editorGutter.background': g.g2,
    'editorWidget.background': g.g3,
    'editorWidget.border': g.g4,
    'editorSuggestWidget.background': g.g3,
    'editorSuggestWidget.border': g.g4,
    'editorSuggestWidget.selectedBackground': g.accDim,
    'editorHoverWidget.background': g.g3,
    'editorHoverWidget.border': g.g4,
    'editorError.foreground': g.err,
    'editorWarning.foreground': g.warn,
    'editorInfo.foreground': g.acc,
    'editorGroupHeader.tabsBackground': g.g1,
    'editorGroupHeader.tabsBorder': g.line,
    'editorGroup.border': g.line,

    'tab.activeBackground': g.g2,
    'tab.inactiveBackground': g.g1,
    'tab.activeForeground': g.t0,
    'tab.inactiveForeground': g.t2,
    'tab.border': g.line,
    'tab.activeBorderTop': g.acc,
    'tab.unfocusedActiveBorderTop': '#3a3d44',
    'tab.hoverBackground': g.g3,

    'panel.background': g.g1,
    'panel.border': g.line,
    'panelTitle.activeForeground': g.t0,
    'panelTitle.inactiveForeground': g.t2,
    'panelTitle.activeBorder': g.acc,

    'statusBar.background': g.g0,
    'statusBar.foreground': g.t1,
    'statusBar.border': g.line,
    'statusBar.noFolderBackground': g.g0,
    'statusBar.debuggingBackground': '#3b2f1c',
    'statusBar.debuggingForeground': g.t0,
    'statusBarItem.hoverBackground': g.g3,
    'statusBarItem.remoteBackground': g.g0,
    'statusBarItem.remoteForeground': g.t1,

    'input.background': g.g3,
    'input.foreground': g.t0,
    'input.border': g.g4,
    'input.placeholderForeground': g.t2,
    'inputOption.activeBorder': g.acc,
    'dropdown.background': g.g3,
    'dropdown.border': g.g4,
    'dropdown.foreground': g.t0,
    'checkbox.background': g.g3,
    'checkbox.border': g.g4,

    'button.background': '#2f4a72',
    'button.foreground': '#f2f4f8',
    'button.hoverBackground': '#375683',
    'button.secondaryBackground': g.g3,
    'button.secondaryForeground': g.t0,
    'button.secondaryHoverBackground': g.g4,

    'list.activeSelectionBackground': '#253246',
    'list.activeSelectionForeground': g.t0,
    'list.inactiveSelectionBackground': '#1f2329',
    'list.hoverBackground': '#1b1d21',
    'list.focusOutline': g.acc + '88',
    'list.highlightForeground': g.acc,
    'tree.indentGuidesStroke': '#2c2f35',

    'quickInput.background': g.g3,
    'quickInputList.focusBackground': '#253246',
    'pickerGroup.border': g.line,
    'pickerGroup.foreground': g.acc,

    'scrollbarSlider.background': '#ffffff14',
    'scrollbarSlider.hoverBackground': '#ffffff22',
    'scrollbarSlider.activeBackground': '#ffffff2e',
    'scrollbar.shadow': '#00000000',

    'badge.background': g.g4,
    'badge.foreground': g.t0,
    'progressBar.background': g.acc,
    'notifications.background': g.g3,
    'notifications.border': g.g4,
    'notificationCenterHeader.background': g.g3,

    'terminal.background': g.g1,
    'terminal.foreground': '#d4d6db',
    'terminalCursor.foreground': g.acc,
    'terminal.ansiBlack': '#1c1d21', 'terminal.ansiBrightBlack': '#5c606a',
    'terminal.ansiRed': '#e07474', 'terminal.ansiBrightRed': '#ee9090',
    'terminal.ansiGreen': '#8fc79a', 'terminal.ansiBrightGreen': '#a8d8b1',
    'terminal.ansiYellow': '#d9b36b', 'terminal.ansiBrightYellow': '#e8c88a',
    'terminal.ansiBlue': '#7ea6e0', 'terminal.ansiBrightBlue': '#9dbdea',
    'terminal.ansiMagenta': '#b59ce0', 'terminal.ansiBrightMagenta': '#c8b4ea',
    'terminal.ansiCyan': '#7cc6cf', 'terminal.ansiBrightCyan': '#9ad6dc',
    'terminal.ansiWhite': '#c9ccd2', 'terminal.ansiBrightWhite': '#f0f1f3',

    'gitDecoration.modifiedResourceForeground': '#d9b36b',
    'gitDecoration.untrackedResourceForeground': '#8fc79a',
    'gitDecoration.deletedResourceForeground': '#e07474',
    'gitDecoration.ignoredResourceForeground': '#5c606a',
    'textLink.foreground': g.acc,
    'textLink.activeForeground': '#9dbdea',
    'textCodeBlock.background': g.g3,
    'textBlockQuote.background': g.g3,
    'textBlockQuote.border': g.g4,
    'sash.hoverBorder': g.acc + '88'
};

const darkTokens = [
    { settings: { foreground: '#e6e7ea' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#666b74', fontStyle: 'italic' } },
    { scope: ['keyword', 'storage.type', 'storage.modifier', 'keyword.control'], settings: { foreground: '#a9b4f5' } },
    { scope: ['keyword.operator', 'punctuation'], settings: { foreground: '#9ba0aa' } },
    { scope: ['string', 'string.quoted', 'markup.inline.raw'], settings: { foreground: '#a6d2a8' } },
    { scope: ['constant.numeric', 'constant.language', 'constant.character'], settings: { foreground: '#e8bf8a' } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call'], settings: { foreground: '#86c3e6' } },
    { scope: ['entity.name.type', 'entity.name.class', 'support.type', 'support.class', 'entity.other.inherited-class'], settings: { foreground: '#8fd0c4' } },
    { scope: ['variable.parameter'], settings: { foreground: '#d9c2a0' } },
    { scope: ['variable', 'meta.definition.variable'], settings: { foreground: '#e6e7ea' } },
    { scope: ['variable.other.constant', 'variable.other.enummember'], settings: { foreground: '#e8bf8a' } },
    { scope: ['entity.name.tag'], settings: { foreground: '#a9b4f5' } },
    { scope: ['entity.other.attribute-name'], settings: { foreground: '#86c3e6' } },
    { scope: ['meta.preprocessor', 'keyword.control.directive', 'entity.name.function.preprocessor'], settings: { foreground: '#c4a7e7' } },
    { scope: ['invalid'], settings: { foreground: '#e07474' } },
    { scope: ['markup.heading'], settings: { foreground: '#e6e7ea', fontStyle: 'bold' } },
    { scope: ['markup.bold'], settings: { fontStyle: 'bold' } },
    { scope: ['markup.italic'], settings: { fontStyle: 'italic' } },
    { scope: ['markup.underline.link'], settings: { foreground: '#7ea6e0' } }
];

// Light: neutral whites, same single accent shifted darker for contrast (WCAG AA on #fff).
const l = { b0: '#ececee', b1: '#f4f4f5', b2: '#ffffff', b3: '#f0f0f2', line: '#dedfe3', t0: '#1c1e22', t1: '#4b4f57', t2: '#80848c', acc: '#2f5fa8' };

const lightColors: Record<string, string> = {
    'foreground': l.t1, 'descriptionForeground': l.t2, 'focusBorder': l.acc + '99', 'widget.border': l.line,
    'icon.foreground': l.t1, 'selection.background': '#cfdcf0',
    'titleBar.activeBackground': l.b0, 'titleBar.inactiveBackground': l.b0, 'titleBar.activeForeground': l.t1, 'titleBar.border': l.line,
    'menu.background': l.b2, 'menu.foreground': l.t0, 'menu.selectionBackground': '#dbe5f4', 'menu.border': l.line,
    'activityBar.background': l.b0, 'activityBar.foreground': l.t0, 'activityBar.inactiveForeground': l.t2,
    'activityBar.activeBorder': l.acc, 'activityBar.border': l.line,
    'activityBarBadge.background': l.acc, 'activityBarBadge.foreground': '#ffffff',
    'sideBar.background': l.b1, 'sideBar.border': l.line, 'sideBarSectionHeader.background': l.b1, 'sideBarSectionHeader.border': l.line,
    'editor.background': l.b2, 'editor.foreground': l.t0, 'editorLineNumber.foreground': '#b0b3ba', 'editorLineNumber.activeForeground': l.t1,
    'editorCursor.foreground': l.acc, 'editor.selectionBackground': '#cfdcf0', 'editor.lineHighlightBackground': '#f6f7f9',
    'editor.lineHighlightBorder': '#00000000',
    'editorWidget.background': l.b2, 'editorWidget.border': l.line,
    'editorGroupHeader.tabsBackground': l.b1, 'editorGroupHeader.tabsBorder': l.line, 'editorGroup.border': l.line,
    'tab.activeBackground': l.b2, 'tab.inactiveBackground': l.b1, 'tab.activeForeground': l.t0, 'tab.inactiveForeground': l.t2,
    'tab.border': l.line, 'tab.activeBorderTop': l.acc,
    'panel.background': l.b1, 'panel.border': l.line, 'panelTitle.activeBorder': l.acc, 'panelTitle.activeForeground': l.t0,
    'statusBar.background': l.b0, 'statusBar.foreground': l.t1, 'statusBar.border': l.line, 'statusBar.noFolderBackground': l.b0,
    'statusBarItem.hoverBackground': '#dcdde1', 'statusBarItem.remoteBackground': l.b0, 'statusBarItem.remoteForeground': l.t1,
    'input.background': l.b2, 'input.border': '#d0d2d7', 'dropdown.background': l.b2, 'dropdown.border': '#d0d2d7',
    'button.background': l.acc, 'button.foreground': '#ffffff', 'button.hoverBackground': '#28528f',
    'button.secondaryBackground': '#e4e5e8', 'button.secondaryForeground': l.t0,
    'list.activeSelectionBackground': '#dbe5f4', 'list.activeSelectionForeground': l.t0, 'list.inactiveSelectionBackground': '#e6e8ec',
    'list.hoverBackground': '#eceef1', 'list.highlightForeground': l.acc,
    'quickInput.background': l.b2, 'quickInputList.focusBackground': '#dbe5f4',
    'terminal.background': l.b1, 'terminal.foreground': l.t0, 'textLink.foreground': l.acc,
    'scrollbarSlider.background': '#00000014', 'scrollbarSlider.hoverBackground': '#00000022'
};

const lightTokens = [
    { settings: { foreground: '#1c1e22' } },
    { scope: ['comment'], settings: { foreground: '#8a8e96', fontStyle: 'italic' } },
    { scope: ['keyword', 'storage.type', 'storage.modifier'], settings: { foreground: '#4a47a8' } },
    { scope: ['string'], settings: { foreground: '#2f7a3e' } },
    { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#a35a12' } },
    { scope: ['entity.name.function', 'support.function'], settings: { foreground: '#1f63a0' } },
    { scope: ['entity.name.type', 'entity.name.class', 'support.type', 'support.class'], settings: { foreground: '#13746b' } },
    { scope: ['variable.parameter'], settings: { foreground: '#7a5320' } },
    { scope: ['entity.name.tag'], settings: { foreground: '#4a47a8' } },
    { scope: ['invalid'], settings: { foreground: '#c22e2e' } }
];

export const MURAYON_THEMES = [
    {
        id: 'murayon-dark', label: 'MURAYON Graphite', uiTheme: 'vs-dark' as const,
        json: { type: 'dark', colors: darkColors, tokenColors: darkTokens }
    },
    {
        id: 'murayon-light', label: 'MURAYON Porcelain', uiTheme: 'vs' as const,
        json: { type: 'light', colors: lightColors, tokenColors: lightTokens }
    }
];
