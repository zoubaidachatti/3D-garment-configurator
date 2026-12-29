import { getDesign } from "@/features/designs/designs";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!UUID_PATTERN.test(id)) {
    return Response.json(
      { error: { code: "not_found", message: "That saved design wasn’t found." } },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const design = await getDesign(id);
    if (!design) {
      return Response.json(
        {
          error: {
            code: "not_found",
            message: "That saved design wasn’t found.",
          },
        },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }

    return Response.json(design, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      {
        error: {
          code: "storage_error",
          message: "Saved designs are unavailable.",
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
