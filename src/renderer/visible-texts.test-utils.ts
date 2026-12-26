import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Inventario de los textos del código que la app puede mostrar: literales, plantillas y texto JSX, más el catálogo
// de plantas. Quedan fuera los comentarios, las pruebas, sus datos y los alias con que se leen libros anteriores.

const SRC = path.resolve(__dirname, '..');
const SKIP = /\.test\.tsx?$|test-fixtures|test-book|test-utils/;

export interface VisibleText {
  file: string;
  line: number;
  text: string;
}

/** ¿El literal es un nombre aceptado al leer un libro (`aliases:` o el tercer argumento de `def(…)`)? */
function isAlias(node: ts.Node): boolean {
  const list = node.parent;
  if (!ts.isArrayLiteralExpression(list)) return false;
  const owner = list.parent;
  if (ts.isPropertyAssignment(owner)) return owner.name.getText() === 'aliases';
  return ts.isCallExpression(owner) && owner.expression.getText() === 'def' && owner.arguments[2] === list;
}

function fromSource(file: string, root: string): VisibleText[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const found: VisibleText[] = [];
  const visit = (node: ts.Node): void => {
    const literal =
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node);
    if (literal && !ts.isImportDeclaration(node.parent) && !isAlias(node)) {
      const text = node.text.replace(/\s+/g, ' ').trim();
      if (text !== '') {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push({ file: path.relative(root, file).replaceAll('\\', '/'), line: line + 1, text });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function fromJson(file: string, root: string): VisibleText[] {
  const relative = path.relative(root, file).replaceAll('\\', '/');
  const found: VisibleText[] = [];
  const visit = (value: unknown): void => {
    if (typeof value === 'string') found.push({ file: relative, line: 0, text: value });
    else if (typeof value === 'object' && value !== null) Object.values(value).forEach(visit);
  };
  visit(JSON.parse(readFileSync(file, 'utf8')));
  return found;
}

export function visibleTexts(root: string = SRC): VisibleText[] {
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => path.join(root, f));
  return [
    ...files.filter((f) => /\.tsx?$/.test(f) && !SKIP.test(f)).flatMap((f) => fromSource(f, root)),
    ...fromJson(path.join(root, 'modules/energy-plants/catalog/catalog.json'), root),
  ];
}
