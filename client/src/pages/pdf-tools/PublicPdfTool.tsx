import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { PdfToolShell } from "@/components/pdf-tools/PdfToolShell";
import { Button } from "@/components/ui/button";
import { usePdfWorker } from "@/hooks/usePdfWorker";
import { validatePdfInputs } from "../../../../shared/pdfSafety";

const tools = {
  merge: { title: "Merge PDFs", description: "Combine PDFs into one file in your chosen order. Select at least two files, arrange them, then merge and download." },
  extract: { title: "Extract PDF Pages", description: "Create one PDF containing selected pages. Enter page numbers or ranges such as 1-3, 5, 8-10, then extract and download." },
  watermark: { title: "Add Watermark", description: "Add a diagonal text watermark to every page. Select a PDF, enter your text, then process and download." },
};

export default function PublicPdfTool({ tool }: { tool: keyof typeof tools }) {
  const [files, setFiles] = useState<File[]>([]);
  const [selection, setSelection] = useState("");
  const [text, setText] = useState("CONFIDENTIAL");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const generation = useRef(0);
  const active = useRef(false);
  const { process, cancel } = usePdfWorker();
  useEffect(() => () => { generation.current++; }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  function reset() { generation.current++; active.current = false; cancel(); setBusy(false); setFiles([]); setUrl(null); setError(""); if (input.current) input.current.value = ""; }
  function add(incoming: FileList | null) {
    if (!incoming || active.current) return;
    const selected = Array.from(incoming);
    const next = tool === "merge" ? [...files, ...selected] : selected;
    try {
      if (next.some(file => !file.name.toLowerCase().endsWith(".pdf"))) throw new Error("Select PDF files only.");
      if (tool !== "merge" && next.length !== 1) throw new Error("Select one PDF for this tool.");
      validatePdfInputs(next.map(file => file.size)); setFiles(next); setUrl(null); setError("");
    } catch (error) { setError((error as Error).message); }
    if (input.current) input.current.value = "";
  }
  async function run() {
    if (active.current) return;
    active.current = true; setBusy(true); setError(""); setUrl(null);
    const version = ++generation.current;
    try {
      validatePdfInputs(files.map(file => file.size));
      if (tool === "merge" && files.length < 2) throw new Error("Select at least two PDFs to merge.");
      const buffers = await Promise.all(files.map(file => file.arrayBuffer()));
      if (generation.current !== version) return;
      const result = await process(tool === "merge" ? { type: "merge", files: buffers } : tool === "extract" ? { type: "extract", file: buffers[0], ranges: selection } : { type: "watermark", file: buffers[0], text });
      if (generation.current === version) setUrl(URL.createObjectURL(new Blob([result as BlobPart], { type: "application/pdf" })));
    } catch (error) { if (generation.current === version) setError((error as Error).message); }
    finally { if (generation.current === version) { active.current = false; setBusy(false); } }
  }
  return <PdfToolShell {...tools[tool]} canonicalPath={`/pdf-tools/${tool}`}>
    <div className="rounded-xl border bg-card p-6 space-y-5">
      <button type="button" disabled={busy} onClick={() => input.current?.click()}
        onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); add(event.dataTransfer.files); }}
        className={`w-full rounded-lg border-2 border-dashed p-10 focus-visible:ring-2 ${dragging ? "border-primary bg-primary/10" : "border-border"}`}>
        Drop PDFs here or click to select
      </button>
      <input ref={input} type="file" className="hidden" accept=".pdf,application/pdf" multiple={tool === "merge"} onChange={event => add(event.target.files)} />
      <p className="text-sm text-muted-foreground">Limits: 25 MiB per file, 100 MiB combined, 20 files, 500 input pages, 60 seconds processing.</p>
      <ol className="space-y-2">{files.map((file, index) => <li key={`${index}-${file.name}`} className="flex flex-wrap items-center gap-2">
        <span className="flex-1 break-all">{index + 1}. {file.name}</span>
        {tool === "merge" && <><Button variant="outline" disabled={busy || index === 0} aria-label={`Move ${file.name} up`} onClick={() => { setFiles(previous => { const next = [...previous]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; }); setUrl(null); }}>Up</Button><Button variant="outline" disabled={busy || index === files.length - 1} aria-label={`Move ${file.name} down`} onClick={() => { setFiles(previous => { const next = [...previous]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; return next; }); setUrl(null); }}>Down</Button></>}
        <Button variant="outline" disabled={busy} onClick={() => { setFiles(previous => previous.filter((_, i) => i !== index)); setUrl(null); }}>Remove</Button>
      </li>)}</ol>
      {tool === "extract" && <label className="block">Pages to extract<input className="block w-full border rounded p-2" disabled={busy} value={selection} onChange={event => { setSelection(event.target.value); setUrl(null); }} placeholder="1-3, 5, 8-10" /><span className="text-sm">Pages follow the entered order. Duplicate pages are rejected. The result is one PDF.</span></label>}
      {tool === "watermark" && <label className="block">Watermark text<input className="block w-full border rounded p-2" disabled={busy} maxLength={30} value={text} onChange={event => { setText(event.target.value); setUrl(null); }} /></label>}
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <div className="flex gap-3"><Button disabled={busy || !files.length} onClick={() => void run()}>{busy ? "Processing…" : tools[tool].title}</Button><Button variant="outline" onClick={reset}>{busy ? "Cancel" : "Reset"}</Button></div>
      {url && <div className="space-y-4"><a className="inline-block underline font-semibold" href={url} download={`${tool}-result.pdf`}>Download PDF</a><p>{tool === 'merge' ? 'Keep client documents organized in a free workspace.' : tool === 'extract' ? 'Collect and manage documents directly from your clients.' : 'Create professional quotations and invoices in a free workspace.'} <Link href="/login" className="underline">Create a free workspace</Link></p></div>}
      <nav aria-label="Other PDF tools" className="flex gap-4 flex-wrap"><Link href="/pdf/sign" className="underline">Sign PDF</Link>{Object.entries(tools).filter(([key]) => key !== tool).map(([key, value]) => <Link key={key} href={`/pdf-tools/${key}`} className="underline">{value.title}</Link>)}</nav>
    </div>
  </PdfToolShell>;
}
