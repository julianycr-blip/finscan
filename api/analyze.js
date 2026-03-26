export default async function handler(req, res) {
  // CORS headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { imageBase64, mediaType } = req.body;
  if (!imageBase64) return res.status(400).json({ error: "No image provided" });

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-5",
        max_tokens: 1200,
        messages: [{
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: mediaType || "image/jpeg",
                data: imageBase64,
              },
            },
            {
              type: "text",
              text: `Sos un ingeniero especialista en hidrodinámica de quillas de surf (fins).
Analizá este sketch de una quilla de surf vista de perfil. Respondé EXACTAMENTE con este formato, sin agregar texto extra antes o después:

GEOMETRÍA:
Aspect Ratio: [número ej: 1.8]
Altura: [número]mm
Base: [número]mm
Sweep leading edge: [número]°
Sweep trailing edge: [número]°
Descripción: [2-3 oraciones sobre la forma general]

FLUJO HIDRODINÁMICO:
L/D ratio: [número ej: 4.2]
Descripción: [2-3 oraciones sobre comportamiento del flujo, eficiencia, velocidad]

PUNTOS DE PRESIÓN:
Descripción: [2-3 oraciones sobre zonas P+, P-, centro de presión]

RECOMENDACIONES:
- [ALTA] texto
- [MEDIA] texto
- [MEDIA] texto
- [BAJA] texto

Sé técnico y específico. Si el sketch es simple, estimá valores razonables según la forma.`,
            },
          ],
        }],
      }),
    });

    if (!response.ok) {
      const err = await response.text();
      return res.status(response.status).json({ error: err });
    }

    const data = await response.json();
    const text = data.content?.map(b => b.text || "").join("\n") || "";
    return res.status(200).json({ text });

  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
