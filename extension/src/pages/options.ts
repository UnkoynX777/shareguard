import { browserAdapter } from "../platform/browser/adapters";
import { localizeDocument, t } from "../shared/i18n";
import { MAX_PROFILES, addProfile, removeProfile, renameProfile, selectProfile } from "../shared/profiles";
import type { ExtensionRules, PopupSnapshot, Profile } from "../shared/types";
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
const profileList = required<HTMLUListElement>("#profiles");
const addForm = required<HTMLFormElement>("#add-profile");
const newProfile = required<HTMLInputElement>("#new-profile");
const profileLimit = required<HTMLElement>("#profile-limit");

interface ProfileRow {
  item: HTMLLIElement;
  name: HTMLInputElement;
  count: HTMLSpanElement;
  use: HTMLButtonElement;
  active: HTMLSpanElement;
  remove: HTMLButtonElement;
}

const profileRows = new Map<string, ProfileRow>();

let current: PopupSnapshot | null = null;

function update(change: (rules: ExtensionRules) => ExtensionRules): void {
  if (current) connection.send(change(current.rules));
}

function createProfileRow(id: string): ProfileRow {
  const name = el("input", { type: "text", maxlength: "32" });
  name.setAttribute("aria-label", t("optionsProfileName"));
  name.addEventListener("change", () => {
    update((rules) => renameProfile(rules, id, name.value));
  });
  const count = el("span", { class: "count" });
  const use = el("button", { class: "button", type: "button" }, t("optionsProfileUse"));
  use.addEventListener("click", () => {
    update((rules) => selectProfile(rules, id));
  });
  const active = el("span", { class: "badge" }, t("optionsProfileActive"));
  const remove = el("button", { class: "button quiet", type: "button" }, t("optionsProfileDelete"));
  remove.addEventListener("click", () => {
    update((rules) => removeProfile(rules, id));
  });
  const item = el("li", {}, name, count, use, active, remove);
  return { item, name, count, use, active, remove };
}

function renderProfiles(rules: ExtensionRules): void {
  const seen = new Set<string>();
  rules.profiles.forEach((profile: Profile, index) => {
    seen.add(profile.id);
    let row = profileRows.get(profile.id);
    if (!row) {
      row = createProfileRow(profile.id);
      profileRows.set(profile.id, row);
    }
    const isActive = profile.id === rules.activeProfile;
    const blocked = isActive ? rules.blockedApplications.length : profile.blocked.length;
    if (document.activeElement !== row.name) row.name.value = profile.name;
    row.count.textContent = blocked === 1 ? t("optionsProfileBlockedOne") : t("optionsProfileBlocked", blocked);
    row.item.dataset.active = String(isActive);
    row.use.hidden = isActive;
    row.active.hidden = !isActive;
    row.remove.disabled = rules.profiles.length <= 1;
    row.remove.setAttribute("aria-label", `${t("optionsProfileDelete")} ${profile.name}`);
    row.use.setAttribute("aria-label", `${t("optionsProfileUse")} ${profile.name}`);
    if (profileList.children[index] !== row.item)
      profileList.insertBefore(row.item, profileList.children[index] ?? null);
  });
  for (const [id, row] of profileRows) {
    if (!seen.has(id)) {
      row.item.remove();
      profileRows.delete(id);
    }
  }
  const full = rules.profiles.length >= MAX_PROFILES;
  newProfile.disabled = full;
  profileLimit.hidden = !full;
  profileLimit.textContent = t("optionsProfileLimit", MAX_PROFILES);
}

function render(state: PopupSnapshot): void {
  current = state;
  const { rules } = state;
  renderProfiles(rules);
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

addForm.addEventListener("submit", (event) => {
  event.preventDefault();
  update((rules) => addProfile(rules, newProfile.value));
  newProfile.value = "";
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
