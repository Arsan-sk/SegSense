import { WASTE_CATEGORIES } from "./constants";

const MODEL = "gemini-2.0-flash"; // Adjust if you prefer a different Gemini Flash variant
const API_HOST = "https://generativelanguage.googleapis.com";

let cachedPromptTxt: string | null = null;
async function loadPromptTxt(): Promise<string | null> {
  if (cachedPromptTxt !== null) return cachedPromptTxt;
  try {
    const res = await fetch('/prompt.txt');
    if (!res.ok) return (cachedPromptTxt = null);
    const text = await res.text();
    return (cachedPromptTxt = text);
  } catch {
    return (cachedPromptTxt = null);
  }
}

function getApiKey(): string | null {
  // Prefer environment variable (Vite)
  const envKey = (import.meta as any).env?.VITE_GEMINI_API_KEY as string | undefined;
  if (envKey) return envKey;
  // Fallback to localStorage (user can paste their key in app settings or via devtools)
  try {
    const k = localStorage.getItem("segsense.gemini_api_key");
    if (k) return k;
  } catch {}
  return null;
}

async function callGemini(prompt: string): Promise<string> {
  const key = getApiKey();
  if (!key) {
    throw new Error("Gemini API key not configured. Set VITE_GEMINI_API_KEY or localStorage 'segsense.gemini_api_key'.");
  }

  const url = `${API_HOST}/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`;
  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API error: ${res.status} ${text}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text as string | undefined;
  if (!text) throw new Error("No text returned by Gemini API");
  return text;
}

export async function generateAreaInsightsPrompt(areaName: string, compPercent: Record<string, number>): Promise<string> {
  const lines = WASTE_CATEGORIES.map((c) => `${c}: ${Math.round(compPercent[c] ?? 0)}%`).join("\n");
  // Try to load template from /prompt.txt; if present, append data
  const base = (await loadPromptTxt()) ?? '';
  const dataSection = `\n\nArea: ${areaName}\nData (percentages):\n${lines}\n\nPlease respond in Markdown with clear headings and bullet points.\n`;
  if (base) return `${base}\n${dataSection}`;

  const prompt = `<Role:
You are an expert in waste management, recycling, and sustainable utilization. You understand which types of waste can be repurposed, recycled, or require special handling. You provide actionable insights to improve compliance, efficiency, and long-term environmental outcomes.
Data (Input)${areaName}:
You will be given structured data representing waste statistics for a specific area. Example format:
Biodegradable: XX%
Plastic: XX%
Hazardous: XX%
Metal: XX%
Other: XX%
Tasks:
Analyze the provided waste distribution.
Identify opportunities for recycling, reuse, and sustainable processing.
Highlight potential risks (e.g., high hazardous waste, poor segregation).
Provide practical insights, precautions, and improvement actions for households, agencies, and local bodies.
Suggest long-term planning ideas (e.g., compost plants, recycling facilities) based on waste trends.
Output (Expected Response):
Clear summary of the area’s waste profile.
Key warnings/precautions if critical issues are found.
Actionable recommendations for short-term improvements.
Strategic insights for infrastructure and policy decisions.
Concise, structured, and easy-to-read format (use bullet points or sections).t>

Area: ${areaName}
Data:
${lines}
\nPlease respond in Markdown with clear headings and bullet points.
`;
  return prompt;
}

export async function generateAreaInsightsText(areaName: string, compPercent: Record<string, number>): Promise<string> {
  const prompt = await generateAreaInsightsPrompt(areaName, compPercent);
  return callGemini(prompt);
}

export async function generateOperationsReportPrompt(
  areaName: string,
  statusCounts: { full: number; warning: number; low: number },
  bins: { id: string; status: string; count: number; capacity: number }[],
  compPercent?: Record<string, number>,
): Promise<string> {
  const tableLines = bins
    .map((b) => `- ${b.id}: status=${b.status}, fill=${Math.round((b.count / Math.max(1, b.capacity)) * 100)}%`)
    .join("\n");

  const compLines = compPercent
    ? Object.entries(compPercent)
        .map(([k, v]) => `${k}: ${Math.round(v)}%`)
        .join("\n")
    : "";

  const base = (await loadPromptTxt()) ?? '';
  const dataSec = `\n\nArea: ${areaName}\nStatus Summary: Full=${statusCounts.full}, Warning=${statusCounts.warning}, Low=${statusCounts.low}\nBins (id, status, fill):\n${tableLines}\n${compLines ? `\nWaste Composition (percentages):\n${compLines}` : ""}\n\nPlease respond in Markdown with headings, tables, and bullet points.\n`;
  if (base) return `${base}\n${dataSec}`;

  const prompt = `<
Role:
You are an expert waste operations analyst. You specialize in creating professional reports for waste collection agencies. You analyze bin-level and area-level data to identify operational efficiency, collection needs, and upcoming risks. Your reports should help agencies optimize pickups, routes, and workforce allocation.
Data (Input)${areaName}:
You will be provided structured data for one or more areas, including:
Total number of bins per area.
Current status of each bin (Low <25%, Warning >70%, Full >90%).
Fill level trends (if available)
Waste type distribution (e.g., biodegradable %, plastic %, hazardous %, metal %).
Pickup/collection history (if provided).
Tasks:
Summarize the current operational status:
Total bins, how many are Full, Warning, and Low.
Key hotspots where collection is urgent.
Suggest a pickup priority list (bins or areas that must be collected first).
Recommend operational improvements such as route optimization, resource allocation, or frequency adjustments.
Highlight any unusual trends or risks (e.g., sudden rise in hazardous waste).
Present the findings as a structured report that can be exported or shared with municipal authorities.
Output (Expected Response):
Executive summary (1–2 paragraphs)
Table or bullet list of bin/area statuses.
Pickup priority list (sorted by urgency).
Recommendations for efficiency improvements.
Optional: long-term suggestions if data trends indicate persistent issues.
>

Area: ${areaName}
Status Summary: Full=${statusCounts.full}, Warning=${statusCounts.warning}, Low=${statusCounts.low}
Bins:
${tableLines}
${compLines ? `\nWaste Composition (percentages):\n${compLines}` : ""}
\nPlease respond in Markdown with headings, tables, and bullet points.
`;
  return prompt;
}

export async function generateOperationsReportText(
  areaName: string,
  statusCounts: { full: number; warning: number; low: number },
  bins: { id: string; status: string; count: number; capacity: number }[],
  compPercent?: Record<string, number>,
): Promise<string> {
  const prompt = await generateOperationsReportPrompt(areaName, statusCounts, bins, compPercent);
  return callGemini(prompt);
}

