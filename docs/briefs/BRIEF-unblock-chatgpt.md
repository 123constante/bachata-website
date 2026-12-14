# BRIEF: let ChatGPT open our pages when a person asks it to

Size: 2 files, 20 lines
Design: none (db/docs/ci)
Owner approved 2026-12-14 ("Build this: Pro"). No screen change. Branch: claude/unblock-chatgpt. One PR, bot-authored.
Never run `gh api`. Read this brief with: git fetch origin brief/unblock-chatgpt && git show FETCH_HEAD:docs/briefs/BRIEF-unblock-chatgpt.md

## Why
Event subdomains answer 403 to the ChatGPT-User user agent: the Vercel managed `ai_bots` rule denies it.
ChatGPT-User is a fetch a person asked for, not training.

## Change (only these 2 files; pattern: commits 6c1125d6f and 15d254b9d)
1. `public/robots.txt`: delete the whole `ChatGPT-User` group. Rewrite the header comment paragraph about AI bots:
   AI search bots (OAI-SearchBot, PerplexityBot; 2026-12-03) and user-requested ChatGPT fetches (ChatGPT-User;
   2026-12-14, owner click) are allowed; AI TRAINING bots stay blocked. Keep the Vercel meter sentence.
   Every other group stays byte-for-byte.
2. `vercel-firewall.json`, rule id `rule_bypass_ai_search_bots_95fozn` (do not change the id or the other rule):
   - add a third conditionGroup: user_agent / sub / "ChatGPT-User"
   - name: "Bypass AI search and user fetches"
   - description (if a length limit applies in the scripts or Vercel, shorten but keep the last sentence's meaning):
     "OAI-SearchBot, PerplexityBot (search) and ChatGPT-User (a person asked). ai_bots would deny them. Training
     bots stay denied. UA is spoofable and bypass skips later rules: revisit before bot_protection blocks."
   Keep the file's existing formatting.

Do NOT add ClaudeBot, anthropic-ai, GPTBot, CCBot or Bytespider. Do not touch managedRules, crs or scripts.

## Checks
- Vercel limits custom rule descriptions (believed 256 characters): the text above must fit.
- Run the firewall self-tests if the scripts have them, and `npm run test:unit`, `npm run lint`.
- Do NOT apply anything live and do not call the Vercel API. The "Firewall Drift Check" workflow is EXPECTED to be
  red on this branch until the orchestrator applies the file; do not try to fix it.
- PR body: from the repo template. Under a heading "Firewall dry run" write: "Orchestrator adds before merge."
  Under "Not verified": real ChatGPT requests from OpenAI addresses.
