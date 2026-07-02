"use client";

import { useCallback, useState } from "react";
import { FileDropzone } from "@/components/FileDropzone";
import { TARGET_FORMATS, FORMAT_META, type TargetFormat } from "@/lib/convert/types";

function filenameFromContentDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const match = header.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  return match ? decodeURIComponent(match[1]) : fallback;
}

export default function Home() {
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<TargetFormat>("pdf");
  const [isConverting, setIsConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConvert = useCallback(async () => {
    if (files.length === 0) return;
    setIsConverting(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("format", format);
      for (const file of files) {
        formData.append("files", file);
      }

      const response = await fetch("/api/convert", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Dönüştürme başarısız oldu.");
      }

      const blob = await response.blob();
      const fallbackName = files.length === 1 ? `converted.${FORMAT_META[format].extension}` : `converted-${format}.zip`;
      const filename = filenameFromContentDisposition(
        response.headers.get("Content-Disposition"),
        fallbackName
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Beklenmeyen hata oluştu.");
    } finally {
      setIsConverting(false);
    }
  }, [files, format]);

  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 px-4 py-16 font-sans">
      <main className="w-full max-w-2xl">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">MD Converter</h1>
          <p className="mt-2 text-sm text-zinc-500">
            Markdown dosyalarını PDF, Word (.docx) veya HTML formatına dönüştür.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <FileDropzone files={files} onFilesChange={setFiles} disabled={isConverting} />

          <div className="mt-6">
            <span className="mb-2 block text-sm font-medium text-zinc-700">Hedef format</span>
            <div className="grid grid-cols-3 gap-2">
              {TARGET_FORMATS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setFormat(option)}
                  disabled={isConverting}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50
                    ${format === option
                      ? "border-blue-600 bg-blue-50 text-blue-700"
                      : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"}`}
                >
                  {FORMAT_META[option].label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}

          <button
            type="button"
            onClick={handleConvert}
            disabled={files.length === 0 || isConverting}
            className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isConverting
              ? "Dönüştürülüyor..."
              : `Dönüştür${files.length > 1 ? ` (${files.length} dosya)` : ""}`}
          </button>
        </div>
      </main>
    </div>
  );
}
