import { listDesigns, saveDesign } from "@/features/designs/designs";
import { validateSaveDesign } from "@/features/designs/validate-design";

const MAX_REQUEST_BYTES = 2_000_000;
const NO_STORE = { "Cache-Control": "no-store" };

function apiError(code: string, message: string, status: number) {
  return Response.json({ error: { code, message } }, { status, headers: NO_STORE });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedLimit = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.min(100, Math.floor(requestedLimit)))
    : 50;

  try {
    return Response.json(
      { items: await listDesigns(limit) },
      { headers: NO_STORE },
    );
  } catch {
    return apiError("storage_error", "Saved designs are unavailable.", 500);
  }
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_REQUEST_BYTES) {
    return apiError("request_too_large", "The design is too large to save.", 413);
  }

  let body: unknown;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > MAX_REQUEST_BYTES) {
      return apiError("request_too_large", "The design is too large to save.", 413);
    }
    body = JSON.parse(text);
  } catch {
    return apiError("invalid_json", "Send a valid JSON design.", 400);
  }

  const designInput = validateSaveDesign(body);
  if (!designInput) {
    return apiError("invalid_design", "Check the design details and try again.", 400);
  }

  try {
    const design = await saveDesign(designInput);
    return Response.json(design, { status: 201, headers: NO_STORE });
  } catch {
    return apiError("storage_error", "The design couldn’t be saved.", 500);
  }
}
