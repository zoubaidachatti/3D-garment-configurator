import { create } from "zustand";
import type { FabricId } from "./fabric-presets";

export type PrintDesign = {
  dataUrl: string;
  name: string;
  aspectRatio: number;
  x: number;
  y: number;
  scale: number;
  rotation: number;
};

export type EditorSnapshot = {
  garmentColor: string;
  fabric: FabricId;
  print: PrintDesign | null;
};

type EditorState = EditorSnapshot & {
  past: EditorSnapshot[];
  future: EditorSnapshot[];
  setFabric: (fabric: FabricId) => void;
  setGarmentColor: (color: string) => void;
  setPrint: (print: PrintDesign | null) => void;
  updatePrint: (update: Partial<Omit<PrintDesign, "dataUrl" | "name">>) => void;
  loadSnapshot: (snapshot: EditorSnapshot) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
};

export const INITIAL_EDITOR_SNAPSHOT: EditorSnapshot = {
  garmentColor: "#c6bdad",
  fabric: "fleece",
  print: null,
};

const HISTORY_LIMIT = 40;
export const PRINT_DESIGN_LIMITS = {
  x: 0.04,
  y: 0.16,
  scale: { min: 0.045, max: 0.12 },
} as const;

function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function normalizePrint(print: PrintDesign): PrintDesign {
  return {
    ...print,
    aspectRatio: clamp(print.aspectRatio, 0.25, 4),
    x: clamp(print.x, -PRINT_DESIGN_LIMITS.x, PRINT_DESIGN_LIMITS.x),
    y: clamp(print.y, -PRINT_DESIGN_LIMITS.y, PRINT_DESIGN_LIMITS.y),
    scale: clamp(
      print.scale,
      PRINT_DESIGN_LIMITS.scale.min,
      PRINT_DESIGN_LIMITS.scale.max,
    ),
  };
}

function snapshotFromState(state: EditorState): EditorSnapshot {
  return {
    garmentColor: state.garmentColor,
    fabric: state.fabric,
    print: state.print,
  };
}

function snapshotsEqual(left: EditorSnapshot, right: EditorSnapshot): boolean {
  if (
    left.garmentColor !== right.garmentColor ||
    left.fabric !== right.fabric
  ) {
    return false;
  }
  if (left.print === right.print) {
    return true;
  }
  if (!left.print || !right.print) {
    return false;
  }

  return (
    left.print.dataUrl === right.print.dataUrl &&
    left.print.name === right.print.name &&
    left.print.aspectRatio === right.print.aspectRatio &&
    left.print.x === right.print.x &&
    left.print.y === right.print.y &&
    left.print.scale === right.print.scale &&
    left.print.rotation === right.print.rotation
  );
}

export const useEditorStore = create<EditorState>()((set, get) => {
  const commit = (update: (current: EditorSnapshot) => EditorSnapshot) => {
    const state = get();
    const current = snapshotFromState(state);
    const next = update(current);

    if (snapshotsEqual(current, next)) {
      return;
    }

    set({
      ...next,
      past: [...state.past, current].slice(-HISTORY_LIMIT),
      future: [],
    });
  };

  return {
    ...INITIAL_EDITOR_SNAPSHOT,
    past: [],
    future: [],
    setFabric: (fabric) => commit((current) => ({ ...current, fabric })),
    setGarmentColor: (garmentColor) =>
      commit((current) => ({ ...current, garmentColor })),
    setPrint: (print) =>
      commit((current) => ({
        ...current,
        print: print ? normalizePrint(print) : null,
      })),
    updatePrint: (update) =>
      commit((current) => {
        if (!current.print) {
          return current;
        }

        return {
          ...current,
          print: normalizePrint({ ...current.print, ...update }),
        };
      }),
    loadSnapshot: (snapshot) =>
      set({
        ...snapshot,
        print: snapshot.print ? normalizePrint(snapshot.print) : null,
        past: [],
        future: [],
      }),
    undo: () => {
      const state = get();
      const previous = state.past.at(-1);
      if (!previous) {
        return;
      }

      set({
        ...previous,
        past: state.past.slice(0, -1),
        future: [snapshotFromState(state), ...state.future].slice(0, HISTORY_LIMIT),
      });
    },
    redo: () => {
      const state = get();
      const next = state.future[0];
      if (!next) {
        return;
      }

      set({
        ...next,
        past: [...state.past, snapshotFromState(state)].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
      });
    },
    reset: () => commit(() => ({ ...INITIAL_EDITOR_SNAPSHOT })),
  };
});
