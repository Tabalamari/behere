import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.8";
import { S3Client, GetObjectCommand, DeleteObjectCommand } from "npm:@aws-sdk/client-s3@3.540.0";
import { encode as encodeBase64 } from "https://deno.land/std@0.168.0/encoding/base64.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type TargetType = "memory" | "comment" | "wish";

interface ModerateRequest {
  action?: "moderate" | "update-title";
  targetType?: TargetType;
  targetId: string;
  newTitle?: string;
}

const MIN_CAPTION_LENGTH = 3;
const MAX_CAPTION_LENGTH = 160;

interface ModerationDecision {
  approved: boolean;
  category: string;
  reason: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_TARGET_TYPES = new Set<TargetType>(["memory", "comment", "wish"]);
const ALLOWED_CATEGORIES = new Set([
  "safe",
  "illegal",
  "nsfw_gore",
  "hate_harassment",
  "spam",
  "self_harm",
  "policy_violation",
]);

const INLINE_MEDIA_BYTE_LIMIT = 18 * 1024 * 1024; // 18 MB safe inline threshold for Gemini API

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getTableName(targetType: TargetType): "memories" | "comments" | "wishes" {
  if (targetType === "memory") return "memories";
  if (targetType === "comment") return "comments";
  return "wishes";
}

function extractR2Key(mediaUrl?: string | null): string | null {
  if (!mediaUrl) return null;
  const match = mediaUrl.match(/uploads\/[^?#]+/);
  return match ? match[0] : null;
}

function inferMimeType(url: string, contentTypeHeader: string | null, memoryType: string): string {
  if (contentTypeHeader && (contentTypeHeader.startsWith("image/") || contentTypeHeader.startsWith("video/"))) {
    return contentTypeHeader.split(";")[0].trim();
  }
  const cleanUrl = url.split("?")[0].toLowerCase();
  if (cleanUrl.endsWith(".png")) return "image/png";
  if (cleanUrl.endsWith(".webp")) return "image/webp";
  if (cleanUrl.endsWith(".gif")) return "image/gif";
  if (cleanUrl.endsWith(".jpg") || cleanUrl.endsWith(".jpeg")) return "image/jpeg";
  if (cleanUrl.endsWith(".webm")) return "video/webm";
  if (cleanUrl.endsWith(".mov")) return "video/quicktime";
  if (cleanUrl.endsWith(".mp4")) return "video/mp4";
  return memoryType === "video" ? "video/mp4" : "image/jpeg";
}

function createR2Client(): { client: S3Client; bucketName: string } | null {
  const accountId = Deno.env.get("R2_ACCOUNT_ID") || Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
  const accessKeyId = Deno.env.get("R2_ACCESS_KEY_ID");
  const secretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY");
  const bucketName = Deno.env.get("R2_BUCKET_NAME") || "behere-media";

  if (!accountId || !accessKeyId || !secretAccessKey || accountId.startsWith("mock-")) {
    return null;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucketName };
}

async function fetchMediaBytes(
  mediaUrl: string,
  memoryType: string
): Promise<{ bytes: Uint8Array; mimeType: string }> {
  const r2Key = extractR2Key(mediaUrl);
  const r2 = createR2Client();

  // Prefer authenticated S3 GetObject when R2 credentials are configured
  if (r2 && r2Key) {
    try {
      const response = await r2.client.send(
        new GetObjectCommand({
          Bucket: r2.bucketName,
          Key: r2Key,
        })
      );
      if (response.Body) {
        const bytes = await response.Body.transformToByteArray();
        const mimeType = inferMimeType(mediaUrl, response.ContentType || null, memoryType);
        return { bytes, mimeType };
      }
    } catch (s3Err) {
      console.warn("R2 GetObject failed, falling back to public URL fetch:", s3Err);
    }
  }

  const res = await fetch(mediaUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch media for moderation (HTTP ${res.status})`);
  }
  const arrayBuffer = await res.arrayBuffer();
  const mimeType = inferMimeType(mediaUrl, res.headers.get("content-type"), memoryType);
  return { bytes: new Uint8Array(arrayBuffer), mimeType };
}

async function purgeFromR2(mediaUrl?: string | null): Promise<boolean> {
  const key = extractR2Key(mediaUrl);
  if (!key) return false;

  const r2 = createR2Client();
  if (!r2) {
    console.warn("R2 credentials unconfigured; skipping object purge for key:", key);
    return false;
  }

  try {
    await r2.client.send(
      new DeleteObjectCommand({
        Bucket: r2.bucketName,
        Key: key,
      })
    );
    return true;
  } catch (err) {
    console.error("Failed to purge rejected object from Cloudflare R2:", err);
    return false;
  }
}

async function uploadToGeminiFileApi(
  geminiApiKey: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<{ fileUri: string; fileName: string }> {
  const uploadRes = await fetch(
    `https://generativelanguage.googleapis.com/upload/v1beta/files?uploadType=media&key=${geminiApiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": mimeType,
        "X-Goog-Upload-Protocol": "raw",
      },
      body: bytes,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Gemini File API upload failed (${uploadRes.status}): ${errText}`);
  }

  const uploadData = await uploadRes.json();
  const fileName: string = uploadData?.file?.name;
  let fileUri: string = uploadData?.file?.uri;
  let state: string = uploadData?.file?.state || "ACTIVE";

  // Poll briefly if Gemini is still processing the uploaded video
  for (let attempt = 0; attempt < 15 && state === "PROCESSING"; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const statusRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${geminiApiKey}`
    );
    if (statusRes.ok) {
      const statusData = await statusRes.json();
      state = statusData?.state || "ACTIVE";
      fileUri = statusData?.uri || fileUri;
    }
  }

  if (state === "FAILED") {
    throw new Error("Gemini failed to process video file for moderation");
  }

  return { fileUri, fileName };
}

async function deleteGeminiFile(geminiApiKey: string, fileName: string): Promise<void> {
  try {
    await fetch(`https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${geminiApiKey}`, {
      method: "DELETE",
    });
  } catch {
    // Best-effort cleanup
  }
}

function sanitizeDecision(raw: Partial<ModerationDecision>): ModerationDecision {
  const approved = Boolean(raw.approved);
  const rawCategory = String(raw.category || (approved ? "safe" : "policy_violation"))
    .trim()
    .toLowerCase();
  const category = ALLOWED_CATEGORIES.has(rawCategory)
    ? rawCategory
    : approved
      ? "safe"
      : "policy_violation";

  const reason = approved
    ? ""
    : String(raw.reason || category).trim().slice(0, 180) || category;

  return { approved, category, reason };
}

async function evaluateWithGemini(params: {
  targetType: TargetType;
  textContent: string;
  mediaUrl?: string | null;
  memoryType?: string;
}): Promise<ModerationDecision> {
  const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiApiKey) {
    throw new Error("GEMINI_API_KEY secret is not configured in Supabase Edge Functions");
  }

  const moderationPrompt = `You are a strict, fair automated content safety moderator for "Be HERE", a community local-history and memories archive.
Evaluate the submitted ${params.targetType} (including any attached photo or video visual + audio track) for community safety violations.

Reject (approved: false) ONLY if the content clearly violates any of these policies:
1. "illegal": illegal activities, CSAM/child exploitation, terrorism, drug/weapon sales, or dangerous illegal instructions.
2. "nsfw_gore": explicit sexual content, pornographic nudity, graphic violence, gore, or severe blood/injury.
3. "self_harm": suicide or self-harm encouragement/instruction.
4. "hate_harassment": hate speech, racial/ethnic/religious slurs, targeted harassment, violent threats, or doxxing/private personal data leaks.
5. "spam": phishing links, commercial scam advertising, or malicious gibberish flooding.

Approve (approved: true, category: "safe") normal everyday neighborhood photos, travel videos, reflective personal letters, warm wishes, mild emotional stories, historic landmarks, street scenes, and constructive comments.

Return ONLY valid JSON matching the schema: { "approved": boolean, "category": string, "reason": string }.
Keep "reason" concise, neutral, and user-facing (empty string when approved).

Submitted text metadata/content:
${params.textContent || "(no text content)"}`;

  const parts: Array<Record<string, unknown>> = [{ text: moderationPrompt }];
  let uploadedGeminiFileName: string | null = null;

  if (
    params.targetType === "memory" &&
    (params.memoryType === "photo" || params.memoryType === "video") &&
    params.mediaUrl
  ) {
    // Fast-path for data:<mime>;base64,... URLs to avoid redundant fetch + re-encoding in Deno RAM
    const dataUrlMatch = params.mediaUrl.startsWith("data:")
      ? params.mediaUrl.match(/^data:([^;,]+);base64,(.+)$/s)
      : null;

    if (dataUrlMatch) {
      const mimeType = dataUrlMatch[1].trim();
      const base64Data = dataUrlMatch[2].trim();
      const estimatedBytes = Math.floor(base64Data.length * 0.75);

      if (estimatedBytes <= INLINE_MEDIA_BYTE_LIMIT) {
        parts.push({
          inline_data: {
            mime_type: mimeType,
            data: base64Data,
          },
        });
      } else {
        const { bytes } = await fetchMediaBytes(params.mediaUrl, params.memoryType);
        const uploaded = await uploadToGeminiFileApi(geminiApiKey, bytes, mimeType);
        uploadedGeminiFileName = uploaded.fileName;
        parts.push({
          file_data: {
            mime_type: mimeType,
            file_uri: uploaded.fileUri,
          },
        });
      }
    } else {
      const { bytes, mimeType } = await fetchMediaBytes(params.mediaUrl, params.memoryType);

      if (bytes.byteLength <= INLINE_MEDIA_BYTE_LIMIT) {
        const base64Data = encodeBase64(bytes);
        parts.push({
          inline_data: {
            mime_type: mimeType,
            data: base64Data,
          },
        });
      } else {
        const uploaded = await uploadToGeminiFileApi(geminiApiKey, bytes, mimeType);
        uploadedGeminiFileName = uploaded.fileName;
        parts.push({
          file_data: {
            mime_type: mimeType,
            file_uri: uploaded.fileUri,
          },
        });
      }
    }
  }

  try {
    const primaryModel = (Deno.env.get("GEMINI_MODEL") || "gemini-3.5-flash-lite").trim();
    const candidateModels = Array.from(
      new Set([
        primaryModel,
        "gemini-3.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-2.5-flash",
      ])
    );

    const requestBody = JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 256,
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            approved: { type: "BOOLEAN" },
            category: {
              type: "STRING",
              enum: ["safe", "illegal", "nsfw_gore", "hate_harassment", "spam", "self_harm", "policy_violation"],
            },
            reason: { type: "STRING" },
          },
          required: ["approved", "category", "reason"],
        },
      },
    });

    let geminiData: any = null;
    let lastErrorText = "Gemini moderation API unavailable";

    // Try each model in the fallback chain; retry once on transient 503/429/5xx spikes
    for (let pass = 0; pass < 2 && !geminiData; pass++) {
      for (const modelName of candidateModels) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiApiKey}`;
        const geminiRes = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: requestBody,
        });

        if (geminiRes.ok) {
          geminiData = await geminiRes.json();
          break;
        }

        const errBody = await geminiRes.text();
        lastErrorText = `Gemini moderation API failed (${geminiRes.status}) on ${modelName}: ${errBody}`;
        console.warn(lastErrorText);

        // Fail fast only on invalid key / bad request (400/401/403); fall back on 404/429/5xx
        const retryable =
          geminiRes.status === 404 ||
          geminiRes.status === 429 ||
          geminiRes.status >= 500;
        if (!retryable) {
          throw new Error(lastErrorText);
        }

        await new Promise((resolve) => setTimeout(resolve, 450));
      }

      if (!geminiData && pass === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
      }
    }

    if (!geminiData) {
      throw new Error(lastErrorText);
    }

    // If Gemini's native safety filter blocked the prompt/media outright, reject immediately
    const blockReason = geminiData?.promptFeedback?.blockReason;
    const finishReason = geminiData?.candidates?.[0]?.finishReason;
    if (blockReason || finishReason === "SAFETY" || finishReason === "PROHIBITED_CONTENT") {
      return {
        approved: false,
        category: "policy_violation",
        reason: "Content violated community safety standards.",
      };
    }

    const rawText = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Empty moderation decision returned by Gemini");
    }

    const cleanedJson = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    const parsed = JSON.parse(cleanedJson) as Partial<ModerationDecision>;
    return sanitizeDecision(parsed);
  } finally {
    if (uploadedGeminiFileName) {
      await deleteGeminiFile(geminiApiKey, uploadedGeminiFileName);
    }
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    // 1. Authenticate caller JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Missing Authorization header" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

    if (!supabaseUrl || !supabaseServiceKey) {
      return jsonResponse({ error: "Supabase service environment is not configured" }, 500);
    }

    const token = authHeader.replace(/^Bearer\s+/i, "");

    const authClient = createClient(supabaseUrl, supabaseAnonKey || supabaseServiceKey, {
      auth: { persistSession: false },
    });

    const { data: { user }, error: userError } = await authClient.auth.getUser(token);
    if (userError || !user) {
      return jsonResponse({ error: "Invalid or expired user session" }, 401);
    }

    // 2. Validate payload and branch on action
    const body = (await req.json().catch(() => ({}))) as Partial<ModerateRequest>;
    const action = body.action || "moderate";
    const targetId = String(body.targetId || "").trim();

    // 3. Service-role client for atomic ownership verification & moderation update
    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    });

    // 3a. Action: update-title (text-only AI safety check for photo/video captions)
    if (action === "update-title") {
      if (!UUID_REGEX.test(targetId)) {
        return jsonResponse({ error: "Invalid payload: UUID targetId is required" }, 400);
      }

      const cleanTitle = typeof body.newTitle === "string" ? body.newTitle.trim() : "";
      if (cleanTitle.length < MIN_CAPTION_LENGTH || cleanTitle.length > MAX_CAPTION_LENGTH) {
        return jsonResponse(
          {
            error: `Caption must be between ${MIN_CAPTION_LENGTH} and ${MAX_CAPTION_LENGTH} characters.`,
          },
          400
        );
      }

      const { data: row, error: fetchError } = await adminClient
        .from("memories")
        .select("id, user_id, type, title, moderation_status")
        .eq("id", targetId)
        .maybeSingle();

      if (fetchError || !row) {
        return jsonResponse({ error: "Memory not found" }, 404);
      }

      if (row.user_id !== user.id) {
        return jsonResponse({ error: "Forbidden: you can only edit your own memories" }, 403);
      }

      if (row.type !== "photo" && row.type !== "video") {
        return jsonResponse(
          { error: "Caption editing is only supported for photo and video memories" },
          400
        );
      }

      if (row.moderation_status === "rejected") {
        return jsonResponse({ error: "Rejected memories cannot be edited" }, 400);
      }

      if ((row.title || "").trim() === cleanTitle) {
        return jsonResponse({
          success: true,
          approved: true,
          unchanged: true,
          title: cleanTitle,
        });
      }

      // Text-only safety check (does not re-fetch or re-moderate already-checked R2 media)
      const decision = await evaluateWithGemini({
        targetType: "memory",
        textContent: `Title: ${cleanTitle}`,
      });

      if (!decision.approved) {
        return jsonResponse({
          success: false,
          approved: false,
          rejected: true,
          category: decision.category || "policy_violation",
          reason: decision.reason || "This caption does not meet community safety guidelines.",
        });
      }

      const { error: updateErr } = await adminClient
        .from("memories")
        .update({ title: cleanTitle })
        .eq("id", targetId)
        .eq("user_id", user.id);

      if (updateErr) {
        throw updateErr;
      }

      return jsonResponse({
        success: true,
        approved: true,
        rejected: false,
        title: cleanTitle,
      });
    }

    // 3b. Default action: initial single-pass content moderation
    const targetType = body.targetType as TargetType;

    if (!VALID_TARGET_TYPES.has(targetType) || !UUID_REGEX.test(targetId)) {
      return jsonResponse(
        { error: "Invalid payload: targetType ('memory'|'comment'|'wish') and UUID targetId are required" },
        400
      );
    }

    const tableName = getTableName(targetType);
    const { data: row, error: fetchError } = await adminClient
      .from(tableName)
      .select("*")
      .eq("id", targetId)
      .maybeSingle();

    if (fetchError || !row) {
      return jsonResponse({ error: "Target content not found" }, 404);
    }

    // Enforce ownership: only the content creator can trigger initial moderation
    if (row.user_id !== user.id) {
      return jsonResponse({ error: "Forbidden: you can only moderate your own pending content" }, 403);
    }

    // Single-pass guarantee: never re-run AI moderation on already moderated items
    if (row.moderation_status !== "pending") {
      return jsonResponse({
        alreadyModerated: true,
        status: row.moderation_status,
        approved: row.moderation_status === "approved",
        category: row.moderation_reason || (row.moderation_status === "approved" ? "safe" : "policy_violation"),
        reason: row.moderation_reason || "",
        r2Purged: false,
      });
    }

    // 4. Assemble content for single-pass multimodal evaluation
    let textContent = "";
    if (targetType === "memory") {
      const parts = [
        row.title ? `Title: ${row.title}` : "",
        row.letter_text ? `Letter Text: ${row.letter_text}` : "",
      ].filter(Boolean);
      textContent = parts.join("\n");
    } else {
      textContent = String(row.content || "");
    }

    const decision = await evaluateWithGemini({
      targetType,
      textContent,
      mediaUrl: targetType === "memory" ? row.media_url : null,
      memoryType: targetType === "memory" ? row.type : undefined,
    });

    const nowIso = new Date().toISOString();

    // 5. Handle decision atomically
    if (decision.approved) {
      const { error: updateErr } = await adminClient
        .from(tableName)
        .update({
          moderation_status: "approved",
          moderated_at: nowIso,
          moderation_reason: null,
        })
        .eq("id", targetId)
        .eq("moderation_status", "pending");

      if (updateErr) {
        throw updateErr;
      }

      return jsonResponse({
        status: "approved",
        approved: true,
        category: "safe",
        reason: "",
        r2Purged: false,
      });
    }

    // Rejected: purge rejected media from Cloudflare R2 immediately
    let r2Purged = false;
    if (targetType === "memory" && row.media_url) {
      r2Purged = await purgeFromR2(row.media_url);
    }

    const rejectionReason = decision.category || "policy_violation";
    const updatePayload: Record<string, unknown> = {
      moderation_status: "rejected",
      moderated_at: nowIso,
      moderation_reason: rejectionReason,
    };
    if (targetType === "memory" && r2Purged) {
      updatePayload.media_url = null;
    }

    const { error: rejectErr } = await adminClient
      .from(tableName)
      .update(updatePayload)
      .eq("id", targetId)
      .eq("moderation_status", "pending");

    if (rejectErr) {
      throw rejectErr;
    }

    return jsonResponse({
      status: "rejected",
      approved: false,
      category: rejectionReason,
      reason: decision.reason || "This content does not meet community safety guidelines.",
      r2Purged,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Internal Server Error";
    console.error("moderate-content error:", err);
    return jsonResponse({ error: errorMsg }, 500);
  }
});
