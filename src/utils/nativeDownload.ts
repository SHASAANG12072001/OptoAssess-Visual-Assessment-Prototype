interface AndroidFileBridge {
  saveBase64File: (base64Data: string, fileName: string, mimeType: string) => boolean;
}

declare global {
  interface Window {
    AndroidFileBridge?: AndroidFileBridge;
  }
}

export function isAndroidBridgeAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.AndroidFileBridge);
}

/**
 * Saves a UTF-8 text file (such as CSV) natively into Android Downloads when running
 * inside the compiled Android Studio APK, or triggers a standard browser download on web.
 */
export function saveTextFile(content: string, filename: string, mimeType: string): void {
  if (window.AndroidFileBridge) {
    const bytes = new TextEncoder().encode(content);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);
    if (window.AndroidFileBridge.saveBase64File(base64, filename, mimeType)) {
      return;
    }
  }

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Attempts to save a base64-encoded binary file (such as a jsPDF report) natively
 * into Android Downloads when running inside the Android Studio APK.
 * Returns true if handled natively, false to fall back to standard browser save.
 */
export function trySaveBase64OnAndroid(
  base64Data: string,
  filename: string,
  mimeType: string
): boolean {
  if (!window.AndroidFileBridge) return false;
  return Boolean(window.AndroidFileBridge.saveBase64File(base64Data, filename, mimeType));
}
