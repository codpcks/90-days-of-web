import { javascriptLanguage } from '@codemirror/lang-javascript';
// Adds a small check to every loop, so that an endless loop ends with a clear
// message instead of freezing the preview. Line numbers stay the same.
export function guardJs(code) {
  if (!/\b(for|while|do)\b/.test(code)) return code;
  const ins = []; let broken = false;
  javascriptLanguage.parser.parse(code).iterate({ enter: n => {
    if (n.type.isError) broken = true;
    if (!['ForStatement', 'WhileStatement', 'DoStatement'].includes(n.name)) return;
    const body = n.name === 'DoStatement' ? n.node.firstChild?.nextSibling : n.node.lastChild;
    if (!body) return;
    if (body.name === 'Block') ins.push([body.from + 1, '__loop();']);
    else ins.push([body.from, '{__loop();'], [body.to, '}']);
  } });
  if (broken) return code;
  return ins.map((x, i) => [...x, i]).sort((a, b) => b[0] - a[0] || a[2] - b[2]).reduce((s, [at, t]) => s.slice(0, at) + t + s.slice(at), code);
}
export const guardHtml = html => html.replace(/(<script>)([\s\S]*?)(<\/script>)/gi, (_, a, b, c) => a + guardJs(b) + c);
