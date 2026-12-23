import { Platform } from 'react-native';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

export interface ConfirmRequest extends ConfirmOptions {
  onConfirm: () => void;
}

type ConfirmHandler = (request: ConfirmRequest) => void;

let activeHandler: ConfirmHandler | null = null;

/** Registers the app-wide custom dialog host. Returns an unregister callback. */
export function registerConfirmHandler(handler: ConfirmHandler): () => void {
  activeHandler = handler;
  return () => {
    if (activeHandler === handler) {
      activeHandler = null;
    }
  };
}

/**
 * Asks the user to confirm an action using InkShelf's custom confirm dialog.
 * Falls back to `window.confirm` only if no UI dialog host is mounted.
 */
export function confirmAction(
  options: ConfirmOptions,
  onConfirm: () => void,
): void {
  if (activeHandler) {
    activeHandler({ ...options, onConfirm });
    return;
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (window.confirm(`${options.title}\n\n${options.message}`)) onConfirm();
  }
}
