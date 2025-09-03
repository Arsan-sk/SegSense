import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Truck, AlertTriangle, CheckCircle, Clock } from "lucide-react";

const mockAreas = ["Area A", "Area B", "Area C"];

// Generate mock bin data
const generateMockBins = () => {
  return Array.from({ length: 10 }, (_, i) => ({
    id: i + 1,
    label: `Household ${i + 1}`,
    fillLevel: Math.floor(Math.random() * 100),
    lastPickup: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
    status: Math.random() > 0.7 ? 'full' : Math.random() > 0.4 ? 'warning' : 'normal'
  }));
};

export function WasteAgencyDashboard() {
  const [selectedArea, setSelectedArea] = useState<string>("");
  const [bins, setBins] = useState(generateMockBins());

  const handlePickupComplete = (binId: number) => {
    setBins(prev => prev.map(bin => 
      bin.id === binId 
        ? { ...bin, fillLevel: Math.floor(Math.random() * 20), lastPickup: new Date(), status: 'normal' }
        : bin
    ));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'full': return 'destructive';
      case 'warning': return 'secondary';
      default: return 'default';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'full': return AlertTriangle;
      case 'warning': return Clock;
      default: return CheckCircle;
    }
  };

  const fullBins = bins.filter(bin => bin.status === 'full').length;
  const warningBins = bins.filter(bin => bin.status === 'warning').length;
  const normalBins = bins.filter(bin => bin.status === 'normal').length;

  return (
    <div className="container mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <Truck className="w-6 h-6 text-civic-primary" />
        <h2 className="text-2xl font-bold text-foreground">Waste Agency Operations</h2>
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
                {mockAreas.map(area => (
                  <SelectItem key={area} value={area}>{area}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-danger">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Full Bins</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-danger">{fullBins}</div>
            <p className="text-xs text-muted-foreground">Immediate pickup required</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-warning">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Warning</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-warning">{warningBins}</div>
            <p className="text-xs text-muted-foreground">Pickup soon</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-success">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Normal</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{normalBins}</div>
            <p className="text-xs text-muted-foreground">No action needed</p>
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
              {bins.map(bin => {
                const StatusIcon = getStatusIcon(bin.status);
                return (
                  <Card key={bin.id} className="relative">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{bin.label}</CardTitle>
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
                          <span>{bin.fillLevel}%</span>
                        </div>
                        <Progress 
                          value={bin.fillLevel} 
                          className="h-2"
                        />
                      </div>
                      
                      <div className="text-xs text-muted-foreground">
                        Last pickup: {bin.lastPickup.toLocaleDateString()}
                      </div>
                      
                      {bin.status !== 'normal' && (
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
            <Button variant="outline">
              Export Pickup List
            </Button>
            <Button variant="outline">
              Schedule Route
            </Button>
            <Button variant="outline">
              Generate Report
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}