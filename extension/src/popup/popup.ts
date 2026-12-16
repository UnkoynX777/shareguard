import type { ExtensionRules, PopupSnapshot, ProcessView, ShareStatus } from "../shared/types";
import { browserAdapter } from "../platform/browser/adapters";
import { localizeDocument, t } from "../shared/i18n";
import { selectProfile } from "../shared/profiles";
import { el, required, setSwitch, showToast } from "../ui/dom";
import {
  RELEASES_URL,
  avatarHue,
  displayName,
  guideUrl,
  sections,
  siteName,
  statusView,
  type AppSections,
} from "../ui/presentation";

const MUTE_COMMAND = "mute-share";

interface RowView {
  id: string;
  item: HTMLLIElement;
  avatar: HTMLSpanElement;
  letter: HTMLSpanElement;
  icon: HTMLImageElement;
  meter: HTMLSpanElement;
  fill: HTMLSpanElement;
  name: HTMLSpanElement;
  meta: HTMLSpanElement;
  group: HTMLDivElement;
  allow: HTMLButtonElement;
  block: HTMLButtonElement;
}

interface SectionView {
  root: HTMLElement;
  count: HTMLSpanElement;
  list: HTMLUListElement;
}

const adapter = browserAdapter();
const port = adapter.connect("popup");
const main = required<HTMLElement>(".popup");
const protection = required<HTMLButtonElement>("#protection");
const statusCard = required<HTMLElement>("#status");
const statusTitle = required<HTMLElement>("#status-title");
const statusDetail = required<HTMLElement>("#status-detail");
const problem = required<HTMLElement>("#problem");
const problemText = required<HTMLElement>("#problem-text");
const problemAction = required<HTMLButtonElement>("#problem-action");
const share = required<HTMLElement>("#share");
const shareList = required<HTMLUListElement>("#share-list");
const muteHint = required<HTMLElement>("#mute-hint");
const mute = required<HTMLButtonElement>("#mute");
const notices = required<HTMLElement>("#notices");
const profileSelect = required<HTMLSelectElement>("#profile");
const search = required<HTMLInputElement>("#search");
const apps = required<HTMLElement>("#apps");
const showAll = required<HTMLButtonElement>("#show-all");
const settings = required<HTMLButtonElement>("#open-settings");
const help = required<HTMLAnchorElement>("#help");
const diagnostics = required<HTMLElement>("#diagnostics");
const toast = required<HTMLElement>("#toast");

let current: PopupSnapshot | null = null;
let wasApplying = false;
let appliedToast = "";
let profileKey = "";
let shortcut = "";
const pending = new Set<string>();
const icons: Record<string, string> = {};
let levels: Record<string, number> = {};
const rows = new Map<string, RowView>();
const sectionViews: Record<keyof AppSections, SectionView> = {
  playing: sectionView("sectionPlaying"),
  blocked: sectionView("sectionBlocked"),
  others: sectionView("sectionOthers"),
};
const empty = el("p", { class: "empty" });

function sectionView(title: "sectionPlaying" | "sectionBlocked" | "sectionOthers"): SectionView {
  const count = el("span", { class: "count" });
  const heading = el("h2", { class: "section-title" }, t(title), " ", count);
  const list = el("ul", { class: "app-list" });
  const root = el("section", {}, heading, list);
  const id = `section-${title}`;
  heading.id = id;
  list.setAttribute("aria-labelledby", id);
  return { root, count, list };
}

function sendRules(next: ExtensionRules): void {
  port.postMessage({ type: "set-rules", rules: next });
}

function setBlocked(id: string, blocked: boolean): void {
  if (!current) return;
  const set = new Set(current.rules.blockedApplications);
  if (set.has(id) === blocked) return;
  if (blocked) set.add(id);
  else set.delete(id);
  pending.add(id);
  sendRules({ ...current.rules, blockedApplications: [...set] });
}

function createRow(id: string): RowView {
  const letter = el("span");
  const icon = el("img", { alt: "", width: "24", height: "24", draggable: "false" });
  icon.hidden = true;
  const avatar = el("span", { class: "avatar", "aria-hidden": "true" }, letter, icon);
  const name = el("span", { class: "app-name" });
  const meta = el("span", { class: "app-meta" });
  const fill = el("span", { class: "meter-fill" });
  const meter = el("span", { class: "meter", "aria-hidden": "true" }, fill);
  const allow = el("button", { type: "button", role: "radio", "data-value": "allowed" }, t("allowed"));
  const block = el("button", { type: "button", role: "radio", "data-value": "blocked" }, t("blocked"));
  const group = el("div", { class: "segmented", role: "radiogroup" }, allow, block);
  allow.addEventListener("click", () => {
    setBlocked(id, false);
  });
  block.addEventListener("click", () => {
    setBlocked(id, true);
  });
  group.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const toBlocked = allow.getAttribute("aria-checked") === "true";
    setBlocked(id, toBlocked);
    (toBlocked ? block : allow).focus();
  });
  const item = el("li", { class: "app" }, avatar, el("div", { class: "app-text" }, name, meta, meter), group);
  return { id, item, avatar, letter, icon, meter, fill, name, meta, group, allow, block };
}

function updateIcon(row: RowView): void {
  const url = icons[row.id];
  row.avatar.classList.toggle("has-icon", Boolean(url));
  row.icon.hidden = !url;
  row.letter.hidden = Boolean(url);
  if (url && row.icon.getAttribute("src") !== url) row.icon.src = url;
}

function updateMeter(row: RowView): void {
  const level = levels[row.id] ?? 0;
  row.meter.style.visibility = level > 0 ? "visible" : "hidden";
  row.fill.style.transform = `scaleX(${String(level / 100)})`;
}

function updateRow(row: RowView, app: ProcessView, blocked: boolean, closed: boolean): void {
  const label = displayName(app);
  row.letter.textContent = label.slice(0, 1).toUpperCase();
  row.avatar.style.background = `hsl(${String(avatarHue(app.id))} 52% 42%)`;
  updateIcon(row);
  updateMeter(row);
  row.item.dataset.blocked = String(blocked);
  row.name.textContent = label;
  row.name.title = app.executable;
  row.meta.replaceChildren();
  if (closed) {
    row.meta.append(t("appClosed"));
  } else if (app.audioActive) {
    row.meta.append(el("span", { class: "eq", "aria-hidden": "true" }, el("i"), el("i"), el("i")), t("appPlaying"));
  } else {
    row.meta.append(app.executable);
  }
  row.item.dataset.closed = String(closed);
  row.item.dataset.pending = String(pending.has(app.id));
  row.group.setAttribute("aria-label", t("appChoice", label));
  row.allow.setAttribute("aria-checked", String(!blocked));
  row.block.setAttribute("aria-checked", String(blocked));
  row.allow.tabIndex = blocked ? -1 : 0;
  row.block.tabIndex = blocked ? 0 : -1;
}

function renderApps(snapshot: PopupSnapshot): void {
  const { rules, processes, status } = snapshot;
  const focused = document.activeElement;
  const grouped = sections(processes, rules.blockedApplications, search.value);
  const blocked = new Set(rules.blockedApplications);
  const running = new Set(processes.map((app) => app.id));
  const seen = new Set<string>();
  let total = 0;
  for (const key of Object.keys(sectionViews) as (keyof AppSections)[]) {
    const view = sectionViews[key];
    const list = grouped[key];
    total += list.length;
    view.count.textContent = String(list.length);
    view.root.hidden = list.length === 0;
    list.forEach((app, index) => {
      seen.add(app.id);
      let row = rows.get(app.id);
      if (!row) {
        row = createRow(app.id);
        rows.set(app.id, row);
      }
      updateRow(row, app, blocked.has(app.id), !running.has(app.id));
      if (view.list.children[index] !== row.item) view.list.insertBefore(row.item, view.list.children[index] ?? null);
    });
  }
  for (const [id, row] of rows) {
    if (!seen.has(id)) {
      row.item.remove();
      rows.delete(id);
    }
  }
  if (apps.firstElementChild?.classList.contains("skeleton")) {
    apps.replaceChildren(sectionViews.playing.root, sectionViews.blocked.root, sectionViews.others.root, empty);
  }
  empty.hidden = total > 0;
  const query = search.value.trim();
  empty.textContent = !status.nativeConnected
    ? t("emptyNoHelper")
    : query
      ? t("emptyNoMatch", query)
      : t("emptyNoApps");
  if (focused instanceof HTMLElement && focused !== document.activeElement && focused.isConnected) focused.focus();
}

function renderShare(rules: ExtensionRules, status: ShareStatus): void {
  share.hidden = !status.sharing || status.shares.length === 0;
  if (share.hidden) return;
  shareList.replaceChildren(
    ...status.shares.map((item) => {
      const stop = el("button", { class: "button", type: "button" }, t("stopShare"));
      stop.addEventListener("click", () => {
        port.postMessage({ type: "stop-share", tabId: item.tabId, origin: item.origin });
      });
      return el("li", {}, el("span", { class: "site" }, siteName(item.origin)), stop);
    }),
  );
  mute.textContent = rules.shareMuted ? t("unmuteShare") : t("muteShare");
  mute.className = rules.shareMuted ? "button primary mute" : "button danger mute";
  mute.setAttribute("aria-pressed", String(rules.shareMuted));
  muteHint.textContent = shortcut ? t("muteShortcut", shortcut) : "";
}

function renderProblem(status: ShareStatus): void {
  const actionable = status.problem === "helper-missing" || status.problem === "helper-outdated";
  const text = status.lastError;
  problem.hidden = !text;
  if (!text) return;
  problemText.textContent = text;
  problem.dataset.tone = actionable ? "danger" : "warning";
  problemAction.hidden = !actionable;
  problemAction.textContent = status.problem === "helper-outdated" ? t("actionUpdate") : t("actionInstall");
  problemAction.className = "button primary";
}

function renderProfiles(rules: ExtensionRules): void {
  const key = JSON.stringify(rules.profiles.map((profile) => [profile.id, profile.name]));
  if (key !== profileKey) {
    profileKey = key;
    profileSelect.replaceChildren(
      ...rules.profiles.map((profile) => el("option", { value: profile.id }, profile.name)),
    );
  }
  if (profileSelect.value !== rules.activeProfile) profileSelect.value = rules.activeProfile;
}

function renderNotices(status: ShareStatus): void {
  notices.replaceChildren(
    ...status.notices.map((text) => el("div", { class: "banner", "data-tone": "info" }, el("p", {}, text))),
  );
}

function renderDiagnostics(status: ShareStatus): void {
  const helper = status.helperStats;
  const playback = status.playbackStats;
  diagnostics.hidden = !status.sharing || !helper;
  if (!helper) return;
  const underruns = helper.underruns + (playback?.underruns ?? 0);
  diagnostics.textContent = t("diagnosticsShare", helper.queueMs, playback?.bufferedMs ?? 0, underruns);
}

function render(): void {
  if (!current) return;
  const { rules, status } = current;
  main.setAttribute("aria-busy", "false");
  setSwitch(protection, rules.protectionEnabled);
  setSwitch(showAll, rules.showAllProcesses);
  const view = statusView(rules, status);
  statusCard.dataset.tone = view.tone;
  statusTitle.textContent = view.title;
  statusDetail.textContent = view.detail;
  if (wasApplying && !status.applying) {
    pending.clear();
    if (!status.lastError) showToast(toast, appliedToast || t("toastApplied"));
    appliedToast = "";
  }
  wasApplying = status.applying;
  renderProblem(status);
  renderShare(rules, status);
  renderNotices(status);
  renderProfiles(rules);
  renderApps(current);
  renderDiagnostics(status);
}

protection.addEventListener("click", () => {
  if (current) sendRules({ ...current.rules, protectionEnabled: !current.rules.protectionEnabled });
});

showAll.addEventListener("click", () => {
  if (current) sendRules({ ...current.rules, showAllProcesses: !current.rules.showAllProcesses });
});

mute.addEventListener("click", () => {
  if (!current) return;
  const muted = !current.rules.shareMuted;
  sendRules({ ...current.rules, shareMuted: muted });
  showToast(toast, muted ? t("toastMuted") : t("toastUnmuted"));
});

problemAction.addEventListener("click", () => {
  if (current?.status.problem === "helper-outdated") void adapter.openTab(RELEASES_URL);
  else void adapter.openTab(adapter.getRuntimeUrl("onboarding.html"));
});

profileSelect.addEventListener("change", () => {
  if (!current) return;
  const next = selectProfile(current.rules, profileSelect.value);
  const name = next.profiles.find((profile) => profile.id === next.activeProfile)?.name ?? "";
  appliedToast = t("toastProfile", name);
  if (!current.status.nativeConnected) showToast(toast, appliedToast);
  sendRules(next);
});

settings.addEventListener("click", () => {
  void adapter.openOptionsPage();
});

search.addEventListener("input", () => {
  if (current) renderApps(current);
});

search.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && search.value) {
    event.preventDefault();
    search.value = "";
    if (current) renderApps(current);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.target instanceof HTMLInputElement) return;
  event.preventDefault();
  search.focus();
});

port.onMessage.addListener((message: unknown) => {
  if (!message || typeof message !== "object") return;
  const state = message as {
    type?: string;
    state?: PopupSnapshot;
    icons?: Record<string, string>;
    levels?: Record<string, number>;
  };
  if (state.type === "state" && state.state) {
    current = state.state;
    render();
  } else if (state.type === "icons" && state.icons) {
    Object.assign(icons, state.icons);
    for (const row of rows.values()) updateIcon(row);
  } else if (state.type === "levels" && state.levels) {
    levels = state.levels;
    for (const row of rows.values()) updateMeter(row);
  }
});

localizeDocument();
help.href = guideUrl("TROUBLESHOOTING");
void adapter
  .commandShortcut(MUTE_COMMAND)
  .then((keys) => {
    shortcut = keys;
    if (current) render();
  })
  .catch(() => undefined);
port.postMessage({ type: "get-state" });
