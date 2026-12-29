import { Button } from "@/components/ui/button";
import { File as FileIcon, X } from "lucide-react";

interface FileListProps {
  files: File[];
  onRemove: (index: number) => void;
  pageCounts?: Record<number, number>;
}

export function FileList({ files, onRemove, pageCounts }: FileListProps) {
  return (
    <div className="space-y-2">
      {files.map((file, index) => (
        <div
          key={`${file.name}-${index}`}
          className="flex items-center justify-between p-3 bg-secondary/30 rounded-md border border-border"
        >
          <div className="flex items-center space-x-3 overflow-hidden">
            <FileIcon className="h-4 w-4 text-primary flex-shrink-0" />
            <span className="text-sm truncate max-w-[200px] md:max-w-md">
              {file.name}
            </span>
            <span className="text-xs text-muted-foreground">
              ({(file.size / 1024 / 1024).toFixed(2)} MB
              {pageCounts?.[index] ? ` • ${pageCounts[index]} pages` : ""})
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground hover:text-destructive"
            onClick={() => onRemove(index)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
