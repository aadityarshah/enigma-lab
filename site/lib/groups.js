// Split a chapter's built content into groups: each panel with a heading starts a group; loose elements,
// empty placeholders and heading-less panels join the group before them.
export function groupsOf(mount) {
  const groups = [];
  const empty = (e) => !e.childElementCount && !e.textContent.trim();
  [...mount.children].forEach((k) => {
    const last = groups[groups.length - 1];
    const hasH3 = !!(k.querySelector && k.querySelector("h3"));
    const joinPrev = last && (empty(k) || (k.classList.contains("panel") && !hasH3) || (!k.classList.contains("panel") && !last.panel));
    if (joinPrev) last.els.push(k);
    else groups.push({ panel: k.classList.contains("panel"), els: [k] });
  });
  return groups;
}
