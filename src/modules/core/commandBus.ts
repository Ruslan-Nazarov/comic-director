import { produceWithPatches, applyPatches, enablePatches, type Patch } from 'immer';
import type { Project } from './types';
import { nowIso } from './ids';

enablePatches();

export interface ProjectCommand {
  id: string;
  labelRu: string;
  labelEn: string;
  timestamp: string;
  apply: (draft: Project) => void;
}

export interface HistoryEntry {
  id: string;
  labelRu: string;
  labelEn: string;
  timestamp: string;
  patches: Patch[];
  inversePatches: Patch[];
}

export type DomainEvent =
  | { type: 'project:mutated'; labelRu: string; labelEn: string }
  | { type: 'history:undone'; labelRu: string; labelEn: string }
  | { type: 'history:redone'; labelRu: string; labelEn: string }
  | { type: 'project:loaded'; projectId: string };

type EventListener = (event: DomainEvent) => void;

export class CommandBus {
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private maxHistory = 200;
  private listeners = new Set<EventListener>();

  on(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: DomainEvent): void {
    for (const l of this.listeners) {
      l(event);
    }
  }

  execute(project: Project, command: ProjectCommand): Project {
    const [nextProject, patches, inversePatches] = produceWithPatches(project, (draft) => {
      command.apply(draft);
      draft.metadata.updatedAt = nowIso();
    });

    if (patches.length === 0) {
      return project;
    }

    this.undoStack.push({
      id: command.id,
      labelRu: command.labelRu,
      labelEn: command.labelEn,
      timestamp: command.timestamp,
      patches,
      inversePatches,
    });

    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift();
    }
    this.redoStack = [];

    this.emit({ type: 'project:mutated', labelRu: command.labelRu, labelEn: command.labelEn });
    return nextProject;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  getUndoStack(): readonly HistoryEntry[] {
    return this.undoStack;
  }

  getRedoStack(): readonly HistoryEntry[] {
    return this.redoStack;
  }

  undo(project: Project): Project {
    const entry = this.undoStack.pop();
    if (!entry) return project;
    const prevProject = applyPatches(project, entry.inversePatches);
    this.redoStack.push(entry);
    this.emit({ type: 'history:undone', labelRu: entry.labelRu, labelEn: entry.labelEn });
    return prevProject;
  }

  redo(project: Project): Project {
    const entry = this.redoStack.pop();
    if (!entry) return project;
    const nextProject = applyPatches(project, entry.patches);
    this.undoStack.push(entry);
    this.emit({ type: 'history:redone', labelRu: entry.labelRu, labelEn: entry.labelEn });
    return nextProject;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
