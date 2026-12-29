import type { EditorSnapshot } from "@/features/editor/editor-store";

export type SavedDesign = EditorSnapshot & {
  id: string;
  name: string;
  createdAt: string;
};

export type DesignSummary = Omit<SavedDesign, "print"> & {
  hasPrint: boolean;
  printName: string | null;
};

export type SaveDesignRequest = EditorSnapshot & {
  name: string;
};

export type ApiErrorResponse = {
  error: {
    code: string;
    message: string;
  };
};

async function readError(response: Response) {
  try {
    const body = (await response.json()) as ApiErrorResponse;
    return body.error?.message ?? "Something went wrong. Please try again.";
  } catch {
    return "Something went wrong. Please try again.";
  }
}

export async function listSavedDesigns(limit = 50): Promise<DesignSummary[]> {
  const response = await fetch(`/api/designs?limit=${limit}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const body = (await response.json()) as { items: DesignSummary[] };
  return body.items;
}

export async function getSavedDesign(id: string): Promise<SavedDesign> {
  const response = await fetch(`/api/designs/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(await readError(response));
  }

  return (await response.json()) as SavedDesign;
}

export async function createSavedDesign(
  snapshot: EditorSnapshot,
  name: string,
): Promise<SavedDesign> {
  const body: SaveDesignRequest = { ...snapshot, name };
  const response = await fetch("/api/designs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(await readError(response));
  }

  return (await response.json()) as SavedDesign;
}

export function getDesignName(snapshot: EditorSnapshot): string {
  const color =
    {
      "#c6bdad": "Oat",
      "#e5e0d4": "Chalk",
      "#71806a": "Moss",
      "#424b50": "Ink",
      "#a97464": "Clay",
    }[snapshot.garmentColor.toLowerCase()] ?? "Custom";
  const fabric =
    snapshot.fabric.charAt(0).toUpperCase() + snapshot.fabric.slice(1);
  const printName = snapshot.print?.name.replace(/\.[^.]+$/, "");
  return (printName ? `${printName} hoodie` : `${color} ${fabric} hoodie`).slice(
    0,
    80,
  );
}
