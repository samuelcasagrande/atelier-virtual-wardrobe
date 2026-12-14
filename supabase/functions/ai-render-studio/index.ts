import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type RenderAngle = "front" | "angle45" | "side";

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
  inline_data?: { mime_type: string; data: string };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function extractGeminiErrorMessage(rawText: string): string {
  try {
    const parsed = JSON.parse(rawText) as { error?: { message?: string } };
    if (parsed.error?.message) return parsed.error.message;
  } catch {
    // fallback plain text
  }
  return rawText.slice(0, 260);
}

function buildMannequinPrompt(params: {
  angle: RenderAngle;
  gender: string;
  sizingSystem: string;
  sizes: { tops?: string; bottoms?: string; shoes?: string };
  preferredFit: string;
  styleArchetypes: string[];
}): string {
  const angleDirective: Record<RenderAngle, string> = {
    front:
      "CAMERA ANGLE: Straight-on FRONT full-body studio portrait (0 degrees), facing directly toward the camera, relaxed natural standing posture, arms resting naturally at sides with slight separation from torso.",
    angle45:
      "CAMERA ANGLE: Three-quarter 45-DEGREE ANGLE full-body studio portrait (45 degrees), body angled 45 degrees toward camera right with face looking calmly toward the camera, natural editorial stance.",
    side:
      "CAMERA ANGLE: Clean 90-DEGREE SIDE PROFILE full-body studio portrait (90 degrees), standing upright in profile showing natural posture and body silhouette.",
  };

  const outfitDescription =
    params.gender === "female"
      ? "STARTER STUDIO OUTFIT: Clean stone-ivory fitted crew-neck cotton tee (#EAE6DF), high-waist tailored charcoal straight trousers (#2C3038), and minimalist dark-espresso leather low-top sneakers (#242220)."
      : "STARTER STUDIO OUTFIT: Clean stone-ivory fitted crew-neck cotton tee (#EAE6DF), tailored charcoal straight-fit trousers (#2C3038), and minimalist dark-espresso leather low-top sneakers (#242220).";

  return [
    "You are ATELIER Studio's photorealistic virtual mannequin renderer.",
    "IDENTITY LOCK (NON-NEGOTIABLE): Generate ONE ultra-realistic, full-body editorial studio photograph of the EXACT real person shown in the attached reference photographs. Strictly preserve their exact facial structure, eyes, nose, beard/facial hair (if any), hairstyle, skin tone, age, height, shoulder width, and true body proportions. Do NOT beautify, slim, age-shift, or alter their likeness.",
    angleDirective[params.angle],
    `SUBJECT CALIBRATION: ${params.gender === "female" ? "Female" : "Male"} subject, ${params.sizingSystem} sizing (Tops ${params.sizes.tops ?? "M"}, Bottoms ${params.sizes.bottoms ?? "40"}, Shoes ${params.sizes.shoes ?? "41"}), ${params.preferredFit} fit, style aesthetic: ${params.styleArchetypes.join(", ")}.`,
    outfitDescription,
    "STUDIO ENVIRONMENT & FRAMING (NON-NEGOTIABLE): Seamless warm light-stone cyclorama studio background (#E2E1DF) with soft diffused architectural studio lighting and subtle natural contact shadow beneath the shoes. Full head-to-shoe vertical 4:5 portrait framing with generous breathing room above the head and below the shoes - NEVER crop the top of the head, hair, or footwear. Clean photorealistic fashion lookbook photography, sharp focus, no text, no watermarks, no split panels.",
  ].join("\n\n");
}

function buildFlatlayPrompt(params: {
  category: string;
  colorName?: string;
  dominantHex?: string;
  name?: string;
}): string {
  const colorInstruction = params.dominantHex
    ? `STRICT COLOR TRUTH: Preserve the EXACT fabric color ${params.colorName ? `(${params.colorName} ` : "("}${params.dominantHex}) from the uploaded garment photograph without shifting hue, saturation, or warmth.`
    : "STRICT COLOR TRUTH: Preserve the EXACT fabric color, weave texture, stitching, and hardware from the uploaded garment photograph without shifting hue or saturation.";

  return [
    "You are ATELIER Studio's luxury e-commerce flat-lay product photographer.",
    `TASK: Transform the uploaded clothing photograph into a crisp, neatly folded/laid-out TOP-DOWN STUDIO FLAT-LAY photograph of ONLY this single ${params.category} garment${params.name ? ` (${params.name})` : ""}.`,
    colorInstruction,
    "COMPOSITION & BACKDROP: Centered top-down 1:1 studio flat-lay on a completely seamless, uniform warm stone surface (#ECEBE8) with soft even overhead studio lighting and ultra-subtle natural fabric folds. Remove any hanger, person, background clutter, tags, or hands. Do NOT crop sleeves, collars, hems, or shoe toes. No text, no borders, no watermarks.",
  ].join("\n\n");
}

async function attemptGeminiImageModel(params: {
  apiKey: string;
  model: string;
  parts: GeminiPart[];
  includeImageConfig: boolean;
  aspectRatio: string;
}): Promise<
  | { ok: true; bytes: Uint8Array; mimeType: string; model: string }
  | { ok: false; status: number; message: string }
> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent`;

  const generationConfig: Record<string, unknown> = {
    responseModalities: ["IMAGE", "TEXT"],
  };
  if (params.includeImageConfig) {
    generationConfig.imageConfig = { aspectRatio: params.aspectRatio };
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": params.apiKey,
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: params.parts }],
      generationConfig,
    }),
  });

  if (!response.ok) {
    const raw = await response.text();
    return {
      ok: false,
      status: response.status,
      message: extractGeminiErrorMessage(raw),
    };
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      finishReason?: string;
      content?: { parts?: GeminiPart[] };
    }>;
  };

  const outputParts = payload.candidates?.[0]?.content?.parts ?? [];
  for (const part of outputParts) {
    const inline = part.inlineData ?? part.inline_data;
    if (inline?.data) {
      const mimeType =
        ("mimeType" in inline ? inline.mimeType : inline.mime_type) || "image/png";
      return {
        ok: true,
        bytes: base64ToUint8Array(inline.data),
        mimeType,
        model: params.model,
      };
    }
  }

  const finishReason = payload.candidates?.[0]?.finishReason ?? "UNKNOWN";
  return {
    ok: false,
    status: 502,
    message: `Model returned no image data (finishReason: ${finishReason}).`,
  };
}

async function callGeminiImageGeneration(params: {
  apiKey: string;
  parts: GeminiPart[];
  aspectRatio?: string;
}): Promise<
  | { ok: true; bytes: Uint8Array; mimeType: string; model: string }
  | { ok: false; status: number; message: string; isQuotaOrBilling: boolean }
> {
  const configuredModel = Deno.env.get("GEMINI_IMAGE_MODEL")?.trim();
  const candidateModels = Array.from(
    new Set(
      [
        configuredModel,
        "gemini-nano-banana-3",
        "gemini-3.1-flash-image-preview",
        "gemini-3-pro-image-preview",
        "gemini-2.5-flash-image",
      ].filter((m): m is string => Boolean(m))
    )
  );

  const aspectRatio = params.aspectRatio ?? "4:5";
  const attemptLogs: string[] = [];
  let sawQuotaOrBilling = false;
  let lastStatus = 500;

  for (const model of candidateModels) {
    let result = await attemptGeminiImageModel({
      apiKey: params.apiKey,
      model,
      parts: params.parts,
      includeImageConfig: true,
      aspectRatio,
    });

    if (
      !result.ok &&
      result.status === 400 &&
      result.message.toLowerCase().includes("imageconfig")
    ) {
      result = await attemptGeminiImageModel({
        apiKey: params.apiKey,
        model,
        parts: params.parts,
        includeImageConfig: false,
        aspectRatio,
      });
    }

    if (result.ok) return result;

    lastStatus = result.status;
    attemptLogs.push(`${model} [${result.status}]: ${result.message}`);
    console.error(`[ai-render-studio] ${model} failed (${result.status}): ${result.message}`);

    if (result.status === 429 || result.status === 403) {
      sawQuotaOrBilling = true;
      continue;
    }
    if (result.status === 404 || result.status === 400) continue;
    break;
  }

  return {
    ok: false,
    status: lastStatus,
    message: attemptLogs[attemptLogs.length - 1] || "All Gemini image models failed.",
    isQuotaOrBilling: sawQuotaOrBilling,
  };
}

async function callGeminiVisionJson(params: {
  apiKey: string;
  parts: GeminiPart[];
}): Promise<{ data: Record<string, unknown>; model: string }> {
  const configuredTextModel = Deno.env.get("GEMINI_TEXT_MODEL")?.trim();
  const candidateModels = Array.from(
    new Set(
      [
        configuredTextModel,
        "gemini-3.5-flash-lite",
        "gemini-2.5-flash-lite",
        "gemini-2.5-flash",
      ].filter((m): m is string => Boolean(m))
    )
  );

  let lastError = "No Gemini vision tagging model succeeded.";

  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": params.apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: params.parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });

    if (!response.ok) {
      const raw = await response.text();
      lastError = `${model} (${response.status}): ${extractGeminiErrorMessage(raw)}`;
      if (response.status === 404 || response.status === 400 || response.status === 429) {
        continue;
      }
      throw new Error(lastError);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: GeminiPart[] } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (text) {
      const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
      return {
        data: JSON.parse(cleaned) as Record<string, unknown>,
        model,
      };
    }
  }

  throw new Error(lastError);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return jsonResponse({ error: "Missing user Authorization bearer token." }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!supabaseUrl || !supabaseAnonKey) {
      return jsonResponse({ error: "Supabase runtime environment unavailable." }, 500);
    }

    const userJwt = authHeader.replace(/^Bearer\s+/i, "").trim();
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${userJwt}` } },
      auth: { persistSession: false },
    });

    const { data: { user }, error: authError } = await supabase.auth.getUser(userJwt);
    if (authError || !user) {
      return jsonResponse({ error: "Invalid or expired user session." }, 401);
    }

    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action ?? "");
    const configuredProvider = Deno.env.get("RENDER_PROVIDER")?.trim().toLowerCase();
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY")?.trim();

    // ------------------------------------------------------------------------
    // ACTION 1: GENERATE MANNEQUIN ANGLE
    // ------------------------------------------------------------------------
    if (action === "generate_mannequin") {
      const mannequinId = String(body.mannequin_id ?? "");
      if (!mannequinId) {
        return jsonResponse({ error: "Missing mannequin_id." }, 400);
      }

      const angle: RenderAngle =
        body.angle === "angle45" || body.angle === "side" ? body.angle : "front";

      const [{ data: profile }, { data: mannequin, error: mannequinErr }] =
        await Promise.all([
          supabase
            .from("profiles")
            .select(
              "display_name, gender, sizing_system, default_sizes, preferred_fit, style_archetypes"
            )
            .eq("id", user.id)
            .maybeSingle(),
          supabase
            .from("mannequins")
            .select("*")
            .eq("id", mannequinId)
            .eq("user_id", user.id)
            .single(),
        ]);

      if (mannequinErr || !mannequin) {
        return jsonResponse({ error: "Mannequin record not found." }, 404);
      }

      const refEntries: Array<{ label: string; path: string | null }> = [
        { label: "Reference 1 - Full Body Front", path: mannequin.ref_full_front_path },
        { label: "Reference 2 - Full Body Side", path: mannequin.ref_full_side_path },
        { label: "Reference 3 - Face Front", path: mannequin.ref_face_front_path },
        { label: "Reference 4 - Face 45 Left", path: mannequin.ref_face_left45_path },
        { label: "Reference 5 - Face 45 Right", path: mannequin.ref_face_right45_path },
      ];

      const uploadedRefs = refEntries.filter(
        (e): e is { label: string; path: string } => Boolean(e.path)
      );
      if (uploadedRefs.length === 0) {
        return jsonResponse(
          { error: "Upload at least 1 reference photo before generating your AI mannequin." },
          400
        );
      }

      const prompt = buildMannequinPrompt({
        angle,
        gender: profile?.gender === "female" ? "female" : "male",
        sizingSystem: profile?.sizing_system || "BR",
        sizes:
          (profile?.default_sizes as {
            tops?: string;
            bottoms?: string;
            shoes?: string;
          }) ?? {},
        preferredFit: profile?.preferred_fit || "Regular",
        styleArchetypes: profile?.style_archetypes ?? ["Minimalist", "Smart Casual"],
      });

      if (configuredProvider === "manual_bridge" || !geminiApiKey) {
        return jsonResponse({
          status: "manual_bridge",
          provider: "manual_bridge",
          angle,
          reason: !geminiApiKey
            ? "GEMINI_API_KEY is not configured in Supabase Edge Function Secrets yet."
            : "RENDER_PROVIDER is set to manual_bridge ($0 dev mode).",
          prompt,
        });
      }

      const parts: GeminiPart[] = [{ text: prompt }];
      for (const ref of uploadedRefs) {
        const { data: blob, error: dlErr } = await supabase.storage
          .from("mannequin-refs")
          .download(ref.path);
        if (dlErr || !blob) continue;
        const arrayBuffer = await blob.arrayBuffer();
        parts.push({ text: ref.label });
        parts.push({
          inlineData: {
            mimeType: blob.type || "image/webp",
            data: uint8ArrayToBase64(new Uint8Array(arrayBuffer)),
          },
        });
      }

      if (parts.length <= 1) {
        return jsonResponse(
          { error: "Could not read reference photos from private storage." },
          500
        );
      }

      const previousStatus = mannequin.status || "draft";
      await supabase
        .from("mannequins")
        .update({ status: "rendering" })
        .eq("id", mannequin.id);

      const generated = await callGeminiImageGeneration({
        apiKey: geminiApiKey,
        parts,
        aspectRatio: "4:5",
      });

      if (!generated.ok) {
        await supabase
          .from("mannequins")
          .update({ status: previousStatus })
          .eq("id", mannequin.id);
        if (generated.isQuotaOrBilling) {
          return jsonResponse({
            status: "manual_bridge",
            provider: "manual_bridge",
            angle,
            reason: `Gemini API rejected image generation (${generated.status}): ${generated.message}. Enable billing on your Google AI Studio key or use the $0 Manual Studio Bridge below.`,
            prompt,
          });
        }
        return jsonResponse({
          status: "error",
          error: `Gemini image generation failed (${generated.status}): ${generated.message}`,
          prompt,
        });
      }

      const ext =
        generated.mimeType === "image/jpeg"
          ? "jpg"
          : generated.mimeType === "image/webp"
            ? "webp"
            : "png";
      const storagePath = `${user.id}/v${mannequin.version}/render_${angle}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("mannequin-renders")
        .upload(storagePath, generated.bytes, {
          contentType: generated.mimeType,
          cacheControl: "3600",
          upsert: true,
        });

      if (uploadErr) throw new Error(`Storage upload failed: ${uploadErr.message}`);

      const columnKey =
        angle === "front"
          ? "render_front_path"
          : angle === "angle45"
            ? "render_angle45_path"
            : "render_side_path";

      const { error: updateErr } = await supabase
        .from("mannequins")
        .update({ [columnKey]: storagePath, status: "pending_approval" })
        .eq("id", mannequin.id);

      if (updateErr) throw new Error(`Mannequin update failed: ${updateErr.message}`);

      const { data: signed } = await supabase.storage
        .from("mannequin-renders")
        .createSignedUrl(storagePath, 3600);

      return jsonResponse({
        status: "rendered",
        provider: "gemini",
        model: generated.model,
        angle,
        storage_path: storagePath,
        signed_url: signed?.signedUrl ?? null,
      });
    }

    // ------------------------------------------------------------------------
    // ACTION 2: GENERATE STUDIO FLAT-LAY CUTOUT FOR WARDROBE ITEM
    // ------------------------------------------------------------------------
    if (action === "generate_flatlay") {
      const originalPath = String(body.original_image_path ?? "");
      const category = String(body.category ?? "tops");
      const colorName = typeof body.color_name === "string" ? body.color_name : undefined;
      const dominantHex = typeof body.dominant_hex === "string" ? body.dominant_hex : undefined;
      const itemName = typeof body.name === "string" ? body.name : undefined;

      if (!originalPath) {
        return jsonResponse({ error: "Missing original_image_path." }, 400);
      }

      const prompt = buildFlatlayPrompt({
        category,
        colorName,
        dominantHex,
        name: itemName,
      });

      if (configuredProvider === "manual_bridge" || !geminiApiKey) {
        return jsonResponse({
          status: "manual_bridge",
          provider: "manual_bridge",
          reason: !geminiApiKey
            ? "GEMINI_API_KEY is not configured in Supabase Edge Function Secrets."
            : "RENDER_PROVIDER is set to manual_bridge ($0 dev mode).",
          prompt,
        });
      }

      const { data: blob, error: dlErr } = await supabase.storage
        .from("wardrobe-items")
        .download(originalPath);
      if (dlErr || !blob) {
        return jsonResponse({ error: "Could not download original garment photo." }, 404);
      }

      const arrayBuffer = await blob.arrayBuffer();
      const parts: GeminiPart[] = [
        { text: prompt },
        {
          inlineData: {
            mimeType: blob.type || "image/webp",
            data: uint8ArrayToBase64(new Uint8Array(arrayBuffer)),
          },
        },
      ];

      const generated = await callGeminiImageGeneration({
        apiKey: geminiApiKey,
        parts,
        aspectRatio: "1:1",
      });

      if (!generated.ok) {
        if (generated.isQuotaOrBilling) {
          return jsonResponse({
            status: "manual_bridge",
            provider: "manual_bridge",
            reason: `Gemini flat-lay quota/billing error (${generated.status}): ${generated.message}`,
            prompt,
          });
        }
        return jsonResponse({
          status: "error",
          error: `Flat-lay generation failed (${generated.status}): ${generated.message}`,
        });
      }

      const ext =
        generated.mimeType === "image/jpeg"
          ? "jpg"
          : generated.mimeType === "image/webp"
            ? "webp"
            : "png";
      const flatlayPath = `${user.id}/flatlays/${crypto.randomUUID()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("wardrobe-items")
        .upload(flatlayPath, generated.bytes, {
          contentType: generated.mimeType,
          cacheControl: "3600",
          upsert: true,
        });

      if (uploadErr) throw new Error(`Flat-lay storage upload failed: ${uploadErr.message}`);

      const { data: signed } = await supabase.storage
        .from("wardrobe-items")
        .createSignedUrl(flatlayPath, 3600);

      return jsonResponse({
        status: "rendered",
        provider: "gemini",
        model: generated.model,
        flatlay_image_path: flatlayPath,
        signed_url: signed?.signedUrl ?? null,
      });
    }

    // ------------------------------------------------------------------------
    // ACTION 3: AUTO-TAG GARMENT VIA GEMINI VISION
    // ------------------------------------------------------------------------
    if (action === "auto_tag_garment") {
      const imagePath = String(body.original_image_path ?? "");
      if (!imagePath) {
        return jsonResponse({ error: "Missing original_image_path." }, 400);
      }
      if (!geminiApiKey) {
        return jsonResponse({
          status: "error",
          error: "GEMINI_API_KEY secret is required for AI Auto-Tagging.",
        });
      }

      const { data: blob, error: dlErr } = await supabase.storage
        .from("wardrobe-items")
        .download(imagePath);
      if (dlErr || !blob) {
        return jsonResponse({ error: "Could not download garment photo for tagging." }, 404);
      }

      const arrayBuffer = await blob.arrayBuffer();
      const taggingPrompt = [
        "Analyze this clothing photograph and return ONLY a valid JSON object matching this exact schema:",
        '{ "name": string, "category": "outerwear"|"tops"|"bottoms"|"shoes"|"accessories", "subcategory": string, "color_name": string, "dominant_hex": "#RRGGBB", "fabric_notes": string, "weather_tags": ("hot"|"mild"|"cool"|"rain")[], "occasion_tags": string[], "detected_items": string[] }',
        "Rules: Keep name concise and editorial (2-4 words, e.g. 'Olive Twill Overshirt'). dominant_hex must be the true garment color hex (not background). If this is a mirror outfit photo showing multiple garments, list up to 4 garment titles in detected_items and focus primary fields on the main piece.",
      ].join("\n");

      const { data, model } = await callGeminiVisionJson({
        apiKey: geminiApiKey,
        parts: [
          { text: taggingPrompt },
          {
            inlineData: {
              mimeType: blob.type || "image/webp",
              data: uint8ArrayToBase64(new Uint8Array(arrayBuffer)),
            },
          },
        ],
      });

      return jsonResponse({
        status: "tagged",
        model,
        tags: data,
      });
    }

    return jsonResponse({ error: `Unsupported action: ${action}` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected render error.";
    console.error("[ai-render-studio] Unhandled error:", message);
    return jsonResponse({ status: "error", error: message }, 200);
  }
});
