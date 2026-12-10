const ZIP_PATH = '/downloads/optoassess-android-studio.zip';
const ZIP_FILENAME = 'optoassess-android-studio.zip';

function hasValidZipSignature(bytes: Uint8Array): boolean {
  // Check local file header signature: PK\x03\x04
  if (bytes.length < 100_000) return false;
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    return false;
  }

  // Check End of Central Directory (EOCD) signature PK\x05\x06 within the last 65,557 bytes
  const scanStart = Math.max(0, bytes.length - 65_557);
  for (let i = bytes.length - 22; i >= scanStart; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      return true;
    }
  }
  return false;
}

export interface DownloadZipResult {
  ok: boolean;
  sizeBytes?: number;
  error?: string;
}

/**
 * Downloads the self-contained Android Studio project archive via fetch() instead of a raw
 * navigation anchor so PWA service workers cannot substitute index.html for the binary ZIP.
 * Verifies ZIP magic headers (PK\x03\x04 and EOCD PK\x05\x06) before triggering browser save.
 */
export async function downloadAndroidStudioZip(): Promise<DownloadZipResult> {
  try {
    const cacheBustedUrl = `${ZIP_PATH}?v=${Date.now()}`;
    const response = await fetch(cacheBustedUrl, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        Accept: 'application/zip, application/octet-stream',
      },
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Download failed (HTTP ${response.status}). Refresh the page and try again.`,
      };
    }

    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    if (!hasValidZipSignature(bytes)) {
      return {
        ok: false,
        error:
          'Received an invalid archive response. Please hard-refresh this page (Ctrl+Shift+R) and click Download again.',
      };
    }

    const blob = new Blob([buffer], { type: 'application/zip' });
    const objectUrl = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = ZIP_FILENAME;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    // Keep the object URL alive long enough for mobile/desktop download managers to finish reading.
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 15_000);

    return { ok: true, sizeBytes: bytes.length };
  } catch {
    return {
      ok: false,
      error: 'Network error while downloading the Android Studio archive. Please try again.',
    };
  }
}
