import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function inferStoreName(hostname: string): string {
  const host = hostname.replace(/^www\./i, "").toLowerCase();
  if (host.includes("lojasrenner")) return "Renner";
  if (host.includes("cea.com")) return "C&A";
  if (host.includes("zara.com")) return "Zara";
  if (host.includes("hering.com")) return "Hering";
  if (host.includes("usereserva")) return "Reserva";
  if (host.includes("riachuelo")) return "Riachuelo";
  if (host.includes("aramis")) return "Aramis";
  if (host.includes("richards")) return "Richards";
  if (host.includes("shoulder")) return "Shoulder";
  if (host.includes("animale")) return "Animale";
  if (host.includes("uniqlo")) return "Uniqlo";
  const base = host.split(".")[0] || host;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function inferCategoryFromText(text: string): "outerwear" | "tops" | "bottoms" | "shoes" | "accessories" {
  const t = text.toLowerCase();
  if (/(jaqueta|casaco|blazer|sobretudo|bomber|parka|trench|cardig|moletom|colete|jacket|coat|overshirt)/.test(t)) {
    return "outerwear";
  }
  if (/(calca|calça|jeans|chino|bermuda|short|saia|trouser|pant|denim|cargo)/.test(t)) {
    return "bottoms";
  }
  if (/(tenis|tênis|sapato|bota|mocassim|loafer|derby|sandalia|sandália|slip-on|shoe|sneaker|boot)/.test(t)) {
    return "shoes";
  }
  if (/(cinto|relogio|relógio|oculos|óculos|bolsa|mochila|boné|bone|carteira|belt|bag|watch|scarf)/.test(t)) {
    return "accessories";
  }
  return "tops";
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function extractMetaTag(html: string, attrName: string, attrValue: string): string | null {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(
      `<meta[^>]+${attrName}=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      "i"
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+${attrName}=["']${escaped}["']`,
      "i"
    ),
  ];
  for (const regex of patterns) {
    const match = html.match(regex);
    if (match?.[1]) return decodeHtmlEntities(match[1]);
  }
  return null;
}

function parseNumericPrice(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val !== "string") return null;
  const cleaned = val
    .replace(/[^\d.,]/g, "")
    .replace(/\.(?=\d{3}(?:\D|$))/g, "")
    .replace(",", ".");
  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : null;
}

function findJsonLdProduct(html: string): Record<string, unknown> | null {
  const scriptRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptRegex.exec(html)) !== null) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as unknown;
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== "object") continue;
        const obj = node as Record<string, unknown>;
        const nodeType = obj["@type"];
        const isProduct =
          nodeType === "Product" ||
          (Array.isArray(nodeType) && nodeType.includes("Product"));
        if (isProduct) return obj;
        if (Array.isArray(obj["@graph"])) {
          queue.push(...obj["@graph"]);
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return null;
}

async function tryVtexCatalogFallback(parsedUrl: URL): Promise<{
  name?: string;
  brand?: string;
  image_url?: string;
  pix_price?: number | null;
  card_price?: number | null;
  installments_text?: string | null;
  variant_sku?: string | null;
  variant_color_name?: string | null;
  in_stock?: boolean;
} | null> {
  const pathParts = parsedUrl.pathname.split("/").filter(Boolean);
  if (pathParts.length < 2 || pathParts[pathParts.length - 1] !== "p") {
    return null;
  }
  const slug = pathParts[pathParts.length - 2];
  if (!slug) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const apiUrl = `${parsedUrl.origin}/api/catalog_system/pub/products/search/${encodeURIComponent(
      slug
    )}/p`;
    const res = await fetch(apiUrl, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    });
    if (!res.ok) return null;
    const products = (await res.json()) as Array<Record<string, unknown>>;
    const prod = products?.[0];
    if (!prod) return null;

    const items = Array.isArray(prod.items)
      ? (prod.items as Array<Record<string, unknown>>)
      : [];
    const requestedSku = parsedUrl.searchParams.get("skuId") || parsedUrl.searchParams.get("sku");
    const chosenItem =
      (requestedSku
        ? items.find((i) => String(i.itemId) === requestedSku)
        : null) ?? items[0];

    const images = Array.isArray(chosenItem?.images)
      ? (chosenItem.images as Array<Record<string, unknown>>)
      : [];
    const sellers = Array.isArray(chosenItem?.sellers)
      ? (chosenItem.sellers as Array<Record<string, unknown>>)
      : [];
    const offer = (sellers[0]?.commertialOffer as Record<string, unknown>) ?? {};

    const cardPrice = parseNumericPrice(offer.Price);
    const pixPrice = parseNumericPrice(offer.SpotPrice) ?? cardPrice;
    const installments = Array.isArray(offer.Installments)
      ? (offer.Installments as Array<Record<string, unknown>>)
      : [];
    const bestNoInterest = installments
      .filter((inst) => Number(inst.InterestRate) === 0 && Number(inst.NumberOfInstallments) > 1)
      .sort((a, b) => Number(b.NumberOfInstallments) - Number(a.NumberOfInstallments))[0];

    const installmentsText = bestNoInterest
      ? `${bestNoInterest.NumberOfInstallments}x de R$ ${Number(bestNoInterest.Value)
          .toFixed(2)
          .replace(".", ",")} sem juros`
      : null;

    const colorField = chosenItem?.Cor ?? chosenItem?.Color ?? prod.Cor;
    const colorName = Array.isArray(colorField)
      ? String(colorField[0] ?? "")
      : typeof colorField === "string"
        ? colorField
        : null;

    return {
      name: typeof prod.productName === "string" ? prod.productName : undefined,
      brand: typeof prod.brand === "string" ? prod.brand : undefined,
      image_url:
        typeof images[0]?.imageUrl === "string" ? images[0].imageUrl : undefined,
      pix_price: pixPrice,
      card_price: cardPrice,
      installments_text: installmentsText,
      variant_sku: chosenItem?.itemId ? String(chosenItem.itemId) : null,
      variant_color_name: colorName || null,
      in_stock: Number(offer.AvailableQuantity ?? 1) > 0,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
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

    const body = (await req.json()) as { url?: string };
    const rawUrl = body.url?.trim();
    if (!rawUrl) return jsonResponse({ error: "Please provide a product URL." }, 400);

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`);
    } catch {
      return jsonResponse({ error: "Invalid URL format." }, 400);
    }

    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return jsonResponse({ error: "Only HTTP/HTTPS product URLs are supported." }, 400);
    }

    const domain = parsedUrl.hostname.replace(/^www\./i, "");
    const storeName = inferStoreName(domain);

    // Layer 2A: Polite VTEX JSON catalog check (C&A, Reserva, etc.)
    if (parsedUrl.pathname.endsWith("/p")) {
      const vtex = await tryVtexCatalogFallback(parsedUrl);
      if (vtex?.name) {
        return jsonResponse({
          status: "extracted",
          source_layer: "vtex_catalog",
          store_name: storeName,
          domain,
          product_url: parsedUrl.toString(),
          name: vtex.name,
          brand: vtex.brand || storeName,
          category: inferCategoryFromText(vtex.name),
          image_url: vtex.image_url || null,
          pix_price: vtex.pix_price ?? null,
          card_price: vtex.card_price ?? null,
          installments_text: vtex.installments_text ?? null,
          variant_sku: vtex.variant_sku ?? null,
          variant_color_name: vtex.variant_color_name ?? null,
          in_stock: vtex.in_stock ?? true,
        });
      }
    }

    // Layer 1 & 2B: Polite server-side HTML fetch (6s timeout, never bypasses CAPTCHA)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    let response: Response;
    try {
      response = await fetch(parsedUrl.toString(), {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
        },
      });
    } catch {
      return jsonResponse({
        status: "blocked",
        store_name: storeName,
        domain,
        product_url: parsedUrl.toString(),
        message: `${storeName} did not respond within 6 seconds. Paste a product screenshot (Ctrl+V) or enter details manually.`,
      });
    } finally {
      clearTimeout(timer);
    }

    // Layer 3: Graceful HTTP 403 / 401 / 429 / anti-bot fallback (e.g., Zara)
    if (response.status === 403 || response.status === 401 || response.status === 429 || response.status === 503) {
      return jsonResponse({
        status: "blocked",
        http_status: response.status,
        store_name: storeName,
        domain,
        product_url: parsedUrl.toString(),
        message: `${storeName} blocks automated page previews (HTTP ${response.status}). Paste a product screenshot (Ctrl+V) or enter Name, Color, and Pix Price in seconds.`,
      });
    }

    if (!response.ok) {
      return jsonResponse({
        status: "blocked",
        http_status: response.status,
        store_name: storeName,
        domain,
        product_url: parsedUrl.toString(),
        message: `${storeName} returned HTTP ${response.status}. Paste a product screenshot (Ctrl+V) or enter details manually.`,
      });
    }

    const html = await response.text();
    const lowerHtml = html.toLowerCase();

    // Respect anti-bot/CAPTCHA pages gracefully — never attempt to bypass
    if (
      lowerHtml.includes("cf-challenge") ||
      lowerHtml.includes("captcha") && !lowerHtml.includes("og:title") && html.length < 35000
    ) {
      return jsonResponse({
        status: "blocked",
        http_status: 403,
        store_name: storeName,
        domain,
        product_url: parsedUrl.toString(),
        message: `${storeName} requires interactive verification. Paste a product screenshot (Ctrl+V) or fill Name, Color, and Pix Price below.`,
      });
    }

    // Parse JSON-LD Product + OpenGraph metadata
    const ldProduct = findJsonLdProduct(html);
    const ogTitle = extractMetaTag(html, "property", "og:title");
    const ogImage = extractMetaTag(html, "property", "og:image");
    const ogPrice =
      extractMetaTag(html, "property", "product:price:amount") ||
      extractMetaTag(html, "property", "og:price:amount");
    const titleTagMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);

    const rawName =
      (typeof ldProduct?.name === "string" ? ldProduct.name : null) ||
      ogTitle ||
      (titleTagMatch?.[1] ? decodeHtmlEntities(titleTagMatch[1]) : null);

    if (!rawName) {
      return jsonResponse({
        status: "blocked",
        store_name: storeName,
        domain,
        product_url: parsedUrl.toString(),
        message: `Could not read structured product data from ${storeName}. Paste a product screenshot (Ctrl+V) or enter details below.`,
      });
    }

    // Extract brand
    let brand = storeName;
    if (typeof ldProduct?.brand === "string") {
      brand = ldProduct.brand;
    } else if (
      ldProduct?.brand &&
      typeof ldProduct.brand === "object" &&
      typeof (ldProduct.brand as Record<string, unknown>).name === "string"
    ) {
      brand = String((ldProduct.brand as Record<string, unknown>).name);
    }

    // Extract image (supports string, array, or ImageObject)
    let imageUrl = ogImage;
    if (typeof ldProduct?.image === "string") {
      imageUrl = ldProduct.image;
    } else if (Array.isArray(ldProduct?.image) && typeof ldProduct.image[0] === "string") {
      imageUrl = ldProduct.image[0];
    } else if (
      ldProduct?.image &&
      typeof ldProduct.image === "object" &&
      typeof (ldProduct.image as Record<string, unknown>).url === "string"
    ) {
      imageUrl = String((ldProduct.image as Record<string, unknown>).url);
    }

    // Extract SKU/variant (especially Renner `?sku=` or URL slug color hint)
    const rennerSku =
      parsedUrl.searchParams.get("sku") ||
      parsedUrl.searchParams.get("skuId") ||
      (typeof ldProduct?.sku === "string" ? ldProduct.sku : null);

    // Extract offer prices & stock
    const offersRaw = ldProduct?.offers;
    const offerList: Array<Record<string, unknown>> = Array.isArray(offersRaw)
      ? (offersRaw as Array<Record<string, unknown>>)
      : offersRaw && typeof offersRaw === "object"
        ? [offersRaw as Record<string, unknown>]
        : [];
    const matchedOffer =
      (rennerSku
        ? offerList.find((o) => String(o.sku ?? "") === rennerSku)
        : null) ?? offerList[0];

    const offerPrice =
      parseNumericPrice(matchedOffer?.price) ??
      parseNumericPrice(matchedOffer?.lowPrice) ??
      parseNumericPrice(ogPrice);

    // Brazilian Pix discount hint scan (e.g. "R$ 179,90 no Pix")
    const pixMatch = html.match(/R\$\s*([\d.]+,\d{2})\s*(?:no\s*pix|via\s*pix)/i);
    const pixPrice = parseNumericPrice(pixMatch?.[1]) ?? offerPrice;

    // Brazilian installments hint scan (e.g. "5x de R$ 39,98 sem juros")
    const instMatch = html.match(/(\d{1,2}x\s+de\s+R\$\s*[\d.]+,\d{2}(?:\s+sem\s+juros)?)/i);

    const availability = String(matchedOffer?.availability ?? "");
    const inStock = !availability.toLowerCase().includes("outofstock");

    const variantColor =
      (typeof ldProduct?.color === "string" ? ldProduct.color : null) ||
      parsedUrl.searchParams.get("cor") ||
      parsedUrl.searchParams.get("color") ||
      null;

    const cleanName = rawName.split(" | ")[0].split(" - Lojas Renner")[0].trim();

    return jsonResponse({
      status: "extracted",
      source_layer: domain.includes("lojasrenner") ? "renner_variant" : "jsonld_og",
      store_name: storeName,
      domain,
      product_url: parsedUrl.toString(),
      name: cleanName,
      brand,
      category: inferCategoryFromText(cleanName),
      image_url: imageUrl,
      pix_price: pixPrice,
      card_price: offerPrice,
      installments_text: instMatch?.[1] ? decodeHtmlEntities(instMatch[1]) : null,
      variant_sku: rennerSku,
      variant_color_name: variantColor,
      in_stock: inStock,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "URL extraction failed.";
    console.error("[extract-product-url] Error:", message);
    return jsonResponse({ status: "error", error: message }, 200);
  }
});
