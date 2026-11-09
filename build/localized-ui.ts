import ts from "typescript";
import type { Plugin } from "vite";

/** Translate rendered text only, keeping filtering values and input state intact.
 * Applied on every build, including future public components. React owns the
 * resulting text nodes; no DOM rewriting or third-party translation widget. */
export function transformLocalizedUi(source: string, filename: string): string {
  const file = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const f = ts.factory;
  let used = false;
  const wrap = (expression: ts.Expression) => {
    used = true;
    return f.createJsxElement(f.createJsxOpeningElement(f.createIdentifier("MxT"), undefined, f.createJsxAttributes([])), [f.createJsxExpression(undefined, expression)], f.createJsxClosingElement(f.createIdentifier("MxT")));
  };
  const links = new Set(file.statements.filter(ts.isImportDeclaration).filter(s => ts.isStringLiteral(s.moduleSpecifier) && s.moduleSpecifier.text === "next/link").map(s => s.importClause?.name?.text).filter((v): v is string => Boolean(v)));
  const transformed = ts.transform(file, [context => {
    const visit: ts.Visitor = node => {
      if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
        const opening = ts.isJsxElement(node) ? node.openingElement : node;
        const tag = opening.tagName.getText(file);
        const intrinsic = /^[a-z]/.test(tag);
        const special = intrinsic && (["a", "form", "option"].includes(tag) || opening.attributes.properties.some(p => ts.isJsxAttribute(p) && ["aria-label", "placeholder", "alt", "title"].includes(p.name.getText(file))));
        const localeLink = links.has(tag);
        const tagName = special ? f.createIdentifier("MxL") : localeLink ? f.createIdentifier("MxLink") : opening.tagName;
        if (special || localeLink) used = true;
        const visitedAttrs = ts.visitEachChild(opening.attributes,visit,context);
        const attrs = special ? f.createJsxAttributes([f.createJsxAttribute(f.createIdentifier("as"), f.createStringLiteral(tag)), ...visitedAttrs.properties]) : visitedAttrs;
        if (ts.isJsxSelfClosingElement(node)) return f.updateJsxSelfClosingElement(node, tagName, node.typeArguments, attrs);
        const children = node.children.map(child => {
          if (["option", "textarea", "script", "style"].includes(tag)) return ts.visitNode(child, visit) as ts.JsxChild;
          if (ts.isJsxText(child) && /\S/.test(child.text)) {
            // Match JSX whitespace folding while retaining intentional spaces.
            const lines = child.text.split(/\r?\n/);
            const text = lines.length === 1 ? child.text : lines.map((line, i) => i === 0 ? line.trimEnd() : i === lines.length - 1 ? line.trimStart() : line.trim()).filter(Boolean).join(" ");
            return wrap(f.createStringLiteral(text));
          }
          if (ts.isJsxExpression(child) && child.expression && !child.dotDotDotToken) return wrap(ts.visitNode(child.expression, visit) as ts.Expression);
          return ts.visitNode(child, visit) as ts.JsxChild;
        });
        return f.updateJsxElement(node, f.updateJsxOpeningElement(opening as ts.JsxOpeningElement, tagName, opening.typeArguments, attrs), children, f.updateJsxClosingElement(node.closingElement, tagName));
      }
      return ts.visitEachChild(node, visit, context);
    };
    return root => ts.visitNode(root, visit) as ts.SourceFile;
  }]);
  const result = transformed.transformed[0] as ts.SourceFile;
  if (!used) { transformed.dispose(); return source; }
  const added = f.createImportDeclaration(undefined, f.createImportClause(false, undefined, f.createNamedImports([
    f.createImportSpecifier(false, f.createIdentifier("T"), f.createIdentifier("MxT")),
    f.createImportSpecifier(false, f.createIdentifier("L"), f.createIdentifier("MxL")),
    f.createImportSpecifier(false, f.createIdentifier("LocaleLink"), f.createIdentifier("MxLink")),
  ])), f.createStringLiteral("@/components/language-provider"));
  // Keep 'use client' directives before imports.
  const statements = [...result.statements];
  const index = statements.findIndex(s => !ts.isExpressionStatement(s) || !ts.isStringLiteral(s.expression));
  statements.splice(index < 0 ? statements.length : index, 0, added);
  const output = ts.createPrinter().printFile(f.updateSourceFile(result, statements));
  transformed.dispose();
  return output;
}

export function localizedUi(): Plugin {
  return {
    name: "matrix-localized-ui", enforce: "pre",
    transform(source, id) {
      const file = id.split("?")[0].replaceAll("\\", "/");
      if (!file.endsWith(".tsx") || file.includes("node_modules/") || file.includes("/components/ui/") || /\/(admin|auth)\//.test(file) || file.endsWith("/layout.tsx") || /\/(language-provider|admin[^/]*|pageview-tracker)\.tsx$/.test(file)) return;
      if (!/\/(app|components)\//.test(file)) return;
      return { code: transformLocalizedUi(source, file), map: null };
    },
  };
}
