import { renderItemDialog } from './render.js';

/**
 * Accessible item details built on the native <dialog> element.
 * Native showModal() provides the focus trap, inert background and Escape key.
 */
export class ItemDialog {
  constructor({ dialog, content, closeButton, onClose }) {
    this.dialog = dialog;
    this.content = content;
    this.closeButton = closeButton;
    this.onClose = onClose;
    this.trigger = null;
    this.fallbackFocus = null;

    if (!this.dialog || !this.content || !this.closeButton) {
      throw new Error('ItemDialog: dialog elements are missing.');
    }

    this.closeButton.addEventListener('click', () => this.close());
    this.dialog.addEventListener('click', (event) => {
      if (event.target === this.dialog) this.close();
    });
    this.dialog.addEventListener('close', () => this.#handleClosed());
    this.dialog.addEventListener('keydown', (event) => this.#handleKeydown(event));
  }

  /** Keep Tab / Shift+Tab cycling inside the dialog, even with a single focusable control. */
  #handleKeydown(event) {
    if (event.key !== 'Tab' || !this.dialog.open) return;
    const focusable = Array.from(this.dialog.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    )).filter((element) => !element.hidden && element.getClientRects().length > 0);
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !this.dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !this.dialog.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  get isOpen() {
    return this.dialog.open;
  }

  open(item, category, settings, { trigger = null, fallbackFocus = null } = {}) {
    this.trigger = trigger;
    this.fallbackFocus = fallbackFocus;
    this.content.innerHTML = renderItemDialog(item, category, settings);
    if (!this.dialog.open) this.dialog.showModal();
    document.documentElement.classList.add('dialog-open');
    this.closeButton.focus({ preventScroll: true });
  }

  close() {
    if (this.dialog.open) this.dialog.close();
  }

  #handleClosed() {
    document.documentElement.classList.remove('dialog-open');
    const target = this.trigger && this.trigger.isConnected ? this.trigger : this.fallbackFocus;
    this.trigger = null;
    this.fallbackFocus = null;
    if (target && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    }
    if (typeof this.onClose === 'function') this.onClose();
  }
}
