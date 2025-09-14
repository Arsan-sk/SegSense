import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import ModelEvaluationPage from "./pages/ModelEvaluation";
import { initClassifier } from "@/lib/classifier";

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    // Initialize TF.js classifier if a model is available. Enabled by default unless explicitly disabled.
    (async () => {
      try {
        const enableTf = (import.meta as any).env?.VITE_ENABLE_TFJS !== 'false';
        if (!enableTf) return; // allow explicit opt-out
        const res = await fetch("/model/model.json", { method: "HEAD" });
        if (res.ok) {
          await initClassifier({ mode: "tfjs", modelUrl: "/model/model.json" });
          // eslint-disable-next-line no-console
          console.log("TF.js model loaded for classifier");
        }
      } catch {
        // fallback to mock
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
            <Route path="/model-evaluation" element={<ModelEvaluationPage />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
