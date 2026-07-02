import { parseMarkdown } from "./parse";
import { markdownAstToHtmlDocument } from "./toHtml";
import { htmlToPdfBuffer } from "./toPdf";
import { markdownAstToDocxBuffer } from "./toDocx";
import { FORMAT_META, type ConvertedFile, type TargetFormat } from "./types";

export * from "./types";

export async function convertMarkdownFile(
  originalFilename: string,
  markdown: string,
  format: TargetFormat
): Promise<ConvertedFile> {
  const baseName = originalFilename.replace(/\.(md|markdown)$/i, "");
  const meta = FORMAT_META[format];
  const tree = parseMarkdown(markdown);

  let data: Buffer;
  switch (format) {
    case "html": {
      const html = markdownAstToHtmlDocument(tree, baseName);
      data = Buffer.from(html, "utf-8");
      break;
    }
    case "pdf": {
      const html = markdownAstToHtmlDocument(tree, baseName);
      data = await htmlToPdfBuffer(html);
      break;
    }
    case "docx": {
      data = await markdownAstToDocxBuffer(tree, baseName);
      break;
    }
    default:
      throw new Error(`Desteklenmeyen format: ${format satisfies never}`);
  }

  return {
    filename: `${baseName}.${meta.extension}`,
    mimeType: meta.mimeType,
    data,
  };
}
