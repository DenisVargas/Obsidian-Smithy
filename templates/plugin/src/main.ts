import { Notice, Plugin } from "obsidian";
import { DEFAULT_SETTINGS, type PluginSettings, SettingTab } from "./settings";

export default class {{className}} extends Plugin {
	settings: PluginSettings = { ...DEFAULT_SETTINGS };

	override async onload(): Promise<void> {
		await this.loadSettings();
		this.addSettingTab(new SettingTab(this.app, this));

		this.addCommand({
			id: "say-hello",
			name: "Say hello",
			callback: () => new Notice(this.settings.greeting),
		});

		// Work that reads the vault (files, folders, metadata) must wait for the layout:
		// during onload the vault index may still be incomplete.
		this.app.workspace.onLayoutReady(() => {
			console.debug(`[${this.manifest.id}] loaded`);
		});
	}

	override onunload(): void {
		// Anything registered with this.register*/addCommand is cleaned up automatically.
	}

	async loadSettings(): Promise<void> {
		this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}
