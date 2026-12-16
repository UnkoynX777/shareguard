import { browserAdapter } from "../platform/browser/adapters";
import { localizeDocument, t } from "../shared/i18n";
import type { PopupSnapshot } from "../shared/types";
import { el, required, setSwitch, showToast } from "../ui/dom";
import { diagnosticFacts } from "../ui/presentation";
import { watchState } from "./state-port";

const adapter = browserAdapter();
const protect = required<HTMLButtonElement>("#protect");
const showAll = required<HTMLButtonElement>("#show-all");
const blockedList = required<HTMLUListElement>("#blocked");
const blockedNone = required<HTMLElement>("#blocked-none");
const shortcutText = required<HTMLElement>("#shortcut");
const diagnostics = required<HTMLElement>("#diagnostics");
const copy = required<HTMLButtonElement>("#copy");
const toast = required<HTMLElement>("#toast");

let current: PopupSnapshot | null = null;

function render(state: PopupSnapshot): void {
  current = state;
  const { rules } = state;
  setSwitch(protect, rules.protectionEnabled);
  setSwitch(showAll, rules.showAllProcesses);
  blockedNone.hidden = rules.blockedApplications.length > 0;
  blockedList.replaceChildren(
    ...[...rules.blockedApplications].sort().map((id) => {
      const remove = el("button", { class: "button", type: "button" }, t("optionsRemove"));
      remove.setAttribute("aria-label", `${t("optionsRemove")} ${id}`);
      remove.addEventListener("click", () => {
        if (!current) return;
        connection.send({
          ...current.rules,
          blockedApplications: current.rules.blockedApplications.filter((item) => item !== id),
        });
      });
      return el("li", {}, el("span", {}, id), remove);
    }),
  );
  diagnostics.replaceChildren(
    ...diagnosticFacts(state, adapter.extensionVersion()).flatMap(([key, value]) => [
      el("dt", {}, t(key)),
      el("dd", {}, value),
    ]),
  );
}

const connection = watchState(render);

protect.addEventListener("click", () => {
  if (current) connection.send({ ...current.rules, protectionEnabled: !current.rules.protectionEnabled });
});

showAll.addEventListener("click", () => {
  if (current) connection.send({ ...current.rules, showAllProcesses: !current.rules.showAllProcesses });
});

copy.addEventListener("click", () => {
  if (!current) return;
  const text = diagnosticFacts(current, adapter.extensionVersion())
    .map(([key, value]) => `${t(key)}: ${value}`)
    .join("\n");
  void navigator.clipboard.writeText(text).then(() => {
    showToast(toast, t("optionsCopied"));
  });
});

localizeDocument();
void adapter
  .commandShortcut("mute-share")
  .then((keys) => {
    shortcutText.textContent = t("optionsShortcutMute", keys || t("optionsShortcutNone"));
  })
  .catch(() => undefined);
