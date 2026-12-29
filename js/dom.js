// V_134: page elements in one line. Every window of the 3D city's phone and shops had its own copy of these.

/** An element with its class and its text (never as HTML: a friend's name can be in it). */
export function el(tag, cls = '', text = null) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/** A button that does `act`. `key` names it, so the focus finds it again after the window is drawn anew. */
export function button(key, cls, text, act) {
  const b = el('button', cls, text);
  b.type = 'button';
  b.dataset.key = key;
  b.addEventListener('click', act);
  return b;
}

/** New words only when they are new: a screen reader says every change. */
export const setText = (node, words) => { if (node.textContent !== words) node.textContent = words; };
