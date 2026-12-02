/** Hands a file over: share sheet when the browser can share files, else a blob download. Returns false if the owner cancelled. */
export async function deliver(file: File): Promise<boolean> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (typeof nav.share === "function" && typeof nav.canShare === "function" && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return false; // cancelled: not an export
      // Any other share failure: fall through to the download.
    }
  }
  const url = URL.createObjectURL(file); // blob: URL, never leaves the page (safety rule 1)
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
