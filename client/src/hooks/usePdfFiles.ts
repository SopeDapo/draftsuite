import { useState, useRef, useCallback } from "react";

export function usePdfFiles(allowMultiple = false) {
  const [files, setFiles] = useState<File[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>, onAdd?: (count: number) => void) => {
      if (e.target.files && e.target.files.length > 0) {
        const newFiles = Array.from(e.target.files).filter(
          (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
        );
        if (newFiles.length === 0) return;

        setFiles((prev) => (allowMultiple ? [...prev, ...newFiles] : newFiles));
        onAdd?.(newFiles.length);
      }
    },
    [allowMultiple]
  );

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const reset = useCallback(() => {
    setFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const openFileDialog = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  return {
    files,
    setFiles,
    fileInputRef,
    handleFileChange,
    removeFile,
    reset,
    openFileDialog,
  };
}
