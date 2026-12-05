import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const TokenInput = z.object({ token: z.string().min(8).max(120) });

/**
 * Publik, tokenskyddad läsning av en delad rapport.
 * Endast rapporter med is_shared = true kan hämtas, och bara med rätt token.
 * Inga personuppgifter returneras.
 */
export const getSharedReport = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => TokenInput.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: report } = await supabaseAdmin
      .from("reports")
      .select("id, title, summary, created_at, org_id, brand_id, run_id, is_shared")
      .eq("share_token", data.token)
      .eq("is_shared", true)
      .maybeSingle();

    if (!report) return { found: false as const };

    const { data: brand } = await supabaseAdmin
      .from("brands")
      .select("name, domain, country, language, description, is_demo")
      .eq("id", report.brand_id)
      .eq("org_id", report.org_id)
      .single();

    if (!brand) return { found: false as const };

    const { data: run } = report.run_id
      ? await supabaseAdmin
          .from("audit_runs")
          .select(
            "id, label, model_label, provider, search_mode, mode, status, started_at, completed_at, total_prompts, metrics",
          )
          .eq("id", report.run_id)
          .eq("org_id", report.org_id)
          .eq("brand_id", report.brand_id)
          .single()
      : { data: null };

    if (report.run_id && !run) return { found: false as const };

    const { data: results } = report.run_id
      ? await supabaseAdmin
          .from("audit_results")
          .select(
            "id, prompt_text, intent, classification, classification_reason, competitor_mentions",
          )
          .eq("run_id", report.run_id)
          .eq("org_id", report.org_id)
          .order("classification", { ascending: true })
      : { data: [] };

    const { data: actions } = await supabaseAdmin
      .from("actions")
      .select("id, title, category, rationale, priority, status")
      .eq("brand_id", report.brand_id)
      .eq("org_id", report.org_id)
      .order("priority", { ascending: true })
      .limit(12);

    const citations = results?.length
      ? (
          await supabaseAdmin
            .from("citations")
            .select("id, url, domain, is_brand_domain, result_id")
            .eq("org_id", report.org_id)
            .in(
              "result_id",
              (results ?? []).map((r) => r.id),
            )
        ).data
      : [];

    return {
      found: true as const,
      report: {
        id: report.id,
        title: report.title,
        summary: report.summary,
        created_at: report.created_at,
      },
      brand,
      run,
      results: results ?? [],
      actions: actions ?? [],
      citations: citations ?? [],
    };
  });
