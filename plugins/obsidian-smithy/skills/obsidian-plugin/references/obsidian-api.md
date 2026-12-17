# Obsidian plugin API: patterns and review rules

The `obsidian` package in `node_modules/obsidian/obsidian.d.ts` is the source of truth for
signatures; read it (grep for the class or method) when unsure. This file covers the
patterns that the typings don't tell you.

## Contents

1. Lifecycle and cleanup
2. Commands
3. Settings
4. Vault and files
5. Workspace, views and editor
6. DOM and CSS
7. Mobile and desktop
8. Community plugin review rules

## 1. Lifecycle and cleanup

- `onload()` runs when the plugin is enabled (and on every Hot Reload). Keep it fast: register
  things, defer real work to `this.app.workspace.onLayoutReady(() => ...)`.
- `onunload()` runs on disable/reload. Anything registered through the helpers below is
  cleaned up automatically, so it is usually empty.
- Cleanup helpers on `Plugin` / `Component`:
  - `this.registerEvent(this.app.vault.on("modify", cb))`: Obsidian events
  - `this.registerDomEvent(el, "click", cb)`: DOM events on elements outside your own views
  - `this.registerInterval(window.setInterval(cb, ms))`: timers (use `window.setInterval` so the type is `number`)
  - `this.register(() => ...)`: any custom teardown
  - `this.addChild(component)`: child components with their own lifecycle
- Never keep references to views or leaves in module-level variables; look them up via
  `this.app.workspace.getLeavesOfType(type)`.

## 2. Commands

```ts
this.addCommand({
	id: "insert-quote", // Obsidian prefixes the plugin id automatically; don't add it
	name: "Insert quote", // sentence case, no plugin name: the palette already shows it
	editorCallback: (editor, view) => editor.replaceSelection("..."),
});
```

- `callback`: always available. `editorCallback`: only with an active editor.
- `checkCallback(checking)` / `editorCheckCallback`: return `false` when unavailable; when
  `checking` is true, only report availability and do nothing.
- Don't set default `hotkeys`: they collide with users' bindings (review rule).

## 3. Settings

The generated `src/settings.ts` already has the pattern: an interface, `DEFAULT_SETTINGS`,
`loadSettings()` merging `await this.loadData()` over the defaults, `saveSettings()` calling
`this.saveData()`, and a `PluginSettingTab` built with `new Setting(containerEl)`.

- Add a field to the interface and to `DEFAULT_SETTINGS` together; the merge in
  `loadSettings` makes old `data.json` files pick up the new default.
- `Setting` helpers: `.addText`, `.addTextArea`, `.addToggle`, `.addDropdown`, `.addSlider`,
  `.addButton`, `.addColorPicker`. Use `.setHeading()` for section headings (not `<h2>`), and
  don't add a top-level heading with the plugin name.
- `data.json` lives in the plugin folder and is gitignored.

## 4. Vault and files

- Prefer `this.app.vault` APIs over the adapter: `getMarkdownFiles()`,
  `getAbstractFileByPath(path)`, `getFileByPath(path)`, `read(file)`, `cachedRead(file)`
  (for display), `create(path, data)`, `createFolder(path)`.
- To modify a note: `this.app.vault.process(file, (data) => newData)` (atomic). Avoid
  `vault.modify` on the active file; for the open editor use the `Editor` API instead.
- Frontmatter: `this.app.fileManager.processFrontMatter(file, (fm) => { fm.tags = [...] })`.
  Don't parse or rewrite YAML by hand.
- Metadata (links, tags, headings, frontmatter): `this.app.metadataCache.getFileCache(file)`.
  Listen to `this.app.metadataCache.on("changed", ...)` instead of re-reading files.
- Paths: `normalizePath(userInput)` for anything users type. Delete with
  `this.app.fileManager.trashFile(file)` (respects the user's trash setting).
- Rename/move with `this.app.fileManager.renameFile(file, newPath)`: it updates links.

## 5. Workspace, views and editor

- Active editor: `this.app.workspace.activeEditor?.editor` or
  `this.app.workspace.getActiveViewOfType(MarkdownView)`.
- Custom view: subclass `ItemView` (`getViewType`, `getDisplayText`, `onOpen`, `onClose`),
  `this.registerView(TYPE, (leaf) => new MyView(leaf))`, then open with
  `this.app.workspace.getRightLeaf(false)?.setViewState({ type: TYPE, active: true })`.
  Don't detach your leaves in `onunload` (review rule): Obsidian restores them.
- Modals: subclass `Modal` (`onOpen` builds `this.contentEl`, `onClose` empties it);
  `SuggestModal` / `FuzzySuggestModal` for pickers.
- Ribbon: `this.addRibbonIcon("dice", "Tooltip", cb)`; status bar: `this.addStatusBarItem()`
  (desktop only).
- Markdown rendering: `this.registerMarkdownPostProcessor(...)` for reading view,
  `this.registerMarkdownCodeBlockProcessor("lang", ...)` for fenced blocks,
  `this.registerEditorExtension([...])` for CodeMirror 6 (Live Preview).
- Notices: `new Notice("text")`.

## 6. DOM and CSS

- Build DOM with Obsidian's helpers: `el.createEl("div", { text, cls })`, `el.createDiv()`,
  `el.empty()`, `setIcon(el, "icon-name")`. Don't use `innerHTML` / `outerHTML` with any
  dynamic content (review rule, XSS).
- Styles go in `src/styles.css`, never inline `style=` for things users might theme.
- Use Obsidian CSS variables (`var(--text-normal)`, `var(--background-secondary)`,
  `var(--interactive-accent)`, `var(--size-4-2)`...) so themes and dark mode work.
- Scope selectors under a plugin-specific class to avoid leaking into the app.

## 7. Mobile and desktop

- `isDesktopOnly: false` means the plugin loads on iOS/Android: no Node (`fs`, `path`,
  `child_process`) or Electron imports there. If you need them, set `isDesktopOnly: true` in
  `manifest.json`.
- `Platform.isMobile`, `Platform.isDesktopApp`, `Platform.isIosApp` for runtime checks.
- Use `requestUrl()` from `obsidian` instead of `fetch` for HTTP: it bypasses CORS.
- Avoid regex lookbehind if supporting older iOS versions.

## 8. Community plugin review rules

When the user plans to publish, keep these in mind (Obsidian's reviewers check them):

- Manifest: id without `obsidian`, description under ~250 chars ending with a period, no
  "This plugin…"/"Obsidian" filler; `minAppVersion` set honestly; `fundingUrl` only for donations.
- No `console.log` noise in production paths (use `console.debug` sparingly).
- No default hotkeys; command ids/names without the plugin id/name.
- No `innerHTML`; no global `app` (use `this.app`); no `var`; prefer `async/await`.
- Settings headings with `setHeading()`; no "Settings"/"General" heading at the top.
- Don't detach leaves in `onunload`.
- Release assets: `main.js`, `manifest.json`, `styles.css` attached to a GitHub release whose
  tag equals the manifest version (no `v`). Smithy's workflow does this.
- Submission is a PR to `obsidianmd/obsidian-releases` adding an entry to
  `community-plugins.json`; that's done by the user.
