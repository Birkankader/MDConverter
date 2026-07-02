export const TARGET_FORMATS = ["html", "pdf", "docx"] as const;

export type TargetFormat = (typeof TARGET_FORMATS)[number];

export interface ConvertedFile {
  filename: string;
  mimeType: string;
  data: Buffer;
}

export const FORMAT_META: Record<
  TargetFormat,
  { label: string; extension: string; mimeType: string }
> = {
  html: { label: "HTML", extension: "html", mimeType: "text/html" },
  pdf: { label: "PDF", extension: "pdf", mimeType: "application/pdf" },
  docx: {
    label: "Word (.docx)",
    extension: "docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
};

export function isTargetFormat(value: string): value is TargetFormat {
  return (TARGET_FORMATS as readonly string[]).includes(value);
}
