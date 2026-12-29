import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { FabricId } from "@/features/editor/fabric-presets";
import type { PrintDesign } from "@/features/editor/editor-store";

export type SaveDesignInput = {
  name: string;
  garmentColor: string;
  fabric: FabricId;
  print: PrintDesign | null;
};

export type SavedDesign = SaveDesignInput & {
  id: string;
  createdAt: string;
};

export type DesignSummary = Omit<SavedDesign, "print"> & {
  hasPrint: boolean;
  printName: string | null;
};

const STORAGE_DIRECTORY =
  process.env.ATELIER_DATA_DIR ?? join(process.cwd(), ".data");
const STORAGE_FILE = join(STORAGE_DIRECTORY, "designs.json");
let writeQueue: Promise<void> = Promise.resolve();

async function readAllDesigns(): Promise<SavedDesign[]> {
  try {
    const contents = await readFile(STORAGE_FILE, "utf8");
    const value: unknown = JSON.parse(contents);
    if (!Array.isArray(value)) {
      throw new Error("Saved design storage is invalid.");
    }
    return value as SavedDesign[];
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return [];
    }
    throw error;
  }
}

async function writeAllDesigns(designs: SavedDesign[]) {
  await mkdir(STORAGE_DIRECTORY, { recursive: true });

  const temporaryFile = `${STORAGE_FILE}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryFile, JSON.stringify(designs), "utf8");
    await rename(temporaryFile, STORAGE_FILE);
  } catch (error) {
    await rm(temporaryFile, { force: true });
    throw error;
  }
}

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(operation, operation);
  writeQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function listDesigns(limit: number): Promise<DesignSummary[]> {
  return serialize(async () => {
    const designs = await readAllDesigns();
    return designs
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, limit)
      .map(({ print, ...design }) => ({
        ...design,
        hasPrint: print !== null,
        printName: print?.name ?? null,
      }));
  });
}

export function getDesign(id: string): Promise<SavedDesign | null> {
  return serialize(async () => {
    const designs = await readAllDesigns();
    return designs.find((design) => design.id === id) ?? null;
  });
}

export function saveDesign(input: SaveDesignInput): Promise<SavedDesign> {
  return serialize(async () => {
    const designs = await readAllDesigns();
    const design: SavedDesign = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    await writeAllDesigns([design, ...designs]);
    return design;
  });
}
