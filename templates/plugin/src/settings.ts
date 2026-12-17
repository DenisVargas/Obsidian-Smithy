import { type App, PluginSettingTab, Setting } from "obsidian";
import type {{className}} from "./main";

export interface PluginSettings {
	greeting: string;
}

export const DEFAULT_SETTINGS: PluginSettings = {
	greeting: "Hello from the dev vault!",
};

export class SettingTab extends PluginSettingTab {
	private readonly plugin: {{className}};

	constructor(app: App, plugin: {{className}}) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName("Greeting")
			.setDesc('Text shown by the "Say hello" command.')
			.addText((text) =>
				text.setValue(this.plugin.settings.greeting).onChange(async (value) => {
					this.plugin.settings.greeting = value;
					await this.plugin.saveSettings();
				}),
			);
	}
}
