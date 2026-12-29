import { Upload } from "lucide-react";
import { cn } from "@/lib/utils";

interface PdfUploadZoneProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  onClick?: () => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  multiple?: boolean;
  hasFiles?: boolean;
  label?: string;
  sublabel?: string;
}

export function PdfUploadZone({
  inputRef,
  onClick,
  onChange,
  multiple = false,
  hasFiles = false,
  label = "Upload PDF files",
  sublabel = "Drag and drop or click to select",
}: PdfUploadZoneProps) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors",
        hasFiles
          ? "border-primary/20 bg-primary/5"
          : "border-border hover:bg-secondary/30"
      )}
    >
      <input
        type="file"
        ref={inputRef}
        onChange={onChange}
        className="hidden"
        accept=".pdf"
        multiple={multiple}
      />
      <div className="mx-auto h-12 w-12 text-muted-foreground bg-secondary rounded-full flex items-center justify-center mb-4">
        <Upload className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-medium text-primary mb-1">
        {hasFiles ? "Replace file" : label}
      </h3>
      <p className="text-sm text-muted-foreground">{sublabel}</p>
    </div>
  );
}
