/**
 * mdxToMarkdown — a guide or post's MDX as plain CommonMark + GFM tables.
 *
 * This is what the `.md` twins, `llms.txt` and `llms-full.txt` are built from
 * (spec: LLM-ready docs, D3). Same parser as the HTML (remark + remark-mdx),
 * then every JSX element is replaced by the Markdown it means, then the tree
 * is printed WITHOUT the MDX extension.
 *
 * ⚠️ Every component needs an entry in COMPONENTS: a mapping or an explicit
 * `drop`. An unknown one throws `UnknownComponentError` with its name, so a new
 * component fails the build instead of silently vanishing from the Markdown.
 * Anything MDX-only that survives the transform (an expression, an import)
 * makes the printer throw too, for the same reason.
 *
 * No React in here: this runs in route handlers at build time.
 */
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkMdx from "remark-mdx";
import remarkGfm from "remark-gfm";
import remarkStringify from "remark-stringify";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Node = { type: string; children?: Node[]; [key: string]: any };

export type MdxToMarkdownOptions = {
  /** Origin that root-relative links and images resolve against, e.g. `https://docs.evnx.dev`. */
  host: string;
  /**
   * Maps an author-form href before it is made absolute, e.g. `/guides/x` →
   * `/cli/x`. May return an absolute URL (another host), which is kept as is.
   */
  href?: (href: string) => string;
  /** Where a command's guide lives, for `<CommandRef command="evnx scan">`. */
  commandHref?: (name: string) => string;
  /** File name or slug, only for error messages. */
  source?: string;
};

export class UnknownComponentError extends Error {
  component: string;
  constructor(component: string, source?: string) {
    super(
      `mdxToMarkdown: no Markdown mapping for <${component}>` +
        (source ? ` in ${source}` : "") +
        `. Add it to COMPONENTS in packages/mdx/src/to-markdown.ts (a mapping or "drop").`,
    );
    this.component = component;
  }
}

const KENLY_WEB = "https://kenly.dev";
const KENLY_HOST = "evnx";

// ─── small mdast builders ────────────────────────────────────────────────────

const text = (value: string): Node => ({ type: "text", value });
const strong = (value: string): Node => ({ type: "strong", children: [text(value)] });
const paragraph = (children: Node[]): Node => ({ type: "paragraph", children });
const code = (value: string, lang: string | null = null): Node => ({ type: "code", lang, value });
const link = (url: string, children: Node[]): Node => ({ type: "link", url, children });

/** Read a JSX attribute: a string, `true` for a bare attribute, or the expression's source. */
function attr(node: Node, name: string): string | undefined {
  const a = (node.attributes ?? []).find((x: Node) => x.type === "mdxJsxAttribute" && x.name === name);
  if (!a) return undefined;
  if (a.value === null || a.value === undefined) return "true";
  if (typeof a.value === "string") return a.value;
  // {`…`} / {"…"} / {123}: keep the literal's text.
  return literal(String(a.value.value ?? "")) ?? String(a.value.value ?? "");
}

/** The value of a string, template or number literal; undefined for anything else. */
function literal(src: string): string | undefined {
  const s = src.trim();
  if (/^`[\s\S]*`$/.test(s) && !s.includes("${")) return s.slice(1, -1);
  if (/^"[\s\S]*"$/.test(s) || /^'[\s\S]*'$/.test(s)) {
    try {
      return s.startsWith('"') ? JSON.parse(s) : s.slice(1, -1).replace(/\\'/g, "'");
    } catch {
      return s.slice(1, -1);
    }
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return s;
  return undefined;
}

const isComment = (src: string) => /^\s*\/\*[\s\S]*\*\/\s*$/.test(src);

/** Plain text of a subtree. */
function toText(node: Node): string {
  if (typeof node.value === "string") return node.value;
  return (node.children ?? []).map(toText).join("");
}

/** Phrasing content of block children, joined, for a table cell or a list line. */
function inline(nodes: Node[]): Node[] {
  const out: Node[] = [];
  let prevBlock = false;
  for (const n of nodes) {
    if (isPhrasing(n)) {
      out.push(n);
      prevBlock = false;
      continue;
    }
    const parts = n.type === "paragraph" ? n.children ?? [] : inline(n.children ?? []);
    if (out.length && parts.length) out.push(text(prevBlock ? " " : ""));
    out.push(...parts);
    prevBlock = true;
  }
  return out;
}

/** Every element named `name` below `node`, however MDX nested it (block or inline). */
function findElements(node: Node, name: string): Node[] {
  const found: Node[] = [];
  for (const c of node.children ?? []) {
    if (c.type?.startsWith("mdxJsx") && c.name === name) found.push(c);
    else found.push(...findElements(c, name));
  }
  return found;
}

const PHRASING = new Set([
  "text", "emphasis", "strong", "delete", "inlineCode", "link", "linkReference",
  "image", "imageReference", "break", "footnoteReference",
]);
const isPhrasing = (n: Node) => PHRASING.has(n.type);

/** Remove the indentation every non-blank line shares. */
function dedent(s: string): string {
  const lines = s.replace(/^\n+|\s+$/g, "").split("\n");
  const indents = lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(cut)).join("\n");
}

// ─── the transform ───────────────────────────────────────────────────────────

type Ctx = {
  source: string;
  opts: MdxToMarkdownOptions;
  /** The node's children, already converted. */
  kids: () => Node[];
};

type Handler = (node: Node, ctx: Ctx) => Node[];

/** Text between the tags as written, for components whose children are literal output. */
function verbatim(node: Node, ctx: Ctx): string {
  const kids = node.children ?? [];
  if (kids.length === 1 && kids[0].type === "code") return kids[0].value;
  if (kids.length === 1 && /^mdx(Flow|Text)Expression$/.test(kids[0].type)) {
    const v = literal(kids[0].value);
    if (v !== undefined) return dedent(v);
  }
  if (!kids.length) return "";
  const first = kids[0].position?.start?.offset;
  const last = kids[kids.length - 1].position?.end?.offset;
  if (first === undefined || last === undefined) return kids.map(toText).join("\n");
  const lineStart = ctx.source.lastIndexOf("\n", first - 1) + 1;
  return dedent(ctx.source.slice(lineStart, last));
}

const CALLOUT_LABEL: Record<string, string> = {
  info: "Note", note: "Note", tip: "Tip", success: "Tip",
  warning: "Warning", caution: "Warning", danger: "Warning", error: "Warning",
};

/** <strong>/<em> as phrasing; as a block (own line) it becomes a paragraph. */
function wrap(type: "strong" | "emphasis", node: Node, ctx: Ctx): Node[] {
  const el: Node = { type, children: inline(ctx.kids()) };
  return node.type === "mdxJsxFlowElement" ? [paragraph([el])] : [el];
}

/** <ul>/<ol> with <li> children → a Markdown list. */
function list(ordered: boolean, node: Node, ctx: Ctx): Node[] {
  const items = (node.children ?? [])
    .filter((c: Node) => c.type.startsWith("mdxJsx") && c.name === "li")
    .map((li: Node) => {
      const kids = transformChildren(li.children ?? [], ctx.source, ctx.opts);
      const blocks = kids.every(isPhrasing) ? [paragraph(kids)] : kids;
      return { type: "listItem", spread: false, children: blocks };
    });
  return [{ type: "list", ordered, spread: false, children: items }];
}

const drop: Handler = () => [];
const unwrap: Handler = (_n, ctx) => ctx.kids();

const COMPONENTS: Record<string, Handler> = {
  // > **Note: title** …
  Callout(node, ctx) {
    const label = CALLOUT_LABEL[attr(node, "type") ?? "info"] ?? "Note";
    const title = attr(node, "title");
    const head = paragraph([strong(title ? `${label}: ${title}` : `${label}:`)]);
    const body = ctx.kids();
    // Untitled, it reads better on one line: **Note:** text
    if (!title && body.length && body[0].type === "paragraph") {
      body[0] = paragraph([...head.children!, text(" "), ...body[0].children!]);
      return [{ type: "blockquote", children: body }];
    }
    return [{ type: "blockquote", children: [head, ...body] }];
  },

  // **Step 2: title**, then the step's content. A heading would add anchors
  // the HTML page does not have.
  Step(node, ctx) {
    const n = attr(node, "number");
    const title = attr(node, "title") ?? "";
    return [paragraph([strong(n ? `Step ${n}: ${title}` : title)]), ...ctx.kids()];
  },
  Steps: unwrap,

  // Tabs: the label in bold, then the tab's content.
  CodeTabs: unwrap,
  Tabs: unwrap,
  Tab(node, ctx) {
    return [paragraph([strong(attr(node, "label") ?? "")]), ...ctx.kids()];
  },

  TerminalOutput(node, ctx) {
    const title = attr(node, "title");
    return [...(title ? [paragraph([{ type: "emphasis", children: [text(title)] }])] : []), code(verbatim(node, ctx), "text")];
  },
  CommandSignature(node, ctx) {
    return [code(verbatim(node, ctx), "bash")];
  },
  FileTree(node, ctx) {
    const title = attr(node, "title");
    return [code((title ? `# ${title}\n` : "") + verbatim(node, ctx), "text")];
  },
  DiffBlock(node, ctx) {
    const filename = attr(node, "filename");
    const body = verbatim(node, ctx);
    return [code((filename ? `# ${filename}\n` : "") + body, "diff")];
  },

  // A GFM table: Flag | Type | Default | Description
  OptionTable(node, ctx) {
    const rows = findElements(node, "Option");
    const cell = (children: Node[]): Node => ({ type: "tableCell", children });
    const header = { type: "tableRow", children: ["Flag", "Type", "Default", "Description"].map((h) => cell([text(h)])) };
    const body = rows.map((o: Node) => {
      const req = attr(o, "required") === "true";
      const opts = attr(o, "options");
      const desc = inline(transformChildren(o.children ?? [], ctx.source, ctx.opts));
      return {
        type: "tableRow",
        children: [
          cell([{ type: "inlineCode", value: attr(o, "flag") ?? "" }]),
          cell([text(attr(o, "type") ?? "")]),
          cell([text(attr(o, "default") ?? "")]),
          cell([...desc, ...(opts ? [text(` Values: ${opts}.`)] : []), ...(req ? [text(" (required)")] : [])]),
        ],
      };
    });
    return [{ type: "table", align: [null, null, null, null], children: [header, ...body] }];
  },
  // Only meaningful inside OptionTable, which reads it directly.
  Option(node, ctx) {
    const line = [{ type: "inlineCode", value: attr(node, "flag") ?? "" }, text(": "), ...inline(ctx.kids())];
    return node.type === "mdxJsxFlowElement" ? [paragraph(line)] : line;
  },

  Prerequisites(node, ctx) {
    const items = findElements(node, "Prerequisite").map((p) => {
      const href = attr(p, "href");
      const content = inline(transformChildren(p.children ?? [], ctx.source, ctx.opts));
      const line = href ? [link(absolute(href, ctx.opts), content)] : content;
      return { type: "listItem", spread: false, children: [paragraph(line)] };
    });
    return [paragraph([strong("Prerequisites")]), { type: "list", ordered: false, spread: false, children: items }];
  },
  // Only meaningful inside Prerequisites, which reads it directly.
  Prerequisite(node, ctx) {
    const content = inline(ctx.kids());
    return node.type === "mdxJsxFlowElement" ? [paragraph(content)] : content;
  },

  // Quiz: [label](https://kenly.dev/q/…?host=evnx)
  KenlyQuiz(node) {
    const quiz = attr(node, "quiz") ?? "";
    const label = attr(node, "label") ?? "Take the quiz on kenly.dev";
    return [paragraph([text("Quiz: "), link(`${KENLY_WEB}/q/${quiz}?host=${KENLY_HOST}`, [text(label)])])];
  },

  // [evnx scan](…/commands/scan.md): description
  CommandRef(node, ctx) {
    const command = attr(node, "command") ?? "";
    const name = command.replace(/^evnx\s+/, "").split(/\s+/)[0];
    const label = attr(node, "label");
    const url = ctx.opts.commandHref ? ctx.opts.commandHref(name) : absolute(`/guides/commands/${name}`, ctx.opts);
    return [paragraph([link(url, [{ type: "inlineCode", value: command }]), ...(label ? [text(`: ${label}`)] : [])])];
  },

  Figure(node, ctx) {
    const src = attr(node, "src") ?? "";
    const alt = attr(node, "alt") ?? "";
    const caption = inline(ctx.kids());
    return [
      paragraph([{ type: "image", url: absolute(src, ctx.opts), alt, title: null }]),
      ...(caption.length ? [paragraph([{ type: "emphasis", children: caption }])] : []),
    ];
  },

  // Blog only: the author's aside.
  AuthorNote(node, ctx) {
    const author = attr(node, "author");
    return [{ type: "blockquote", children: [paragraph([strong(author ? `Author's note (${author}):` : "Author's note:")]), ...ctx.kids()] }];
  },

  // Decorative: nothing a reader of the text needs.
  ExternalBadge: drop,
  VersionBadge: drop,
  Difficulty: drop,
  Mermaid: unwrap,

  // Plain HTML written as JSX.
  br: () => [{ type: "break" }],
  details: unwrap,
  summary(_n, ctx) {
    return [paragraph([strong(toText({ type: "x", children: ctx.kids() }))])];
  },
  kbd(node) {
    return [{ type: "inlineCode", value: toText(node) }];
  },
  code(node) {
    return [{ type: "inlineCode", value: toText(node) }];
  },
  strong(node, ctx) {
    return wrap("strong", node, ctx);
  },
  b(node, ctx) {
    return wrap("strong", node, ctx);
  },
  em(node, ctx) {
    return wrap("emphasis", node, ctx);
  },
  i(node, ctx) {
    return wrap("emphasis", node, ctx);
  },
  ul(node, ctx) {
    return list(false, node, ctx);
  },
  ol(node, ctx) {
    return list(true, node, ctx);
  },
  // Only meaningful inside ul/ol, which read it directly.
  li(_node, ctx) {
    return ctx.kids();
  },
  p(_node, ctx) {
    return [paragraph(inline(ctx.kids()))];
  },
  sup: unwrap,
  sub: unwrap,
  span: unwrap,
  div: unwrap,
  a(node, ctx) {
    return [link(absolute(attr(node, "href") ?? "", ctx.opts), ctx.kids())];
  },
  img(node, ctx) {
    return [{ type: "image", url: absolute(attr(node, "src") ?? "", ctx.opts), alt: attr(node, "alt") ?? "", title: null }];
  },
};

/** Root-relative → absolute on the right host. Fragments and absolute URLs are left alone. */
function absolute(url: string, opts: MdxToMarkdownOptions): string {
  if (!url.startsWith("/") || url.startsWith("//")) return url;
  const mapped = opts.href ? opts.href(url) : url;
  return mapped.startsWith("/") ? `${opts.host}${mapped}` : mapped;
}

function transformChildren(children: Node[], source: string, opts: MdxToMarkdownOptions): Node[] {
  const out: Node[] = [];
  for (const node of children) out.push(...transformNode(node, source, opts));
  return out;
}

function transformNode(node: Node, source: string, opts: MdxToMarkdownOptions): Node[] {
  switch (node.type) {
    case "mdxjsEsm":
      return [];
    case "mdxFlowExpression":
    case "mdxTextExpression": {
      if (isComment(node.value)) return [];
      const v = literal(node.value);
      if (v === undefined) {
        throw new Error(
          `mdxToMarkdown: cannot print the expression {${node.value.trim().slice(0, 60)}}` +
            (opts.source ? ` in ${opts.source}` : ""),
        );
      }
      return node.type === "mdxFlowExpression" ? [paragraph([text(v)])] : [text(v)];
    }
    case "mdxJsxFlowElement":
    case "mdxJsxTextElement": {
      const name: string = node.name ?? "";
      const handler = COMPONENTS[name];
      if (!handler) throw new UnknownComponentError(name || "<>", opts.source);
      let cached: Node[] | null = null;
      const ctx: Ctx = {
        source,
        opts,
        kids: () => (cached ??= transformChildren(node.children ?? [], source, opts)),
      };
      return handler(node, ctx);
    }
    case "link":
    case "definition":
      return [{ ...node, url: absolute(node.url, opts), children: node.children && transformChildren(node.children, source, opts) }];
    case "image":
      return [{ ...node, url: absolute(node.url, opts) }];
    default:
      return node.children ? [{ ...node, children: transformChildren(node.children, source, opts) }] : [node];
  }
}

const parser = unified().use(remarkParse).use(remarkMdx).use(remarkGfm);
const printer = unified().use(remarkGfm, { tablePipeAlign: false }).use(remarkStringify, {
  bullet: "-",
  fence: "`",
  fences: true,
  rule: "-",
  listItemIndent: "one",
  emphasis: "_",
});

/** Convert MDX source (frontmatter already removed) to Markdown. */
export function mdxToMarkdown(source: string, opts: MdxToMarkdownOptions): string {
  const tree = parser.parse(source) as unknown as Node;
  const root = { ...tree, children: transformChildren(tree.children ?? [], source, opts) };
  return String(printer.stringify(root as any)).trim() + "\n";
}

/** Component names with a mapping. Exported for the CI check and tests. */
export const MAPPED_COMPONENTS = Object.keys(COMPONENTS);
