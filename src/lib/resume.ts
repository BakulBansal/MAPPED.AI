const MAX_EXTRACTED_CHARACTERS = 100_000;

export async function extractResumeText(file: File) {
  const extension = file.name.toLowerCase().split(".").pop();

  if (extension === "txt" || file.type === "text/plain") {
    return file.text();
  }

  if (extension !== "pdf" && file.type !== "application/pdf") {
    throw new Error("Choose a PDF or TXT resume.");
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "../../node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    const pages: string[] = [];
    let totalCharacters = 0;
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageText = content.items.map((item) => "str" in item ? item.str : "").join(" ");
      totalCharacters += pageText.length;
      if (totalCharacters > MAX_EXTRACTED_CHARACTERS) {
        throw new Error("This resume contains too much text to store locally. Use a shorter file.");
      }
      pages.push(pageText);
    }
    return pages.join("\n\n");
  } finally {
    await task.destroy();
  }
}

export function validateResumeText(text: string) {
  const normalized = text.trim();
  if (!normalized) throw new Error("No readable text was found. Scanned PDFs may need OCR first.");
  if (normalized.length > MAX_EXTRACTED_CHARACTERS) {
    throw new Error("This resume contains too much text to store locally. Use a shorter file.");
  }
  return normalized;
}
