import type { AppIcon, AppLevel, GetAppIconsMessage, SetLevelMetersMessage } from "../protocol/generated";

const ICONS_PER_REQUEST = 32;
export const EXTRAS_PROTOCOL = 4;

export type IconMap = Record<string, string>;
export type LevelMap = Record<string, number>;

export class AppExtras {
  private readonly icons = new Map<string, string>();
  private readonly requested = new Set<string>();
  private levels: LevelMap = {};
  private supported = false;
  private metering = false;

  constructor(
    private readonly send: (message: GetAppIconsMessage | SetLevelMetersMessage) => void,
    private readonly post: (message: Record<string, unknown>) => void,
  ) {}

  reset(helperProtocol: number): void {
    this.supported = helperProtocol >= EXTRAS_PROTOCOL;
    this.requested.clear();
    this.metering = false;
    this.levels = {};
  }

  requestIcons(ids: readonly string[]): void {
    if (!this.supported) return;
    const missing = ids.filter((id) => !this.icons.has(id) && !this.requested.has(id));
    for (let start = 0; start < missing.length; start += ICONS_PER_REQUEST) {
      const chunk = missing.slice(start, start + ICONS_PER_REQUEST);
      for (const id of chunk) this.requested.add(id);
      this.send({ type: "GET_APP_ICONS", ids: chunk });
    }
  }

  receiveIcons(icons: readonly AppIcon[]): void {
    const added: IconMap = {};
    for (const icon of icons) {
      this.requested.delete(icon.id);
      const url = icon.png ? `data:image/png;base64,${icon.png}` : "";
      this.icons.set(icon.id, url);
      if (url) added[icon.id] = url;
    }
    if (Object.keys(added).length > 0) this.post({ type: "icons", icons: added });
  }

  receiveLevels(levels: readonly AppLevel[]): void {
    this.levels = Object.fromEntries(levels.map((item) => [item.id, item.level]));
    this.post({ type: "levels", levels: this.levels });
  }

  setMetering(enabled: boolean): void {
    if (!this.supported || enabled === this.metering) return;
    this.metering = enabled;
    this.send({ type: "SET_LEVEL_METERS", enabled });
    if (!enabled && Object.keys(this.levels).length > 0) this.receiveLevels([]);
  }

  iconSnapshot(): IconMap {
    return Object.fromEntries([...this.icons].filter(([, url]) => url));
  }

  levelSnapshot(): LevelMap {
    return { ...this.levels };
  }
}
