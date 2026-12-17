# Screen check fixes b, round 2 (dt_fc0bd27f8c84)

Done: AuthEmailFirst tests updated (429 keeps "Send my code" live; wrong-code keeps "Sign me in" live, no hint line, refused code not resent). MagicLinkConfirmation poster path: refused code no longer disables the button. Exception added for the fake "4 tries left" text.
Screen check (auth cases): all 7 in-scope cases match; Bad-link and Signed-out not in this batch (not checked).
Checks: vitest src/pages src/components 147 files pass; mojibake clean; tsc run on this branch: 0 errors.
Not verified: knip output is config hints only; no PR body edit (gh unavailable by rule); no prod data walk (no DB change).
