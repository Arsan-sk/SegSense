import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import { initClassifier } from "@/lib/classifier";

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    // Attempt to initialize TF.js model if available at /model/model.json
    (async () => {
      try {
        const res = await fetch("/model/model.json", { method: "HEAD" });
        if (res.ok) {
          await initClassifier({ mode: "tfjs", modelUrl: "/model/model.json" });
          // eslint-disable-next-line no-console
          console.log("TF.js model loaded for classifier");
        }
      } catch {
        // No model present; fallback to mock
      }
    })();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
