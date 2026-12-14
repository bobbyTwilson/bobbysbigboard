-- Free published prospect reports. The existing public view is intentionally
-- restricted to public-facing fields; do not grant access to the source table.
CREATE OR REPLACE VIEW public.site_prospects WITH (security_barrier=true) AS
SELECT g.player_key,p.name,g.position AS pos,g.class_year AS year,g.overall_grade AS grade,g.pro_comp AS comp,g.traits,
CASE WHEN g.scouting_published THEN NULLIF(g.scouting_overview,'') ELSE NULL::text END AS overview,
CASE WHEN g.scouting_published THEN NULLIF(g.scouting_strengths,'') ELSE NULL::text END AS strengths,
CASE WHEN g.scouting_published THEN NULLIF(g.scouting_concerns,'') ELSE NULL::text END AS concerns,
CASE WHEN g.scouting_published THEN NULLIF(g.nfl_projection,'') ELSE NULL::text END AS projection,
CASE WHEN g.scouting_published THEN NULLIF(g.development_plan,'') ELSE NULL::text END AS development_plan,
CASE WHEN g.scouting_published THEN NULLIF(g.comp_explanation,'') ELSE NULL::text END AS comp_explanation,
NULLIF(g.photo_url,'') AS photo_url,NULLIF(g.photo_credit,'') AS photo_credit,
g.scouting_published AND g.class_year>=2027 AND (NULLIF(btrim(g.scouting_strengths),'') IS NOT NULL OR NULLIF(btrim(g.scouting_concerns),'') IS NOT NULL OR NULLIF(btrim(g.nfl_projection),'') IS NOT NULL OR NULLIF(btrim(g.development_plan),'') IS NOT NULL OR NULLIF(btrim(g.comp_explanation),'') IS NOT NULL) AS notebook_available
FROM public.prospect_grades g JOIN public.players p USING(player_key);
