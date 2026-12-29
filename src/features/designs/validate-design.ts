import type { FabricId } from "@/features/editor/fabric-presets";
import type { PrintDesign } from "@/features/editor/editor-store";
import type { SaveDesignInput } from "./designs";

const FABRICS = new Set<FabricId>(["cotton", "fleece", "denim"]);
const PRINT_DATA_URL_PREFIX = /^data:image\/(?:webp|png|jpeg);base64,/;
const BASE64_DATA = /^[A-Za-z0-9+/]*={0,2}$/;
const MAX_PRINT_DATA_URL_LENGTH = 1_500_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: Record<string, unknown>, allowed: string[]) {
  return Object.keys(value).every((key) => allowed.includes(key));
}

function isBoundedNumber(
  value: unknown,
  minimum: number,
  maximum: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

function parsePrint(value: unknown): PrintDesign | null | undefined {
  if (value === null) {
    return null;
  }
  if (!isRecord(value)) {
    return undefined;
  }
  if (
    !hasOnlyKeys(value, [
      "dataUrl",
      "name",
      "aspectRatio",
      "x",
      "y",
      "scale",
      "rotation",
    ])
  ) {
    return undefined;
  }

  const { dataUrl, name, aspectRatio, x, y, scale, rotation } = value;
  if (
    typeof dataUrl !== "string" ||
    dataUrl.length > MAX_PRINT_DATA_URL_LENGTH ||
    !PRINT_DATA_URL_PREFIX.test(dataUrl)
  ) {
    return undefined;
  }

  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  if (!base64 || !BASE64_DATA.test(base64)) {
    return undefined;
  }

  if (
    typeof name !== "string" ||
    name.trim().length === 0 ||
    name.length > 255 ||
    !isBoundedNumber(aspectRatio, 0.25, 4) ||
    !isBoundedNumber(x, -0.04, 0.04) ||
    !isBoundedNumber(y, -0.16, 0.16) ||
    !isBoundedNumber(scale, 0.045, 0.12) ||
    !isBoundedNumber(rotation, -180, 180)
  ) {
    return undefined;
  }

  return {
    dataUrl,
    name,
    aspectRatio,
    x,
    y,
    scale,
    rotation,
  };
}

export function validateSaveDesign(value: unknown): SaveDesignInput | null {
  if (!isRecord(value)) {
    return null;
  }
  if (!hasOnlyKeys(value, ["name", "garmentColor", "fabric", "print"])) {
    return null;
  }

  const { name, garmentColor, fabric } = value;
  const print = parsePrint(value.print);
  if (
    typeof name !== "string" ||
    name.trim().length === 0 ||
    name.length > 80 ||
    typeof garmentColor !== "string" ||
    !/^#[0-9a-fA-F]{6}$/.test(garmentColor) ||
    typeof fabric !== "string" ||
    !FABRICS.has(fabric as FabricId) ||
    print === undefined
  ) {
    return null;
  }

  return {
    name: name.trim(),
    garmentColor,
    fabric: fabric as FabricId,
    print,
  };
}
