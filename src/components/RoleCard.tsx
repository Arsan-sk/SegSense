import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LucideIcon } from "lucide-react";

interface RoleCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  onClick: () => void;
  features: string[];
}

export function RoleCard({ title, description, icon: Icon, onClick, features }: RoleCardProps) {
  return (
    <Card className="hover:shadow-civic transition-all duration-300 transform hover:scale-105 bg-gradient-to-br from-card to-card/80">
      <CardHeader className="text-center pb-4">
        <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-civic-primary to-civic-secondary rounded-full flex items-center justify-center">
          <Icon className="w-8 h-8 text-white" />
        </div>
        <CardTitle className="text-xl font-bold text-foreground">{title}</CardTitle>
        <CardDescription className="text-muted-foreground">{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-2">
          {features.map((feature, index) => (
            <li key={index} className="flex items-center text-sm text-muted-foreground">
              <div className="w-2 h-2 bg-civic-secondary rounded-full mr-3 flex-shrink-0" />
              {feature}
            </li>
          ))}
        </ul>
        <Button variant="role" size="lg" onClick={onClick} className="w-full">
          Get Started as {title}
        </Button>
      </CardContent>
    </Card>
  );
}