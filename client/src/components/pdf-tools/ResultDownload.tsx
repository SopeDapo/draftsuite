import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

interface ResultDownloadProps {
  title?: string;
  subtitle?: string;
  filename?: string;
  url: string;
  onReset: () => void;
  resetLabel?: string;
}

export function ResultDownload({
  title = "Your file is ready!",
  subtitle,
  filename = "processed-document.pdf",
  url,
  onReset,
  resetLabel = "Process Another",
}: ResultDownloadProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="h-20 w-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
        <Download className="h-10 w-10" />
      </div>
      <div className="text-center">
        <h2 className="text-2xl font-bold text-primary">{title}</h2>
        {subtitle && (
          <p className="text-muted-foreground mt-2">{subtitle}</p>
        )}
      </div>
      <div className="flex gap-4">
        <a href={url} download={filename}>
          <Button size="lg" className="gap-2">
            <Download className="h-4 w-4" /> Download PDF
          </Button>
        </a>
        <Button variant="outline" size="lg" onClick={onReset}>
          {resetLabel}
        </Button>
      </div>
    </div>
  );
}
