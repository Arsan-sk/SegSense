import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Building2, TrendingUp, MapPin, FileText, Lightbulb } from "lucide-react";
import { getAreas, getBins, getComplianceRateByArea, getCompositionByArea, getStatusCountsAcrossAll, getStatusCountsByArea, loadState, subscribeToStorage } from "@/lib/storage";
import { WASTE_CATEGORIES } from "@/lib/constants";
import { generateAreaInsightsText } from "@/lib/gemini";
import ReactMarkdown from "react-markdown";
import { ScrollArea } from "@/components/ui/scroll-area";

const pieColors = ["#10b981", "#3b82f6", "#6b7280", "#eab308", "#8b5cf6", "#ef4444"];

export function LocalBodyDashboard() {
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const unsub = subscribeToStorage(() => setTick((t) => t + 1));
    return unsub;
  }, []);

  const areas = useMemo(() => getAreas(loadState()), [tick]);

  const areaSummaries = useMemo(() => {
    const s = loadState();
    return areas.map((name) => {
      const bins = getBins(name, s);
      const counts = getStatusCountsByArea(name, s);
      const compliance = Math.round(getComplianceRateByArea(name, s));
      const totalBins = bins.length;
      const comp = getCompositionByArea(name, s);
      return { name, compliance, totalBins, fullBins: counts.full, composition: comp };
    });
  }, [areas, tick]);

  const [aiText, setAiText] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    const run = async () => {
      if (!selectedArea) return;
      try {
        setAiLoading(true);
        setAiError(null);
        setAiText("");
        const comp = getCompositionByArea(selectedArea, loadState());
        const total = Object.values(comp).reduce((a, b) => a + b, 0) || 1;
        const compPercent: Record<string, number> = {};
        WASTE_CATEGORIES.forEach((c) => {
          compPercent[c] = (comp[c] || 0) / total * 100;
        });
        const text = await generateAreaInsightsText(selectedArea, compPercent);
        setAiText(text);
      } catch (e: any) {
        setAiError(e?.message || "Failed to generate insights");
      } finally {
        setAiLoading(false);
      }
    };
    run();
  }, [selectedArea, tick]);

  const globalCounts = useMemo(() => getStatusCountsAcrossAll(loadState()), [tick]);
  const avgCompliance = useMemo(() => {
    if (areaSummaries.length === 0) return 0;
    return Math.round(areaSummaries.reduce((acc, a) => acc + a.compliance, 0) / areaSummaries.length);
  }, [areaSummaries]);

  const getComplianceColor = (compliance: number) => {
    if (compliance >= 85) return 'default';
    if (compliance >= 70) return 'secondary';
    return 'destructive';
  };

  const generateInsights = (summary: (typeof areaSummaries)[number]) => {
    const insights: string[] = [];
    const comp = summary.composition;
    if ((comp.Biodegradable || 0) > 40) insights.push(`High biodegradable waste (${comp.Biodegradable} items) - Consider compost program`);
    if ((comp.Plastic || 0) > 30) insights.push(`High plastic waste (${comp.Plastic} items) - Increase recycling initiatives`);
    if (summary.compliance < 80) insights.push(`Low compliance (${summary.compliance}%) - Implement awareness campaigns`);
    if (summary.fullBins > Math.max(1, Math.round(summary.totalBins * 0.2))) insights.push(`Multiple full bins (${summary.fullBins}/${summary.totalBins}) - Optimize collection routes`);
    return insights;
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Building2 className="w-6 h-6 text-civic-primary" />
        <h2 className="text-2xl font-bold text-foreground">Municipal Dashboard</h2>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-civic-primary">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Total Areas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-civic-primary">{areas.length}</div>
            <p className="text-xs text-muted-foreground">Under management</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-civic-secondary">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Avg Compliance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-civic-secondary">{avgCompliance}%</div>
            <p className="text-xs text-muted-foreground">Segregation accuracy</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-warning">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Full Bins</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{globalCounts.full}</div>
            <p className="text-xs text-muted-foreground">Require immediate pickup</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Warning / Low</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{globalCounts.warning} / {globalCounts.low}</div>
            <p className="text-xs text-muted-foreground">Area-wide status</p>
          </CardContent>
        </Card>
      </div>

      {/* Area Overview Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Area Performance Overview
          </CardTitle>
          <CardDescription>Click on an area for detailed insights</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Area</th>
                  <th className="text-left p-2">Compliance</th>
                  <th className="text-left p-2">Full Bins</th>
                  <th className="text-left p-2">Total Bins</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {areaSummaries.map((area) => (
                  <tr key={area.name} className="border-b hover:bg-muted/50">
                    <td className="p-2 font-medium">{area.name}</td>
                    <td className="p-2">
                      <Badge variant={getComplianceColor(area.compliance)}>
                        {area.compliance}%
                      </Badge>
                    </td>
                    <td className="p-2">
                      <span className={area.fullBins > 2 ? 'text-danger font-semibold' : ''}>
                        {area.fullBins}
                      </span>
                    </td>
                    <td className="p-2">{area.totalBins}</td>
                    <td className="p-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelectedArea(selectedArea === area.name ? null : area.name)}
                      >
                        {selectedArea === area.name ? 'Hide' : 'View'} Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Detailed Area View */}
      {selectedArea && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {(() => {
            const name = selectedArea;
            const comp = getCompositionByArea(name, loadState());
            const wasteData = WASTE_CATEGORIES.map((cat, index) => ({
              name: cat,
              value: comp[cat] || 0,
              fill: pieColors[index],
            }));

            return (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="w-5 h-5" />
                      {selectedArea} - Waste Composition
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={wasteData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          dataKey="value"
                          label={({ name, value }) => `${name}: ${value}`}
                        >
                          {wasteData.map((entry, index) => (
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
                    <CardTitle className="flex items-center gap-2">
                      <Lightbulb className="w-5 h-5" />
                      AI-Generated Insights
                    </CardTitle>
                    <CardDescription>Recommendations for {selectedArea}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {aiLoading && (
                      <div className="text-sm text-muted-foreground">Generating insights…</div>
                    )}
                    {!aiLoading && aiError && (
                      <div className="text-sm text-destructive">{aiError}</div>
                    )}
                    {!aiLoading && !aiError && aiText && (
                      <ScrollArea className="max-h-[60vh] md:max-h-[50vh] pr-4">
                        <div className="prose prose-sm dark:prose-invert max-w-none">
                          <ReactMarkdown>{aiText}</ReactMarkdown>
                        </div>
                      </ScrollArea>
                    )}
                    {!aiLoading && !aiError && !aiText && (
                      <div className="text-sm text-muted-foreground">No insights available.</div>
                    )}
                  </CardContent>
                </Card>
              </>
            );
          })()}
        </div>
      )}

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="w-5 h-5" />
            Administrative Actions
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-4">
          <Button variant="outline">Generate Monthly Report</Button>
          <Button variant="outline">Export Analytics Data</Button>
          <Button variant="outline">Schedule Policy Review</Button>
          <Button variant="outline">Configure Alert Thresholds</Button>
        </CardContent>
      </Card>
    </div>
  );
}
