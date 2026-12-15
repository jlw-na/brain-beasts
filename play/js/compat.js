// Small fixes for older Android / Fire WebViews (Chromium before 84). Safari 16 on the iPad needs none
// of this, so everything here checks for the missing feature first and does nothing when it's present.
//
// Flex `gap`: Chromium 83 lays flex rows and columns out as if `gap` weren't there, though it still
// reports the value through getComputedStyle. So where it's missing, turn the gap into margins (only where
// the item has no margin of its own): on a single line, the whole gap before every item but the first; on
// wrapping lines, half the gap on both sides of every item, which leaves an extra half gap at the outer edges
// but keeps centred rows centred.

function flexGapWorks() {
  const box = document.createElement('div');
  box.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
  box.appendChild(document.createElement('div'));
  box.appendChild(document.createElement('div'));
  document.body.appendChild(box);
  const works = box.scrollHeight === 1;
  box.remove();
  return works;
}

const done = new WeakSet();

function fixContainer(el) {
  const cs = getComputedStyle(el);
  if (!cs.display.endsWith('flex')) return;
  const rowGap = parseFloat(cs.rowGap) || 0, colGap = parseFloat(cs.columnGap) || 0;
  if (!rowGap && !colGap) return;
  const column = cs.flexDirection.startsWith('column');
  const wrap = cs.flexWrap !== 'nowrap';
  const along = column ? rowGap : colGap;            // between items in a line
  const across = wrap ? (column ? colGap : rowGap) : 0; // between wrapped lines
  const reverse = cs.flexDirection.endsWith('reverse');
  let first = true;
  for (const child of el.children) {
    const c = getComputedStyle(child);
    if (c.display === 'none' || c.position === 'absolute' || c.position === 'fixed') continue;
    const isFirst = first;
    first = false;
    if (done.has(child)) continue;
    done.add(child);
    const pad = (gap, a, b) => {
      if (!gap || parseFloat(c[a]) || parseFloat(c[b])) return;
      child.style[a] = child.style[b] = gap / 2 + 'px';
    };
    if (wrap) {
      if (column) { pad(along, 'marginTop', 'marginBottom'); pad(across, 'marginLeft', 'marginRight'); }
      else { pad(along, 'marginLeft', 'marginRight'); pad(across, 'marginTop', 'marginBottom'); }
    } else if (!isFirst && along) {
      // One line: the whole gap goes before every item but the first, exactly like real `gap`.
      const side = column ? (reverse ? 'marginBottom' : 'marginTop') : (reverse ? 'marginRight' : 'marginLeft');
      if (!parseFloat(c[side])) child.style[side] = along + 'px';
    }
  }
}

function fixTree(root) {
  if (root.nodeType !== 1) return;
  fixContainer(root);
  for (const el of root.querySelectorAll('*')) fixContainer(el);
}

// `aspect-ratio` (Chromium 88+): the house furniture is sized by height only, with an inline aspect-ratio
// giving the width. Where that's missing, read the ratio from the style attribute and set the width from
// the rendered height, again whenever the piece resizes.
const ratioWorks = !!(window.CSS && CSS.supports && CSS.supports('aspect-ratio', '1'));
const ratioOf = new WeakMap();
const sizer = !ratioWorks && window.ResizeObserver && new ResizeObserver(entries => {
  for (const e of entries) {
    const r = ratioOf.get(e.target);
    if (r) e.target.style.width = e.target.offsetHeight * r + 'px';
  }
});
function fixRatios(root) {
  if (!sizer || root.nodeType !== 1) return;
  const list = root.matches('[style*="aspect-ratio"]') ? [root] : [];
  list.push(...root.querySelectorAll('[style*="aspect-ratio"]'));
  for (const el of list) {
    if (ratioOf.has(el)) continue;
    const m = /aspect-ratio:\s*([\d.]+)(?:\s*\/\s*([\d.]+))?/.exec(el.getAttribute('style'));
    if (!m) continue;
    ratioOf.set(el, +m[1] / (m[2] ? +m[2] : 1));
    sizer.observe(el);
  }
}

const gapWorks = flexGapWorks();
if (!gapWorks || sizer) {
  const pending = new Set();
  let queued = false;
  const flush = () => {
    queued = false;
    for (const el of pending) {
      if (!el.isConnected) continue;
      if (!gapWorks) fixTree(el);
      fixRatios(el);
    }
    pending.clear();
  };
  const queue = el => {
    pending.add(el);
    if (!queued) { queued = true; requestAnimationFrame(flush); }
  };
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') {
        queue(m.target); // a new item may have joined a flex row
        for (const n of m.addedNodes) if (n.nodeType === 1) queue(n);
      } else queue(m.target); // class / hidden changed: may have become a visible flex box
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
  queue(document.body);
}
