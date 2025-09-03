import { Recycle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  currentRole?: string;
  onBackToHome?: () => void;
}

export function Header({ currentRole, onBackToHome }: HeaderProps) {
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
    </header>
  );
}