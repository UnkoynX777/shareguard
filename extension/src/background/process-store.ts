import type { ProcessDiffMessage, ProcessView } from "../shared/types";

export class ProcessStore {
  private readonly processes = new Map<string, ProcessView>();

  replace(processes: readonly ProcessView[]): void {
    this.processes.clear();
    for (const process of processes) this.processes.set(process.id, process);
  }

  apply(diff: ProcessDiffMessage): void {
    for (const id of diff.removed) this.processes.delete(id);
    for (const process of diff.added) this.processes.set(process.id, process);
    for (const process of diff.updated) this.processes.set(process.id, process);
  }

  list(): ProcessView[] {
    return [...this.processes.values()];
  }
}
