import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  ExternalHyperlink,
  BorderStyle,
  AlignmentType,
} from "docx";
import type {
  Root,
  RootContent,
  PhrasingContent,
  ListItem,
  TableCell as MdastTableCell,
} from "mdast";

const HEADING_LEVELS = [
  HeadingLevel.HEADING_1,
  HeadingLevel.HEADING_2,
  HeadingLevel.HEADING_3,
  HeadingLevel.HEADING_4,
  HeadingLevel.HEADING_5,
  HeadingLevel.HEADING_6,
];

const CODE_FONT = "Consolas";
const INDENT_STEP = 480;

interface Marks {
  bold?: boolean;
  italics?: boolean;
  strike?: boolean;
  color?: string;
  underline?: Record<string, never>;
}

type DocxBlock = Paragraph | Table;

function inlineToRuns(
  nodes: PhrasingContent[],
  marks: Marks = {}
): (TextRun | ExternalHyperlink)[] {
  const runs: (TextRun | ExternalHyperlink)[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        runs.push(new TextRun({ text: node.value, ...marks }));
        break;
      case "strong":
        runs.push(...inlineToRuns(node.children, { ...marks, bold: true }));
        break;
      case "emphasis":
        runs.push(...inlineToRuns(node.children, { ...marks, italics: true }));
        break;
      case "delete":
        runs.push(...inlineToRuns(node.children, { ...marks, strike: true }));
        break;
      case "inlineCode":
        runs.push(
          new TextRun({
            text: node.value,
            font: CODE_FONT,
            shading: { fill: "F3F3F3" },
            ...marks,
          })
        );
        break;
      case "break":
        runs.push(new TextRun({ text: "", break: 1 }));
        break;
      case "link": {
        const linkMarks: Marks = { ...marks, color: "0969DA", underline: {} };
        const children = inlineToRuns(node.children, linkMarks);
        runs.push(
          new ExternalHyperlink({
            link: node.url,
            children:
              children.length > 0
                ? children
                : [new TextRun({ text: node.url, ...linkMarks })],
          })
        );
        break;
      }
      case "image":
        runs.push(
          new ExternalHyperlink({
            link: node.url,
            children: [
              new TextRun({
                text: `[Resim: ${node.alt || node.url}]`,
                color: "0969DA",
                italics: true,
              }),
            ],
          })
        );
        break;
      default:
        break;
    }
  }
  return runs;
}

function listItemToBlocks(
  item: ListItem,
  ordered: boolean,
  index: number,
  depth: number
): DocxBlock[] {
  const blocks: DocxBlock[] = [];
  item.children.forEach((child, childIndex) => {
    if (child.type === "paragraph") {
      const runs = inlineToRuns(child.children);
      const prefix = ordered ? `${index + 1}. ` : undefined;
      blocks.push(
        new Paragraph({
          indent: { left: INDENT_STEP * (depth + 1) },
          bullet: !ordered && childIndex === 0 ? { level: depth } : undefined,
          children:
            prefix && childIndex === 0
              ? [new TextRun({ text: prefix }), ...runs]
              : runs,
        })
      );
    } else if (child.type === "list") {
      blocks.push(
        ...listToBlocks(child.children, child.ordered ?? false, depth + 1)
      );
    } else {
      blocks.push(...nodeToBlocks(child, depth + 1));
    }
  });
  return blocks;
}

function listToBlocks(
  items: ListItem[],
  ordered: boolean,
  depth: number
): DocxBlock[] {
  return items.flatMap((item, index) =>
    listItemToBlocks(item, ordered, index, depth)
  );
}

function tableCellToParagraphs(cell: MdastTableCell): Paragraph[] {
  return [new Paragraph({ children: inlineToRuns(cell.children) })];
}

function nodeToBlocks(node: RootContent, depth = 0): DocxBlock[] {
  switch (node.type) {
    case "heading":
      return [
        new Paragraph({
          heading: HEADING_LEVELS[Math.min(node.depth - 1, 5)],
          children: inlineToRuns(node.children),
        }),
      ];
    case "paragraph":
      return [new Paragraph({ children: inlineToRuns(node.children) })];
    case "blockquote":
      return node.children.flatMap((child) => {
        const blocks = nodeToBlocks(child, depth);
        return blocks.map((block) =>
          block instanceof Paragraph
            ? new Paragraph({
                indent: { left: INDENT_STEP },
                border: {
                  left: {
                    color: "D0D7DE",
                    space: 8,
                    style: BorderStyle.SINGLE,
                    size: 12,
                  },
                },
                children: inlineToRuns(
                  (child as { children?: PhrasingContent[] }).children ?? []
                ),
              })
            : block
        );
      });
    case "list":
      return listToBlocks(node.children, node.ordered ?? false, depth);
    case "code":
      return (node.value.split("\n") as string[]).map(
        (line) =>
          new Paragraph({
            shading: { fill: "F6F8FA" },
            children: [new TextRun({ text: line || " ", font: CODE_FONT })],
          })
      );
    case "thematicBreak":
      return [
        new Paragraph({
          border: {
            bottom: { color: "D0D7DE", space: 1, style: BorderStyle.SINGLE, size: 6 },
          },
          children: [],
        }),
      ];
    case "table": {
      const rows = node.children.map(
        (row) =>
          new TableRow({
            children: row.children.map(
              (cell) =>
                new TableCell({
                  children: tableCellToParagraphs(cell),
                  width: { size: 100 / row.children.length, type: WidthType.PERCENTAGE },
                })
            ),
          })
      );
      return [new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE } })];
    }
    case "html":
      return [];
    default:
      return [];
  }
}

export async function markdownAstToDocxBuffer(
  tree: Root,
  title: string
): Promise<Buffer> {
  const children = tree.children.flatMap((node) => nodeToBlocks(node));
  const doc = new Document({
    title,
    sections: [
      {
        properties: {},
        children:
          children.length > 0
            ? children
            : [new Paragraph({ text: "", alignment: AlignmentType.LEFT })],
      },
    ],
  });
  return Packer.toBuffer(doc);
}
