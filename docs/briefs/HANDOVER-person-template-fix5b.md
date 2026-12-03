# Handover: person-template-fix5b
Done: role tab hrefs use the opened slug (`slug` on PersonTemplateInput, rolePagePath), fall back to id; Team tab unchanged; 3 profile pages pass resolved.slug; table tests (red first on unfixed model).
tsc: 0 errors in branch files. vitest person-page + pages: 2153 pass.
Not verified: 390x844 browser walk (flag personTemplate OFF; no prod preview in this sandbox); PR not opened (gh pr unavailable here); no Supabase shape survey (no data change).
