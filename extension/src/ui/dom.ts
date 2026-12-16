export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (name === "class") element.className = value;
    else element.setAttribute(name, value);
  }
  element.append(...children);
  return element;
}

export function required<T extends Element>(selector: string, type?: new () => T): T {
  const element = document.querySelector(selector);
  if (type && !(element instanceof type)) throw new Error(`Unexpected element ${selector}`);
  if (!element) throw new Error(`Missing element ${selector}`);
  return element as T;
}

export function setSwitch(element: HTMLElement, on: boolean): void {
  element.setAttribute("aria-checked", String(on));
}

export function showToast(element: HTMLElement, text: string): void {
  element.textContent = text;
  element.dataset.visible = "true";
  window.clearTimeout(Number(element.dataset.timer));
  element.dataset.timer = String(
    window.setTimeout(() => {
      element.dataset.visible = "false";
    }, 1800),
  );
}
