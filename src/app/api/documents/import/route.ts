import { NextResponse } from "next/server";
import { createDocument } from "@/lib/documents";
import { jsonError } from "@/lib/http";
import { importFileToDocument } from "@/lib/importer";
import { getCurrentUser } from "@/lib/session";
import { checkImportFile } from "@/lib/validation";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return jsonError(400, "Please choose a file to import.");
  }

  const check = checkImportFile({ name: file.name, size: file.size });
  if (!check.ok) {
    return jsonError(400, check.error);
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const { title, content } = await importFileToDocument({ name: file.name, buffer });
    const id = await createDocument(user.id, { title, content });
    return NextResponse.json({ id }, { status: 201 });
  } catch {
    return jsonError(400, "Could not parse that file. Make sure it is a valid .txt, .md, or .docx document.");
  }
}
