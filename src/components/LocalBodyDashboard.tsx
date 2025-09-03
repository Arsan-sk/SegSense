import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from "recharts";
import { Building2, TrendingUp, MapPin, FileText, Lightbulb } from "lucide-react";

const mockAreaData = [
  {
    name: "Area A",
    compliance: 85,
    totalBins: 10,
    fullBins: 2,
    pickupSLA: 92,
    wasteComposition: { biodegradable: 45, plastic: 25, metal: 10, paper: 15, glass: 3, hazardous: 2 }
  },
  {
    name: "Area B", 
    compliance: 72,
    totalBins: 10,
    fullBins: 4,
    pickupSLA: 88,
    wasteComposition: { biodegradable: 38, plastic: 32, metal: 12, paper: 12, glass: 4, hazardous: 2 }
  },
  {
    name: "Area C",
    compliance: 91,
    totalBins: 10, 
    fullBins: 1,
    pickupSLA: 95,
    wasteComposition: { biodegradable: 52, plastic: 20, metal: 8, paper: 16, glass: 3, hazardous: 1 }
  }
];

const complianceTrend = [
  { month: 'Jan', areaA: 78, areaB: 65, areaC: 85 },
  { month: 'Feb', areaA: 82, areaB: 68, areaC: 88 },
  { month: 'Mar', areaA: 85, areaB: 72, areaC: 91 },
];

const pieColors = ["#10b981", "#3b82f6", "#6b7280", "#eab308", "#8b5cf6", "#ef4444"];

export function LocalBodyDashboard() {
  const [selectedArea, setSelectedArea] = useState<string | null>(null);

  const getComplianceColor = (compliance: number) => {
    if (compliance >= 85) return 'default';
    if (compliance >= 70) return 'secondary';
    return 'destructive';
  };

  const getSLAColor = (sla: number) => {
    if (sla >= 90) return 'default';
    if (sla >= 80) return 'secondary';
    return 'destructive';
  };

  const generateInsights = (area: typeof mockAreaData[0]) => {
    const insights = [];
    
    if (area.wasteComposition.biodegradable > 40) {
      insights.push(`High biodegradable waste (${area.wasteComposition.biodegradable}%) - Consider compost program`);
    }
    if (area.wasteComposition.plastic > 30) {
      insights.push(`High plastic waste (${area.wasteComposition.plastic}%) - Increase recycling initiatives`);
    }
    if (area.compliance < 80) {
      insights.push(`Low compliance (${area.compliance}%) - Implement awareness campaigns`);
    }
    if (area.pickupSLA < 90) {
      insights.push(`Pickup delays (${area.pickupSLA}% SLA) - Optimize collection routes`);
    }
    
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
            <div className="text-2xl font-bold text-civic-primary">{mockAreaData.length}</div>
            <p className="text-xs text-muted-foreground">Under management</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-civic-secondary">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Avg Compliance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-civic-secondary">
              {Math.round(mockAreaData.reduce((acc, area) => acc + area.compliance, 0) / mockAreaData.length)}%
            </div>
            <p className="text-xs text-muted-foreground">Segregation accuracy</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-warning">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Full Bins</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">
              {mockAreaData.reduce((acc, area) => acc + area.fullBins, 0)}
            </div>
            <p className="text-xs text-muted-foreground">Require immediate pickup</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Avg SLA</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">
              {Math.round(mockAreaData.reduce((acc, area) => acc + area.pickupSLA, 0) / mockAreaData.length)}%
            </div>
            <p className="text-xs text-muted-foreground">On-time pickups</p>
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
                  <th className="text-left p-2">Pickup SLA</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {mockAreaData.map(area => (
                  <tr key={area.name} className="border-b hover:bg-muted/50">
                    <td className="p-2 font-medium">{area.name}</td>
                    <td className="p-2">
                      <Badge variant={getComplianceColor(area.compliance)}>
                        {area.compliance}%
                      </Badge>
                    </td>
                    <td className="p-2">
                      <span className={area.fullBins > 2 ? 'text-danger font-semibold' : ''}>
                        {area.fullBins}/{area.totalBins}
                      </span>
                    </td>
                    <td className="p-2">
                      <Badge variant={getSLAColor(area.pickupSLA)}>
                        {area.pickupSLA}%
                      </Badge>
                    </td>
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
            const area = mockAreaData.find(a => a.name === selectedArea)!;
            const wasteData = Object.entries(area.wasteComposition).map(([type, percentage], index) => ({
              name: type.charAt(0).toUpperCase() + type.slice(1),
              value: percentage,
              fill: pieColors[index]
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
                          label={({ name, value }) => `${name}: ${value}%`}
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
                    <div className="space-y-3">
                      {generateInsights(area).map((insight, index) => (
                        <div key={index} className="p-3 bg-civic-sky/20 rounded-lg border-l-4 border-l-civic-primary">
                          <p className="text-sm">{insight}</p>
                        </div>
                      ))}
                      {generateInsights(area).length === 0 && (
                        <div className="p-3 bg-success/10 rounded-lg border-l-4 border-l-success">
                          <p className="text-sm text-success">✅ {selectedArea} is performing well across all metrics!</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </>
            );
          })()}
        </div>
      )}

      {/* Compliance Trends */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Compliance Trends
          </CardTitle>
          <CardDescription>Monthly compliance rates across all areas</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={complianceTrend}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="areaA" stroke="#3b82f6" strokeWidth={2} name="Area A" />
              <Line type="monotone" dataKey="areaB" stroke="#ef4444" strokeWidth={2} name="Area B" />
              <Line type="monotone" dataKey="areaC" stroke="#10b981" strokeWidth={2} name="Area C" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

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