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
import { subscribeSelectedModel, getSelectedModelId } from "@/lib/modelManager";

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    // Initialize classifier based on selected model
    (async () => {
      try {
        await initClassifier();
      } catch {
        // ignore
      }
    })();

    // Re-init when model selection changes
    const unsub = subscribeSelectedModel(async () => {
      try {
        await initClassifier();
      } catch {}
    });
    return () => { try { (unsub as any)?.(); } catch {} };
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
