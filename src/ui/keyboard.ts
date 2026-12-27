/**
 * iOS only opens its keyboard for a focus() made inside the tap itself. The game's own input appears a moment
 * later, so focus a stand-in during the tap; the keyboard then stays open when focus moves to the real input.
 */
export function openPhoneKeyboard(): void {
  const el = document.createElement('input');
  el.inputMode = 'numeric';
  el.autocomplete = 'off';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px';
  document.body.append(el);
  el.focus({ preventScroll: true });
  window.setTimeout(() => el.remove(), 1500);
}
