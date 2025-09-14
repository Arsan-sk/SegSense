import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Truck, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { getAreas, getBins, getStatusCountsAcrossAll, getStatusCountsByArea, loadState, resetBin, subscribeToStorage } from "@/lib/storage";
import { generateOperationsReportText } from "@/lib/gemini";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ReactMarkdown from "react-markdown";
import { ScrollArea } from "@/components/ui/scroll-area";

export function WasteAgencyDashboard() {
  const [selectedArea, setSelectedArea] = useState<string>("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const unsub = subscribeToStorage(() => setTick((t) => t + 1));
    return unsub;
  }, []);

  const areas = useMemo(() => getAreas(loadState()), [tick]);
  const bins = useMemo(() => (selectedArea ? getBins(selectedArea, loadState()) : []), [selectedArea, tick]);

  const globalCounts = useMemo(() => getStatusCountsAcrossAll(loadState()), [tick]);
  const areaCounts = useMemo(() => (selectedArea ? getStatusCountsByArea(selectedArea, loadState()) : { low: 0, warning: 0, full: 0 }), [selectedArea, tick]);

  const handlePickupComplete = (binId: string) => {
    if (!selectedArea) return;
    resetBin(selectedArea, binId);
  };

  // Quick Actions state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportText, setReportText] = useState("");
  const [reportError, setReportError] = useState<string | null>(null);

  const [routeOpen, setRouteOpen] = useState(false);
  const [routePlan, setRoutePlan] = useState<{ id: string; status: string; priority: number }[]>([]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'full': return 'destructive';
      case 'warning': return 'secondary';
      case 'low': return 'default';
      default: return 'outline';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'full': return AlertTriangle;
      case 'warning': return Clock;
      case 'low': return CheckCircle;
      default: return CheckCircle;
    }
  };

  const showBanner = globalCounts.full > 0;

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      {showBanner && (
        <div className="p-3 rounded-md bg-destructive/10 border border-destructive/30 text-destructive">
          Urgent: {globalCounts.full} full bin(s) detected across areas. Prioritize pickups.
        </div>
      )}

      <div className="flex items-center gap-3 mb-6">
        <Truck className="w-6 h-6 text-civic-primary" />
        <h2 className="text-2xl font-bold text-foreground">Waste Agency Operations</h2>
      </div>

      {/* Global Status Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-danger">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Full</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-danger">{globalCounts.full}</div>
            <p className="text-xs text-muted-foreground">Across all areas</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-warning">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Warning</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{globalCounts.warning}</div>
            <p className="text-xs text-muted-foreground">Across all areas</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Low</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{globalCounts.low}</div>
            <p className="text-xs text-muted-foreground">Across all areas</p>
          </CardContent>
        </Card>
      </div>

      {/* Area Selection & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Select Area</CardTitle>
          </CardHeader>
          <CardContent>
            <Select value={selectedArea} onValueChange={setSelectedArea}>
              <SelectTrigger>
                <SelectValue placeholder="Choose Area" />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area} value={area}>{area}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-danger">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Full (Area)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-danger">{areaCounts.full}</div>
            <p className="text-xs text-muted-foreground">Immediate pickup required</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-warning">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Warning (Area)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{areaCounts.warning}</div>
            <p className="text-xs text-muted-foreground">Pickup soon</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Low (Area)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{areaCounts.low}</div>
            <p className="text-xs text-muted-foreground">Low fill</p>
          </CardContent>
        </Card>
      </div>

      {/* Bins Grid */}
      {selectedArea && (
        <Card>
          <CardHeader>
            <CardTitle>Bin Status - {selectedArea}</CardTitle>
            <CardDescription>Monitor fill levels and schedule pickups</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {bins.map((bin) => {
                const StatusIcon = getStatusIcon(bin.status);
                const fillPercent = Math.round((bin.count / (bin.capacity || 1)) * 100);
                return (
                  <Card key={bin.id} className="relative">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{bin.id}</CardTitle>
                        <Badge variant={getStatusColor(bin.status)}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {bin.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>Fill Level</span>
                          <span>{fillPercent}%</span>
                        </div>
                        <Progress value={fillPercent} className="h-2" />
                      </div>

                      <div className="text-xs text-muted-foreground">
                        Last pickup: {bin.lastPickup ? new Date(bin.lastPickup).toLocaleDateString() : '—'}
                      </div>

                      {bin.status !== 'low' && (
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => handlePickupComplete(bin.id)}
                          className="w-full"
                        >
                          Mark Pickup Complete
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      {selectedArea && (
        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Bulk operations and reports</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-4">
            <Button
              variant="outline"
              onClick={() => {
                // Export CSV of bins in selected area
                const rows = ["Bin,Status,Fill%", ...bins.map((b) => `${b.id},${b.status},${Math.round((b.count / Math.max(1, b.capacity)) * 100)}`)];
                const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${selectedArea}-pickup-list.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Export Pickup List
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                // Build route plan: full -> warning -> low
                const ordered = [...bins].sort((a, b) => {
                  const p = (s: string) => (s === 'full' ? 0 : s === 'warning' ? 1 : 2);
                  const d = p(a.status) - p(b.status);
                  if (d !== 0) return d;
                  const fa = a.count / Math.max(1, a.capacity);
                  const fb = b.count / Math.max(1, b.capacity);
                  return fb - fa; // higher fill first
                });
                setRoutePlan(ordered.map((b, i) => ({ id: b.id, status: b.status, priority: i + 1 })));
                setRouteOpen(true);
              }}
            >
              Schedule Route
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                // Generate AI report for selected area
                setReportOpen(true);
                setReportLoading(true);
                setReportError(null);
                setReportText("");
                try {
                  const counts = areaCounts;
                  const text = await generateOperationsReportText(
                    selectedArea,
                    counts,
                    bins.map((b) => ({ id: b.id, status: b.status, count: b.count, capacity: b.capacity })),
                  );
                  setReportText(text);
                } catch (e: any) {
                  setReportError(e?.message || "Failed to generate report");
                } finally {
                  setReportLoading(false);
                }
              }}
            >
              Generate Report
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Route Plan Dialog */}
      <Dialog open={routeOpen} onOpenChange={setRouteOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Route Plan - {selectedArea}</DialogTitle></DialogHeader>
          <div className="space-y-2">
            {routePlan.length === 0 ? (
              <div className="text-sm text-muted-foreground">No items.</div>
            ) : (
              <ul className="text-sm list-decimal pl-4">
                {routePlan.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-1">
                    <span>{r.id}</span>
                    <span className="text-xs text-muted-foreground">{r.status} • Priority {r.priority}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(routePlan, null, 2)], { type: "application/json" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `${selectedArea}-route-plan.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Download JSON
              </Button>
              <Button onClick={() => setRouteOpen(false)}>Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* AI Report Dialog */}
      <Dialog open={reportOpen} onOpenChange={setReportOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader><DialogTitle>AI Operations Report - {selectedArea}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {reportLoading && <div className="text-sm text-muted-foreground">Generating report…</div>}
            {!reportLoading && reportError && <div className="text-sm text-destructive">{reportError}</div>}
            {!reportLoading && !reportError && (
              <ScrollArea className="max-h-[70vh] pr-4">
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown>{reportText || "No report available."}</ReactMarkdown>
                </div>
              </ScrollArea>
            )}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  const blob = new Blob([reportText], { type: "text/markdown" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `${selectedArea}-operations-report.md`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                disabled={!reportText}
              >
                Download .md
              </Button>
              <Button onClick={() => setReportOpen(false)}>Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
