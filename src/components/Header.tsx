import { Recycle, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getModelsList, getSelectedModelId, setSelectedModelId } from "@/lib/modelManager";

interface HeaderProps {
  currentRole?: string;
  onBackToHome?: () => void;
}

export function Header({ currentRole, onBackToHome }: HeaderProps) {
  const [aiOpen, setAiOpen] = useState(false);
  const [apiKey, setApiKey] = useState<string>("");
  const [modelId, setModelId] = useState<string>(getSelectedModelId());

  // Auto-load any saved key on refresh/open for better UX
  useEffect(() => {
    try {
      const saved = localStorage.getItem('segsense.gemini_api_key');
      if (saved) setApiKey(saved);
    } catch {}
  }, []);

  const saveKey = () => {
    try {
      localStorage.setItem('segsense.gemini_api_key', apiKey.trim());
      setAiOpen(false);
    } catch {}
  };

  const handleModelChange = (id: string) => {
    setModelId(id);
    setSelectedModelId(id);
  };

  return (
    <header className="bg-card/90 backdrop-blur-sm border-b border-border/50 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-gradient-to-br from-civic-primary to-civic-secondary rounded-lg flex items-center justify-center">
            <Recycle className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">SegSense</h1>
            <p className="text-sm text-muted-foreground">AI-Powered Waste Management</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="w-56">
            <Select value={modelId} onValueChange={handleModelChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select Model" />
              </SelectTrigger>
              <SelectContent>
                {getModelsList().map((m) => (
                  <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" size="sm" onClick={() => setAiOpen(true)}>
            <KeyRound className="w-4 h-4 mr-2" /> AI Settings
          </Button>
          {currentRole && (
            <div className="flex items-center space-x-4">
              <div className="text-right">
                <p className="text-sm text-muted-foreground">Current Role</p>
                <p className="font-semibold text-foreground">{currentRole}</p>
              </div>
              {onBackToHome && (
                <Button variant="outline" onClick={onBackToHome}>
                  Switch Role
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>AI Settings</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Paste your Gemini API key. It will only be stored locally in your browser.
            </p>
            <input
              className="w-full px-3 py-2 rounded-md border bg-background"
              type="password"
              placeholder="Gemini API Key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <div className="flex gap-2">
              <Button onClick={saveKey}>Save</Button>
              <Button variant="outline" onClick={() => setAiOpen(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </header>
  );
}
