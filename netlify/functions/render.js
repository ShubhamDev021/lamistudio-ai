import { GoogleGenAI } from "@google/genai";

export const handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "GEMINI_API_KEY is missing in Netlify Environment Variables." }),
      };
    }

    const {
      imageBase64,
      mimeType,
      mainLaminate,
      loftLaminate,
      accentLaminate,
      handleOption,
      completeMissing,
    } = JSON.parse(event.body);

    const ai = new GoogleGenAI({ apiKey });

    const completionInstruction = completeMissing
      ? "CRITICAL STRUCTURAL COMPLETION: Analyze the entire wardrobe structure. If any upper loft cabinets are missing doors, open, or unfinished, or if lower bays are open/incomplete, construct and add matching flush shutters/doors so the entire wardrobe is symmetrical, complete, and fully enclosed."
      : "Preserve the existing shutter layout while upgrading the surface finishes.";

    const prompt = `You are a master Indian interior designer and 3D architectural visualizer.
Edit the uploaded bedroom wardrobe photo to apply real Advance Decorative Laminates (Omega 0.8mm series) and hardware with photorealistic accuracy:

1. SURFACE REPLACEMENT (100% OPAQUE): Completely cover and replace all raw plywood, MDF branding stamps, pencil marks, exposed edges, or old surfaces with solid, opaque 0.8mm decorative laminate sheets. Zero underlying board markings should be visible.
2. ${completionInstruction}
3. LAMINATE SPECIFICATIONS (ADVANCE OMEGA 0.8MM):
   - Main Wardrobe Shutters: ${mainLaminate.code} ${mainLaminate.name} (${mainLaminate.finish} finish, ${mainLaminate.desc})
   - Upper Loft Doors: ${loftLaminate.code} ${loftLaminate.name} (${loftLaminate.finish} finish, ${loftLaminate.desc})
   - Center Accent / Border / Open Niche Backing: ${accentLaminate.code} ${accentLaminate.name} (${accentLaminate.finish} finish, ${accentLaminate.desc})
4. HARDWARE & HANDLES:
   - Install ${handleOption.name} (${handleOption.desc}) consistently across all main wardrobe shutters and upper loft doors with realistic metallic/matte reflections and proportions.
5. REALISM & ROOM PRESERVATION:
   - Keep the exact room walls, ceiling lights, floor, camera perspective, and wardrobe proportions unchanged.
   - Add clean, realistic 2mm shutter groove lines and natural shadows/reflections matching the existing ceiling lights.
   - Output ONLY the edited photorealistic room photograph.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: [
        {
          role: "user",
          parts: [
            { inlineData: { data: imageBase64, mimeType: mimeType || "image/jpeg" } },
            { text: prompt },
          ],
        },
      ],
    });

    const parts = response.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find((p) => p.inlineData);

    if (!imagePart) {
      const textReply = parts.find((p) => p.text)?.text || "No image returned.";
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "AI returned text instead of an image: " + textReply }),
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        renderedBase64: imagePart.inlineData.data,
        mimeType: imagePart.inlineData.mimeType || "image/png",
      }),
    };
  } catch (err) {
    console.error("Render error:", err);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message || "Failed to process wardrobe image." }),
    };
  }
};