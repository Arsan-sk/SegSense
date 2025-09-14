import { useState } from "react";
import { Header } from "@/components/Header";
import { RoleCard } from "@/components/RoleCard";
import { HouseholdDashboard } from "@/components/HouseholdDashboard";
import { WasteAgencyDashboard } from "@/components/WasteAgencyDashboard";
import { LocalBodyDashboard } from "@/components/LocalBodyDashboard";
import { Button } from "@/components/ui/button";
import { Home, Truck, Building2, ArrowRight, CheckCircle, TrendingUp, Users } from "lucide-react";
import heroImage from "@/assets/segsense-hero.jpg";
import { Link } from "react-router-dom";

type UserRole = "household" | "agency" | "localbody" | null;

const Index = () => {
  const [currentRole, setCurrentRole] = useState<UserRole>(null);

  const handleRoleSelect = (role: UserRole) => {
    setCurrentRole(role);
  };

  const handleBackToHome = () => {
    setCurrentRole(null);
  };

  if (currentRole === "household") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-civic-sky/10 to-background">
        <Header currentRole="Household User" onBackToHome={handleBackToHome} />
        <HouseholdDashboard />
      </div>
    );
  }

  if (currentRole === "agency") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-civic-sky/10 to-background">
        <Header currentRole="Waste Agency" onBackToHome={handleBackToHome} />
        <WasteAgencyDashboard />
      </div>
    );
  }

  if (currentRole === "localbody") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-civic-sky/10 to-background">
        <Header currentRole="Local Body" onBackToHome={handleBackToHome} />
        <LocalBodyDashboard />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-civic-sky/10 to-background">
      <Header />
      
      {/* Hero Section */}
      <section className="relative py-20 overflow-hidden">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <div className="space-y-4">
                <h1 className="text-5xl font-bold text-foreground leading-tight">
                  AI-Powered Waste
                  <span className="bg-gradient-to-r from-civic-primary to-civic-secondary bg-clip-text text-transparent">
                    {" "}Classification
                  </span>
                </h1>
                <p className="text-xl text-muted-foreground leading-relaxed">
                  Transform urban waste management with intelligent classification, 
                  real-time monitoring, and data-driven insights for cleaner cities.
                </p>
              </div>
              
              <div className="flex flex-wrap gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle className="w-4 h-4 text-success" />
                  <span>Real-time AI Classification</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <TrendingUp className="w-4 h-4 text-success" />
                  <span>Performance Analytics</span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Users className="w-4 h-4 text-success" />
                  <span>Multi-stakeholder Platform</span>
                </div>
              </div>
              
              <div className="flex gap-3">
                <Button 
                  size="lg" 
                  className="bg-gradient-to-r from-civic-primary to-civic-secondary hover:shadow-civic"
                  onClick={() => document.getElementById('role-selection')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  Get Started <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                <Link to="/model-evaluation">
                  <Button size="lg" variant="outline">Model Evaluation</Button>
                </Link>
              </div>
            </div>
            
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-civic-primary/20 to-civic-secondary/20 rounded-2xl blur-3xl"></div>
              <img 
                src={heroImage} 
                alt="AI-powered waste classification system"
                className="relative rounded-2xl shadow-2xl w-full h-auto"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Role Selection Section */}
      <section id="role-selection" className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-foreground mb-4">
              Choose Your Role
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              SegSense serves different stakeholders in the waste management ecosystem. 
              Select your role to access tailored features and insights.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            <RoleCard
              title="Household"
              description="Classify waste items and track your segregation compliance"
              icon={Home}
              onClick={() => handleRoleSelect("household")}
              features={[
                "Upload or capture waste images",
                "Instant AI classification feedback",
                "Personal compliance tracking",
                "Eco-friendly suggestions"
              ]}
            />
            
            <RoleCard
              title="Waste Agency"
              description="Monitor bin levels and optimize pickup operations"
              icon={Truck}
              onClick={() => handleRoleSelect("agency")}
              features={[
                "Real-time bin monitoring",
                "Smart pickup alerts",
                "Route optimization tools",
                "Operational analytics"
              ]}
            />
            
            <RoleCard
              title="Local Body"
              description="Access area-wide analytics and policy insights"
              icon={Building2}
              onClick={() => handleRoleSelect("localbody")}
              features={[
                "Multi-area compliance overview",
                "Data-driven policy insights",
                "Performance trend analysis",
                "Resource planning tools"
              ]}
            />
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-foreground mb-4">
              How SegSense Works
            </h2>
            <p className="text-lg text-muted-foreground">
              Our AI-powered platform makes waste segregation simple and effective
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-gradient-to-br from-civic-primary to-civic-secondary rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold text-white">1</span>
              </div>
              <h3 className="text-xl font-semibold">Capture</h3>
              <p className="text-muted-foreground">
                Take a photo of waste items using your camera or upload existing images
              </p>
            </div>
            
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-gradient-to-br from-civic-primary to-civic-secondary rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold text-white">2</span>
              </div>
              <h3 className="text-xl font-semibold">Classify</h3>
              <p className="text-muted-foreground">
                AI instantly identifies waste category with high accuracy and confidence scores
              </p>
            </div>
            
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto bg-gradient-to-br from-civic-primary to-civic-secondary rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold text-white">3</span>
              </div>
              <h3 className="text-xl font-semibold">Optimize</h3>
              <p className="text-muted-foreground">
                Get actionable insights to improve segregation and optimize waste management
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-border">
        <div className="container mx-auto px-4 text-center">
          <p className="text-muted-foreground">
            © 2024 SegSense. Powering sustainable waste management through AI.
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
