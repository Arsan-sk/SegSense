import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Leaf, Trash2, Wrench, FileText, Wine, Zap } from "lucide-react";

export interface ClassificationData {
  category: string;
  confidence: number;
  isCorrect: boolean;
  suggestions?: string[];
  topK?: { category: string; confidence: number }[];
  imageDataUrl?: string; // for thumbnails in history
}

interface ClassificationResultProps {
  result: ClassificationData;
  onClose: () => void;
}

const categoryIcons = {
  Biodegradable: Leaf,
  Plastic: Trash2,
  Metal: Wrench,
  Paper: FileText,
  Glass: Wine,
  Hazardous: Zap,
};

const categoryColors = {
  Biodegradable: "bg-green-100 text-green-800",
  Plastic: "bg-blue-100 text-blue-800",
  Metal: "bg-gray-100 text-gray-800",
  Paper: "bg-yellow-100 text-yellow-800",
  Glass: "bg-purple-100 text-purple-800",
  Hazardous: "bg-red-100 text-red-800",
};

export function ClassificationResult({ result, onClose }: ClassificationResultProps) {
  const Icon = categoryIcons[result.category as keyof typeof categoryIcons] || Trash2;
  const colorClass = categoryColors[result.category as keyof typeof categoryColors] || "bg-gray-100 text-gray-800";

  // Flip card interaction
  const [flipped, setFlipped] = useState(false);

  return (
    <Card className="w-full max-w-md mx-auto border-l-4 border-l-primary">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Icon className="w-5 h-5" />
            Classification Result
          </div>
          <div className="flex items-center gap-1">
            {result.isCorrect ? (
              <CheckCircle className="w-5 h-5 text-success" />
            ) : (
              <XCircle className="w-5 h-5 text-danger" />
            )}
          </div>
        </CardTitle>
        <CardDescription>
          AI confidence: {(result.confidence * 100).toFixed(1)}%
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          className="relative w-full h-56 [perspective:1000px]"
          onClick={() => setFlipped((f) => !f)}
        >
          <div className={`absolute inset-0 transition-transform duration-500 [transform-style:preserve-3d] ${flipped ? '[transform:rotateY(180deg)]' : ''}`}>
            {/* Front side - primary result */}
            <div className="absolute inset-0 bg-card rounded-lg p-4 [backface-visibility:hidden]">
              <div className="flex items-center justify-between">
                <Badge className={colorClass}>{result.category}</Badge>
                <Badge variant={result.isCorrect ? 'default' : 'destructive'}>
                  {result.isCorrect ? 'Correct Segregation' : 'Incorrect Segregation'}
                </Badge>
              </div>
              <div className="mt-4">
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-green-600" style={{ width: `${Math.min(100, Math.max(0, result.confidence * 100)).toFixed(0)}%` }} />
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {result.category} • {(result.confidence * 100).toFixed(1)}%
                </div>
              </div>
              {result.suggestions && result.suggestions.length > 0 && (
                <div className="space-y-2 mt-4">
                  <h4 className="font-semibold text-sm">Suggestions:</h4>
                  <ul className="space-y-1">
                    {result.suggestions.map((suggestion, index) => (
                      <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                        <div className="w-1.5 h-1.5 bg-civic-secondary rounded-full mt-2 flex-shrink-0" />
                        {suggestion}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="text-xs text-muted-foreground mt-3">Click card to view other possibilities</div>
            </div>

            {/* Back side - other possibilities */}
            <div className="absolute inset-0 bg-card rounded-lg p-4 [backface-visibility:hidden] [transform:rotateY(180deg)]">
              <h4 className="font-semibold text-sm mb-2">Other Possibilities:</h4>
              {result.topK && result.topK.length > 0 ? (
                <div className="space-y-2">
                  {result.topK.map((item, idx) => (
                    <div key={`${item.category}-${idx}`} className="flex items-center justify-between rounded-md border p-2">
                      <div className="text-sm">{item.category}</div>
                      <div className="text-sm text-green-600 font-medium">{(item.confidence * 100).toFixed(1)}%</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">No alternate predictions available.</div>
              )}
              <div className="text-xs text-muted-foreground mt-3">Click card to flip back</div>
            </div>
          </div>
        </div>

        <div className="pt-4">
          <button onClick={onClose} className="text-sm text-primary hover:underline">
            Classify Another Item →
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
