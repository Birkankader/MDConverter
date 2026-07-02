import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { convertMarkdownFile, isTargetFormat } from "@/lib/convert";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_FILES = 20;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_EXTENSIONS = [".md", ".markdown"];

function hasAllowedExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export async function POST(request: NextRequest) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const format = formData.get("format");
  if (typeof format !== "string" || !isTargetFormat(format)) {
    return NextResponse.json({ error: "Geçersiz hedef format." }, { status: 400 });
  }

  const files = formData.getAll("files").filter((entry): entry is File => entry instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "Dosya yüklenmedi." }, { status: 400 });
  }
  if (files.length > MAX_FILES) {
    return NextResponse.json(
      { error: `En fazla ${MAX_FILES} dosya birden yüklenebilir.` },
      { status: 400 }
    );
  }

  for (const file of files) {
    if (!hasAllowedExtension(file.name)) {
      return NextResponse.json(
        { error: `Desteklenmeyen dosya türü: ${file.name}. Sadece .md/.markdown kabul edilir.` },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `${file.name} çok büyük (limit 5MB).` },
        { status: 400 }
      );
    }
  }

  try {
    const converted = await Promise.all(
      files.map(async (file) => {
        const text = await file.text();
        return convertMarkdownFile(file.name, text, format);
      })
    );

    if (converted.length === 1) {
      const [only] = converted;
      return new NextResponse(new Uint8Array(only.data), {
        status: 200,
        headers: {
          "Content-Type": only.mimeType,
          "Content-Disposition": `attachment; filename="${encodeURIComponent(only.filename)}"`,
        },
      });
    }

    const zip = new JSZip();
    for (const file of converted) {
      zip.file(file.filename, file.data);
    }
    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="converted-${format}.zip"`,
      },
    });
  } catch (error) {
    console.error("Dönüştürme hatası:", error);
    return NextResponse.json(
      { error: "Dönüştürme sırasında hata oluştu." },
      { status: 500 }
    );
  }
}
