import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from "recharts";
import ReactMarkdown from "react-markdown";

interface EvalData {
  modelName: string;
  dataset: {
    name: string;
    references: string[];
    numImagesTrain: number;
    numImagesVal: number;
    numImagesTest: number;
    classes: string[];
  };
  metrics: {
    accuracy: number;
    precisionMacro: number;
    recallMacro: number;
    f1Macro: number;
  };
  confusionMatrix: number[][];
  modelCardMarkdown?: string;
}

export default function ModelEvaluationPage() {
  const [data, setData] = useState<EvalData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [resEval, resCard] = await Promise.all([
          fetch('/model/eval.json'),
          fetch('/model/model-card.md')
        ]);
        if (!resEval.ok) throw new Error('Failed to load eval.json');
        const json = await resEval.json();
        let cardText = '';
        if (resCard.ok) {
          cardText = await resCard.text();
        }
        setData({ ...json, modelCardMarkdown: cardText });
      } catch (e: any) {
        setError(e.message || 'Failed to load evaluation');
      }
    })();
  }, []);

  const cmChartData = useMemo(() => {
    if (!data) return [];
    const classes = data.dataset.classes;
    // Per-class bars for quick glance
    return classes.map((cls, i) => {
      const row = data.confusionMatrix[i];
      const correct = row[i] || 0;
      const wrong = row.reduce((a, v, idx) => (idx === i ? a : a + v), 0);
      return { class: cls, correct, wrong };
    });
  }, [data]);

  const cmTotals = useMemo(() => {
    if (!data) return { total: 0 };
    const total = data.confusionMatrix.flat().reduce((a, v) => a + v, 0);
    return { total };
  }, [data]);

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <p className="text-destructive">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container mx-auto px-4 py-8">
        <p className="text-muted-foreground">Loading model evaluation…</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Model Evaluation</h1>
        <p className="text-muted-foreground">Trained model performance and dataset details.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Model & Dataset</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p><span className="font-medium">Model:</span> {data.modelName}</p>
              <p><span className="font-medium">Dataset:</span> {data.dataset.name}</p>
              <p><span className="font-medium">Train/Val/Test:</span> {data.dataset.numImagesTrain} / {data.dataset.numImagesVal} / {data.dataset.numImagesTest}</p>
              <p><span className="font-medium">Classes:</span> {data.dataset.classes.join(', ')}</p>
            </div>
            <div>
              <p className="font-medium">References:</p>
              <ul className="list-disc pl-5 text-sm text-muted-foreground">
                {data.dataset.references.map((r, idx) => (
                  <li key={idx}><a className="underline" href={r} target="_blank" rel="noreferrer">{r}</a></li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Metrics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Metric label="Accuracy" value={data.metrics.accuracy} />
            <Metric label="Precision (macro)" value={data.metrics.precisionMacro} />
            <Metric label="Recall (macro)" value={data.metrics.recallMacro} />
            <Metric label="F1 (macro)" value={data.metrics.f1Macro} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Confusion Matrix</CardTitle>
        </CardHeader>
        <CardContent>
          {data && (
            <div className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th className="p-2 text-left">Actual \ Predicted</th>
                    {data.dataset.classes.map((c) => (
                      <th key={c} className="p-2 text-left">{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.dataset.classes.map((actual, i) => (
                    <tr key={actual} className="border-t">
                      <td className="p-2 font-medium">{actual}</td>
                      {data.confusionMatrix[i].map((val, j) => (
                        <td key={`${i}-${j}`} className="p-2">
                          <span className={`inline-block px-2 py-1 rounded ${i === j ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{val}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-muted-foreground mt-2">Total samples: {cmTotals.total}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Per-class Correct vs Misclassified</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={cmChartData}>
              <XAxis dataKey="class" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="correct" fill="#22c55e" name="Correct" />
              <Bar dataKey="wrong" fill="#ef4444" name="Misclassified" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Model Card</CardTitle>
        </CardHeader>
        <CardContent>
          {data?.modelCardMarkdown ? (
            <div className="max-h-[60vh]">
              <div className="relative h-full">
                <div className="overflow-y-auto pr-4 h-full">
                  <div className="prose dark:prose-invert max-w-none">
                    <ReactMarkdown>{data.modelCardMarkdown}</ReactMarkdown>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Provide /model/model-card.md to populate this section.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="p-4 bg-muted/50 rounded-lg">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold">{Math.round(value * 1000) / 10}%</div>
    </div>
  );
}

