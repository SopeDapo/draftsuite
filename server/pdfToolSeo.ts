const pages: Record<string, { title: string; description: string }> = {
  "/pdf/sign": { title: "Sign PDF Online Free", description: "Sign a PDF privately in your browser. Add signatures, initials, text, dates and checkboxes, preview and download without signup or watermark." },
  "/pdf-tools": { title: "Free PDF Tools", description: "Merge PDFs, extract selected pages into one PDF, or add a text watermark. Free browser-local processing without signup." },
  "/pdf-tools/merge": { title: "Merge PDFs", description: "Combine PDFs in your chosen order. Select files, arrange them, merge and download. Your PDFs stay in your browser." },
  "/pdf-tools/extract": { title: "Extract PDF Pages", description: "Select pages such as 1-3, 5, 8-10 and download one PDF. Free browser-local PDF extraction without signup." },
  "/pdf-tools/watermark": { title: "Add Watermark to PDF", description: "Add a diagonal text watermark to every page of a PDF, then download the result. Your PDF is not uploaded to ClientDocs." },
};
export function pdfToolHtml(html: string, pathname: string) {
  const page = pages[pathname];
  if (!page) return html;
  const cleaned = html.replace(/<title>[\s\S]*?<\/title>/i, "").replace(/<meta\b[^>]*(?:name=["'](?:description|robots)["']|property=["']og:[^"']+["'])[^>]*>/gi, "").replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi, "");
  return cleaned.replace("</head>", `<title>${page.title} | ClientDocs</title><meta name="description" content="${page.description}"><meta name="robots" content="index,follow"><link rel="canonical" href="https://clientdocs.app${pathname}"></head>`);
}
