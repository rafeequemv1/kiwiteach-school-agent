-- A platform-wide monthly ceiling on AI spend (migration 0014). Each school
-- has its own allowance (ai_budgets), but anyone can create schools, so the
-- total is capped too: every reservation books against its school's row in
-- ai_spend and this month's row here, both or neither (packages/db/src/ai-budget.ts).
-- Amounts are micro-dollars. `hold` names the latest reservation, so the same
-- batch can tell that this row was the one that accepted it.
create table ai_platform_spend (
  month text primary key check (month glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]'),
  spent_micros integer not null default 0 check (spent_micros >= 0),
  reserved_micros integer not null default 0 check (reserved_micros >= 0),
  hold text check (hold is null or length(hold) = 36)
) strict, without rowid;

-- The daily question limit counts a teacher's questions in ai_usage, which is
-- kept when chats are deleted.
create index ai_usage_user_created on ai_usage (user_id, created_at);
