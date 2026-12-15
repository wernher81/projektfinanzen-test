// Icon-Verweise einer neuen Version im Update-Paket: Die App wird unter pf-app/<Kennung>/ nur virtuell vom
// Router ausgeliefert. iOS holt das Home-Bildschirm-Icon aber direkt vom Server, deshalb zeigen die Verweise
// auf die echten Dateien im Hauptordner der Website (../../datei.png).
export function rewriteIconLinks(html, rootIcons) {
 return html.replace(/(<link rel="(?:icon|apple-touch-icon)"[^>]*? href=")([^"?]+)([^"]*")/g,
  (all, start, file, end) => rootIcons.has(file) ? start + '../../' + file + end : all);
}
