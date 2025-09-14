import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ImageCapture } from "./ImageCapture";
import { ClassificationResult, ClassificationData } from "./ClassificationResult";
import { Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Home, TrendingUp, Award } from "lucide-react";
import { addClassification, getAreas, getBins, loadState, subscribeToStorage } from "@/lib/storage";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download } from "lucide-react";
import { predict } from "@/lib/classifier";
import { BIN_CAPACITY, WASTE_CATEGORIES } from "@/lib/constants";

const suggestionsMap: Record<string, string[]> = {
  Biodegradable: ["Consider composting at home", "Separate wet and dry waste"],
  Plastic: ["Check recycling symbols", "Avoid single-use plastics"],
  Metal: ["Clean containers before disposal", "Separate aluminum from steel"],
  Paper: ["Remove staples and clips", "Keep dry for better recycling"],
  Glass: ["Handle with care", "Separate by color if possible"],
  Hazardous: ["Take to designated disposal centers", "Never mix with regular waste"],
};

const pieColors = ["#10b981", "#3b82f6", "#6b7280", "#eab308", "#8b5cf6", "#ef4444"];

export function HouseholdDashboard() {
  const [selectedArea, setSelectedArea] = useState<string>("");
  const [selectedDustbin, setSelectedDustbin] = useState<string>("");
  const [classificationResult, setClassificationResult] = useState<ClassificationData | null>(null);
  const [tick, setTick] = useState(0); // triggers refresh from storage

  useEffect(() => {
    const unsub = subscribeToStorage(() => setTick((t) => t + 1));
    return unsub;
  }, []);

  const areas = useMemo(() => getAreas(loadState()), [tick]);
  const bins = useMemo(() => (selectedArea ? getBins(selectedArea, loadState()) : []), [selectedArea, tick]);
  const selectedBin = useMemo(() => bins.find((b) => b.id === selectedDustbin) || null, [bins, selectedDustbin]);

  const handleImageCapture = async (imageData: string, source: 'upload' | 'camera') => {
    const pred = await predict(imageData);
    const topK = await (async () => {
      try {
        const { predictTopK } = await import("@/lib/classifier");
        return await predictTopK(imageData, 3);
      } catch {
        return [] as { category: string; confidence: number }[];
      }
    })();
    const result: ClassificationData = {
      category: pred.category,
      confidence: pred.confidence,
      isCorrect: Math.random() > 0.3, // Placeholder correctness until human feedback loop exists
      suggestions: suggestionsMap[pred.category] || [],
      topK: topK.filter((i) => i.category !== pred.category),
      imageDataUrl: imageData,
    };
    setClassificationResult(result);

    if (selectedArea && selectedDustbin) {
      addClassification(selectedArea, selectedDustbin, {
        category: result.category as any,
        confidence: result.confidence,
        isCorrect: result.isCorrect,
        source,
        imageDataUrl: imageData,
      });
    }
  };

  const wasteHistory = selectedBin?.history ?? [];

  const wasteCounts = WASTE_CATEGORIES.map((category, idx) => ({
    name: category,
    count: wasteHistory.filter((item) => item.category === category).length,
    fill: pieColors[idx],
  }));

  const complianceRate = wasteHistory.length > 0
    ? ((wasteHistory.filter((item) => item.isCorrect).length / wasteHistory.length) * 100).toFixed(1)
    : "0";

  const exportCSV = () => {
    if (!selectedBin) return;
    const rows = ["Timestamp,Category,Confidence,Correct,Source", ...wasteHistory.map((h: any) => (
      `${h.timestamp},${h.category},${Math.round(h.confidence*100)}%,${h.isCorrect ? 'Yes' : 'No'},${h.source}`
    ))];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedArea}-${selectedDustbin}-history.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Home className="w-6 h-6 text-civic-primary" />
        <h2 className="text-2xl font-bold text-foreground">Household Dashboard</h2>
      </div>

      {/* Area and Dustbin Selection */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Select Your Location</CardTitle>
            <CardDescription>Choose your area and household number</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select value={selectedArea} onValueChange={(v) => { setSelectedArea(v); setSelectedDustbin(""); }}>
              <SelectTrigger>
                <SelectValue placeholder="Select Area" />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area} value={area}>{area}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedDustbin} onValueChange={setSelectedDustbin} disabled={!selectedArea}>
              <SelectTrigger>
                <SelectValue placeholder="Select Household" />
              </SelectTrigger>
              <SelectContent>
                {bins.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.id}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5" />
              Your Progress
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Compliance Rate</span>
              <Badge variant={parseFloat(complianceRate) > 70 ? "default" : "destructive"}>
                {complianceRate}%
              </Badge>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Items Classified (this bin)</span>
              <span className="font-semibold">{wasteHistory.length}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Fill Level</span>
              <Badge variant="outline">{selectedBin ? Math.round((selectedBin.count / (selectedBin.capacity || BIN_CAPACITY)) * 100) : 0}%</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Export & Consent */}
        <Card>
          <CardHeader>
            <CardTitle>Tools</CardTitle>
            <CardDescription>Export your history and read consent info</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={exportCSV} disabled={!selectedBin}>
              <Download className="w-4 h-4 mr-2" /> Export History (CSV)
            </Button>
            <Dialog>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Image Consent & Privacy</DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground">
                  Images are used to classify waste items. Avoid including people or sensitive content. For demos, raw images are not uploaded to servers; labels are stored locally.
                </p>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>

      {/* Classification Section */}
      {selectedArea && selectedDustbin && !classificationResult && (
        <ImageCapture onImageCapture={handleImageCapture} />
      )}

      {/* Classification Result */}
      {classificationResult && (
        <ClassificationResult
          result={classificationResult}
          onClose={() => setClassificationResult(null)}
        />
      )}

      {/* Analytics */}
      {wasteHistory.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Waste Composition
              </CardTitle>
              <CardDescription>Your waste breakdown by category</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={wasteCounts}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    dataKey="count"
                    label={({ name, value }) => (value as number) > 0 ? `${name}: ${value}` : ''}
                  >
                    {wasteCounts.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Your latest waste classifications</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {wasteHistory.slice(0, 6).map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    {item.imageDataUrl ? (
                      <img src={item.imageDataUrl} alt={item.category} className="w-12 h-12 object-cover rounded-md border" />
                    ) : (
                      <div className="w-12 h-12 rounded-md bg-muted" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-sm truncate">{item.category}</p>
                        <span className="text-xs text-green-600 font-medium">{Math.round((item.confidence || 0) * 100)}%</span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{new Date(item.timestamp).toLocaleString()}</p>
                    </div>
                    <Badge variant={item.isCorrect ? "default" : "destructive"} className="shrink-0">
                      {item.isCorrect ? "✓" : "✗"}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
