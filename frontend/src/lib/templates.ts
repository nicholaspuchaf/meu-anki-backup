// Shared with the Rust MCP tools: the editor and the skill see the same catalog.
import catalog from '../../../backend/core/resources/flashcard-templates.json';
import type { MessageKey } from './i18n';

export { catalog };
export type TemplateId = keyof typeof catalog.templates;
export const templateIds = Object.keys(catalog.templates) as [TemplateId, ...TemplateId[]];
export const templateLabels = Object.fromEntries(
  templateIds.map((id) => [id, catalog.templates[id].labelKey])
) as Record<TemplateId, MessageKey>;
