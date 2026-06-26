import { visit } from "unist-util-visit";
import type { Plugin } from "unified";
import type { Root, Element, Text, RootContent } from "hast";

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function rehypeGlossary(glossary: Record<string, string>): Plugin<[], Root> {
  return function () {
    // Build a single regex with all terms, longest first so multi-word terms match before their substrings.
    const terms = Object.keys(glossary).sort((a, b) => b.length - a.length);
    if (terms.length === 0) {
      return (_tree: Root) => undefined;
    }
    const pattern = new RegExp(`\\b(?:${terms.map(escapeRegex).join("|")})\\b`, "gi");
    const defs = new Map(terms.map((t) => [t.toLowerCase(), glossary[t]!]));

    return (tree: Root) => {
      const seen = new Set<string>(); // dedup per render (per message)
      visit(tree, "text", (node: Text, idx, parent) => {
        if (!parent || idx == null) return;
        if (parent.type === "element") {
          const tag = (parent as Element).tagName;
          if (tag === "code" || tag === "pre") return;
        }
        const value = node.value;
        pattern.lastIndex = 0;
        const newChildren: RootContent[] = [];
        let lastIdx = 0;
        let m: RegExpExecArray | null;
        let didReplace = false;
        while ((m = pattern.exec(value)) !== null) {
          const matchTerm = m[0];
          const key = matchTerm.toLowerCase();
          if (m.index > lastIdx) {
            newChildren.push({ type: "text", value: value.slice(lastIdx, m.index) });
          }
          if (seen.has(key)) {
            newChildren.push({ type: "text", value: matchTerm });
          } else {
            seen.add(key);
            didReplace = true;
            newChildren.push({
              type: "element",
              tagName: "span",
              properties: { title: defs.get(key) ?? "", className: ["glossary-term"] },
              children: [{ type: "text", value: matchTerm }],
            } as Element);
          }
          lastIdx = m.index + matchTerm.length;
        }
        if (!didReplace) return;
        if (lastIdx < value.length) {
          newChildren.push({ type: "text", value: value.slice(lastIdx) });
        }
        const children = (parent as { children: RootContent[] }).children;
        children.splice(idx, 1, ...newChildren);
        // Skip past the inserted nodes to avoid re-visiting
        return idx + newChildren.length;
      });
    };
  };
}
