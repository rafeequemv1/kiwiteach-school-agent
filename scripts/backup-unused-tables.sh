#!/usr/bin/env bash
# Before migration 0092 drops them, save the rows of the unused tables as SQL
# (uploaded by the deploy workflow as a private artifact). Does nothing once
# the tables are gone or empty (platform_skills stays, emptied). Since migration
# 0094 the database has a virtual table (questions_fts), and D1 cannot export a
# database with one, so this must not call export when there is nothing to save.
# Run from apps/api with CLOUDFLARE_API_TOKEN set.
set -euo pipefail
out="${1:-table-backup}"
tables=(blog_posts prompt_versions question_quality_findings question_quality_checks app_errors
  platform_branding syllabus_entries syllabus_sets subjects kb_classes platform_skills)
list=$(printf "'%s'," "${tables[@]}")
found=$(pnpm exec wrangler d1 execute kiwiteach --remote --json \
  --command "select name from sqlite_master where type = 'table' and name in (${list%,})
    and (name <> 'platform_skills' or exists (select 1 from platform_skills))" |
  node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);if(!Array.isArray(j)){console.error("wrangler d1 execute failed: "+s);process.exit(1)}for(const r of j[0].results)console.log(r.name)})')
if [ -z "$found" ]; then
  echo "No unused tables left to back up."
  exit 0
fi
mkdir -p "$out"
for t in $found; do
  pnpm exec wrangler d1 export kiwiteach --remote --table "$t" --output "$out/$t.sql"
  echo "Saved $t ($(grep -c '^INSERT' "$out/$t.sql" || true) rows)"
done
