import type { ActiveShare, ExtensionRules, PopupSnapshot, ProcessView, ShareStatus } from "../shared/types";
import { browserAdapter } from "../platform/browser/adapters";

const protection = document.querySelector<HTMLElement>("#protection");
const dot = document.querySelector<HTMLElement>("#dot");
const nativeLabel = document.querySelector<HTMLElement>("#native");
const sharingLabel = document.querySelector<HTMLElement>("#sharing");
const blockedLabel = document.querySelector<HTMLElement>("#blocked");
const message = document.querySelector<HTMLElement>("#message");
const diagnostics = document.querySelector<HTMLElement>("#diagnostics");
const list = document.querySelector<HTMLElement>("#list");
const search = document.querySelector<HTMLInputElement>("#search");
const protectionToggle = document.querySelector<HTMLInputElement>("#protection-toggle");
const showAll = document.querySelector<HTMLInputElement>("#show-all");
const guide = document.querySelector<HTMLElement>("#guide");
const sharesSection = document.querySelector<HTMLElement>("#shares");

let current: PopupSnapshot | null = null;
const port = browserAdapter().connect("popup");

function matches(process: ProcessView, query: string): boolean {
  if (!query) return true;
  return process.name.toLowerCase().includes(query) || process.executable.toLowerCase().includes(query);
}

function section(title: string, apps: ProcessView[], blocked: Set<string>, query: string): void {
  const visible = apps.filter((app) => matches(app, query));
  if (!list || visible.length === 0) return;
  const heading = document.createElement("div");
  heading.className = "section";
  heading.textContent = title;
  list.append(heading);
  for (const app of visible) {
    const row = document.createElement("div");
    row.className = "row";
    const label = document.createElement("div");
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = app.name || app.executable;
    const exe = document.createElement("div");
    exe.className = "exe";
    exe.textContent = app.executable;
    label.append(name, exe);
    const button = document.createElement("button");
    const isBlocked = blocked.has(app.id);
    button.className = isBlocked ? "block" : "allow";
    button.textContent = isBlocked ? "Blocked" : "Allow";
    button.addEventListener("click", () => {
      toggle(app.id);
    });
    row.append(label, button);
    list.append(row);
  }
}

function renderShares(shares: ActiveShare[], filtered: boolean): void {
  if (!sharesSection) return;
  sharesSection.hidden = shares.length === 0;
  sharesSection.replaceChildren();
  if (shares.length === 0) return;
  const heading = document.createElement("div");
  heading.className = "section";
  heading.textContent = filtered ? "Sending filtered audio to" : "Sending unfiltered audio to";
  sharesSection.append(heading);
  for (const share of shares) {
    const row = document.createElement("div");
    row.className = "row";
    const name = document.createElement("div");
    name.className = "name";
    name.textContent = share.origin ? new URL(share.origin).host : "Unknown site";
    const stop = document.createElement("button");
    stop.className = "block";
    stop.textContent = "Stop";
    stop.addEventListener("click", () => {
      port.postMessage({ type: "stop-share", tabId: share.tabId, origin: share.origin });
    });
    row.append(name, stop);
    sharesSection.append(row);
  }
}

function renderDiagnostics(status: ShareStatus): void {
  if (!diagnostics) return;
  const helper = status.helperStats;
  const playback = status.playbackStats;
  diagnostics.hidden = !status.sharing || (!helper && !playback);
  const parts: string[] = [];
  if (helper)
    parts.push(`Helper queue ${helper.queueMs} ms, ${helper.sources} source${helper.sources === 1 ? "" : "s"}`);
  if (playback) parts.push(`page buffer ${playback.bufferedMs} ms`);
  const underruns = (helper?.underruns ?? 0) + (playback?.underruns ?? 0);
  parts.push(`${underruns} underrun${underruns === 1 ? "" : "s"}`);
  diagnostics.textContent = parts.join(" · ");
}

function render(): void {
  if (!current?.rules || !current.processes || !current.status) return;
  if (!list || !protection || !dot || !nativeLabel || !sharingLabel || !blockedLabel || !message) return;
  const rules = current.rules;
  const blocked = new Set(rules.blockedApplications);
  const runningIds = new Set(current.processes.map((process) => process.id));
  const query = search?.value.trim().toLowerCase() ?? "";
  const playing = current.processes.filter((process) => process.audioActive);
  const blockedOpen = current.processes.filter((process) => !process.audioActive && blocked.has(process.id));
  const others = current.processes.filter((process) => !process.audioActive && !blocked.has(process.id));
  const closed = rules.blockedApplications
    .filter((id) => !runningIds.has(id))
    .map((id) => ({ id, rootPid: 0, name: id, executable: id, audioActive: false, processCount: 0 }));

  const status = current.status;
  protection.textContent = status.applying
    ? "Applying rules..."
    : rules.protectionEnabled
      ? "Protection enabled"
      : "Protection disabled";
  dot.dataset.tone = !rules.protectionEnabled
    ? "off"
    : current.status.lastError || current.status.reconnecting || current.status.applying
      ? "warn"
      : "ok";
  nativeLabel.textContent = status.reconnecting
    ? "Reconnecting..."
    : status.nativeConnected
      ? "Connected"
      : "Unavailable";
  sharingLabel.textContent = current.status.sharing ? "Active" : "Not sharing";
  blockedLabel.textContent = String(rules.blockedApplications.length);
  message.textContent = current.status.lastError || current.status.notice;
  if (guide) guide.hidden = current.status.nativeConnected;
  renderShares(status.shares, rules.protectionEnabled);
  renderDiagnostics(status);
  if (protectionToggle) protectionToggle.checked = rules.protectionEnabled;
  if (showAll) showAll.checked = rules.showAllProcesses;
  list.replaceChildren();
  section("Playing audio", playing, blocked, query);
  section("Blocked and open", blockedOpen, blocked, query);
  section("Other running apps", others, blocked, query);
  section("Blocked apps", closed, blocked, query);
  if (!list.childElementCount) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = current.status.nativeConnected ? "No matching applications" : "Native helper not installed";
    list.append(empty);
  }
}

function sendRules(next: ExtensionRules): void {
  port.postMessage({ type: "set-rules", rules: next });
}

function toggle(id: string): void {
  if (!current) return;
  const blocked = new Set(current.rules.blockedApplications);
  if (blocked.has(id)) blocked.delete(id);
  else blocked.add(id);
  sendRules({ ...current.rules, blockedApplications: [...blocked] });
}

protectionToggle?.addEventListener("change", () => {
  if (!current || !protectionToggle) return;
  sendRules({ ...current.rules, protectionEnabled: protectionToggle.checked });
});

showAll?.addEventListener("change", () => {
  if (!current || !showAll) return;
  sendRules({ ...current.rules, showAllProcesses: showAll.checked });
});

search?.addEventListener("input", render);

port.onMessage.addListener((message: unknown) => {
  if (!message || typeof message !== "object") return;
  const stateMessage = message as { type?: string; state?: PopupSnapshot };
  if (stateMessage.type === "state" && stateMessage.state) {
    current = stateMessage.state;
    render();
  }
});

port.postMessage({ type: "get-state" });
