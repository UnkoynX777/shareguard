import english from "../../public/_locales/en/messages.json";

export type MessageKey = keyof typeof english;

interface CatalogEntry {
  message: string;
  placeholders?: Record<string, { content: string }>;
}

interface I18nApi {
  getMessage(key: string, substitutions?: string[]): string;
  getUILanguage?(): string;
}

function api(): I18nApi | undefined {
  const root = globalThis as { browser?: { i18n?: I18nApi }; chrome?: { i18n?: I18nApi } };
  return root.browser?.i18n ?? root.chrome?.i18n;
}

export function format(entry: CatalogEntry, values: string[]): string {
  return entry.message.replace(/\$([A-Za-z_]+)\$/g, (whole, name: string) => {
    const content = entry.placeholders?.[name.toLowerCase()]?.content;
    if (!content) return whole;
    return content.replace(/\$(\d)/g, (_match, index: string) => values[Number(index) - 1] ?? "");
  });
}

function browserMessage(key: MessageKey, values: string[]): string {
  try {
    return api()?.getMessage(key, values) ?? "";
  } catch {
    return "";
  }
}

export function t(key: MessageKey, ...substitutions: (string | number)[]): string {
  const values = substitutions.map(String);
  return browserMessage(key, values) || format((english as Record<string, CatalogEntry>)[key], values);
}

export function uiLanguage(): string {
  return api()?.getUILanguage?.() ?? "en";
}

export function localizeDocument(root: ParentNode = document): void {
  for (const element of root.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = t(element.dataset.i18n as MessageKey);
  }
  for (const element of root.querySelectorAll<HTMLElement>("[data-i18n-placeholder]")) {
    element.setAttribute("placeholder", t(element.dataset.i18nPlaceholder as MessageKey));
  }
  for (const element of root.querySelectorAll<HTMLElement>("[data-i18n-label]")) {
    element.setAttribute("aria-label", t(element.dataset.i18nLabel as MessageKey));
  }
  document.documentElement.lang = uiLanguage();
}
