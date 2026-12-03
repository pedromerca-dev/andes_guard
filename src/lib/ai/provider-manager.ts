export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ProviderId = "gemini" | "groq-120b" | "groq-20b" | "openrouter";

type ProviderConfig = {
  id: ProviderId;
  label: string;
  baseUrl: string;
  apiKey?: string;
  model?: string;
  siteUrl?: string;
  enabled: boolean;
};

type ProviderResult = { answer: string; provider: string; model: string; attempts: Array<{ provider: string; status: "success" | "failed"; reason?: string }> };

function getProviders(): ProviderConfig[] {
  const providers: ProviderConfig[] = [
    {
      id: "gemini",
      label: "Gemini",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      enabled: Boolean(process.env.GEMINI_API_KEY),
    },
    {
      id: "groq-120b",
      label: "Groq 120B",
      baseUrl: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL_PRIMARY || "openai/gpt-oss-120b",
      enabled: Boolean(process.env.GROQ_API_KEY),
    },
    {
      id: "groq-20b",
      label: "Groq 20B",
      baseUrl: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: process.env.GROQ_API_KEY,
      model: process.env.GROQ_MODEL_SECONDARY || "openai/gpt-oss-20b",
      enabled: Boolean(process.env.GROQ_API_KEY),
    },
    {
      id: "openrouter",
      label: "OpenRouter",
      baseUrl: "https://openrouter.ai/api/v1/chat/completions",
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL || "openrouter/free",
      siteUrl: process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
      enabled: Boolean(process.env.OPENROUTER_API_KEY),
    },
  ];

  return providers.filter(
    (provider) => provider.enabled && Boolean(provider.apiKey) && Boolean(provider.model)
  );
}

function safeReason(status: number): string {
  if (status === 401 || status === 403) return `credenciales o permisos (${status})`;
  if (status === 429) return "límite de solicitudes (429)";
  if (status >= 500) return `proveedor no disponible (${status})`;
  return `respuesta HTTP ${status}`;
}

async function requestProvider(provider: ProviderConfig, messages: ChatMessage[]): Promise<string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${provider.apiKey}`,
    "Content-Type": "application/json"
  };
  if (provider.id === "openrouter") {
    headers["HTTP-Referer"] = provider.siteUrl || "http://localhost:3000";
    headers["X-Title"] = "ANDES GUARD AI";
  }
  const response = await fetch(provider.baseUrl, {
    method: "POST", headers,
    body: JSON.stringify({ model: provider.model, temperature: 0.2, max_tokens: 650, messages }),
    signal: AbortSignal.timeout(35000)
  });
  if (!response.ok) throw new Error(safeReason(response.status));
  const payload = await response.json();
  const content = payload?.choices?.[0]?.message?.content;
  const answer = typeof content === "string" ? content.trim() : Array.isArray(content) ? content.map((part: any) => part?.text || "").join("\n").trim() : "";
  if (!answer) throw new Error("el modelo devolvió una respuesta vacía");
  return answer;
}

export async function completeWithFallback(messages: ChatMessage[]): Promise<ProviderResult> {
  const providers = getProviders();
  if (!providers.length) throw new Error("No hay proveedores configurados. Añade al menos una API key en .env.local.");

  const attempts: ProviderResult["attempts"] = [];
  for (const provider of providers) {
    try {
      const answer = await requestProvider(provider, messages);
      attempts.push({ provider: provider.label, status: "success" });
      return { answer, provider: provider.label, model: provider.model!, attempts };
    } catch (error) {
      const reason = error instanceof Error ? error.message : "error desconocido";
      attempts.push({ provider: provider.label, status: "failed", reason });
      // No detener el flujo: probar el siguiente proveedor disponible.
    }
  }
  const summary = attempts.map(item => `${item.provider}: ${item.reason}`).join("; ");
  throw new Error(`No hay proveedores de IA disponibles. ${summary}`);
}
