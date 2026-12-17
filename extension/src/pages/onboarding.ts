import { browserAdapter } from "../platform/browser/adapters";
import { browserNotices } from "../shared/environment";
import { localizeDocument, t } from "../shared/i18n";
import type { PopupSnapshot } from "../shared/types";
import { required } from "../ui/dom";
import { RELEASES_URL } from "../ui/presentation";
import { watchState } from "./state-port";

const helperStep = required<HTMLElement>("#step-helper");
const helperStatus = required<HTMLElement>("#helper-status");
const download = required<HTMLAnchorElement>("#helper-download");
const tryStep = required<HTMLElement>("#step-try");
const checkPlay = required<HTMLElement>("#check-play");
const checkBlock = required<HTMLElement>("#check-block");
const checkShare = required<HTMLElement>("#check-share");
const tryDone = required<HTMLElement>("#try-done");
const firefoxNote = required<HTMLElement>("#firefox-note");

const progress = { played: false, blocked: false, shared: false };

function mark(element: HTMLElement, done: boolean): void {
  element.dataset.done = String(done);
}

function render(state: PopupSnapshot): void {
  const { status, rules, processes } = state;
  const connected = status.nativeConnected;
  helperStep.dataset.state = connected ? "done" : "waiting";
  helperStatus.textContent = connected ? t("stepHelperOk", status.nativeVersion) : t("stepHelperWaiting");
  download.hidden = connected;
  const blocked = new Set(rules.blockedApplications);
  progress.played ||= processes.some((app) => app.audioActive);
  progress.blocked ||= progress.played && blocked.size > 0;
  progress.shared ||= progress.blocked && status.sharing && rules.protectionEnabled;
  mark(checkPlay, progress.played);
  mark(checkBlock, progress.blocked);
  mark(checkShare, progress.shared);
  const done = progress.played && progress.blocked && progress.shared;
  tryStep.dataset.state = done ? "done" : "waiting";
  tryDone.hidden = !done;
}

localizeDocument();
download.href = RELEASES_URL;
const notes = browserNotices(browserAdapter().family());
firefoxNote.hidden = notes.length === 0;
firefoxNote.textContent = notes.join(" ");
watchState(render, 4000);
