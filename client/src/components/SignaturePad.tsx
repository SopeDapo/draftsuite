import { useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, Pen, Eraser, Check } from "lucide-react";

interface SignaturePadProps {
  onSignatureSave: (signature: string) => void;
  initialSignature?: string | null;
}

export function SignaturePad({ onSignatureSave, initialSignature }: SignaturePadProps) {
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [uploadedSignature, setUploadedSignature] = useState<string | null>(initialSignature || null);
  const [activeTab, setActiveTab] = useState<string>("draw");

  const handleClear = () => {
    sigCanvas.current?.clear();
  };

  const handleSaveDrawn = () => {
    if (sigCanvas.current && !sigCanvas.current.isEmpty()) {
      const signature = sigCanvas.current.toDataURL();
      onSignatureSave(signature);
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setUploadedSignature(result);
        onSignatureSave(result);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <Card>
      <CardContent className="p-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="draw" className="gap-2">
              <Pen className="h-4 w-4" /> Draw
            </TabsTrigger>
            <TabsTrigger value="upload" className="gap-2">
              <Upload className="h-4 w-4" /> Upload
            </TabsTrigger>
          </TabsList>

          <TabsContent value="draw" className="space-y-4">
            <div className="border-2 border-dashed rounded-lg bg-white">
              <SignatureCanvas
                ref={sigCanvas}
                canvasProps={{
                  className: "w-full h-40 cursor-crosshair",
                }}
                backgroundColor="white"
              />
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleClear}
                className="gap-2"
              >
                <Eraser className="h-4 w-4" /> Clear
              </Button>
              <Button
                size="sm"
                onClick={handleSaveDrawn}
                className="gap-2"
              >
                <Check className="h-4 w-4" /> Save Signature
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="upload" className="space-y-4">
            <div className="border-2 border-dashed rounded-lg p-8 text-center">
              {uploadedSignature ? (
                <div className="space-y-4">
                  <img
                    src={uploadedSignature}
                    alt="Signature"
                    className="max-h-32 mx-auto"
                  />
                  <p className="text-sm text-muted-foreground">
                    Signature uploaded successfully
                  </p>
                </div>
              ) : (
                <label className="cursor-pointer block">
                  <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground mb-1">
                    Click to upload signature image
                  </p>
                  <p className="text-xs text-muted-foreground">
                    PNG, JPG up to 2MB
                  </p>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={handleUpload}
                  />
                </label>
              )}
            </div>
            {uploadedSignature && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setUploadedSignature(null);
                  onSignatureSave("");
                }}
                className="w-full"
              >
                Remove Signature
              </Button>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
