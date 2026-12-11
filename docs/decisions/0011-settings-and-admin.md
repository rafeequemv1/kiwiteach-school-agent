# 0011 Settings and platform admin

## Context

The old app had two large areas: Settings (branding, database, institutes,
profile, schools, users, MCP, memory, skills) and a platform Admin console of
about 30 pages. Many of them managed Supabase or Vercel, which the new build
does not use. Two needs were blocking day-to-day use: schools could not add
teachers or manage their members, and KiwiTeach could not grant question banks
or AI allowances without SQL.

## Decision

**Settings** (`/app/settings`) is for everyone:

- **Profile.** Change your display name. Sign out of every other device
  (deletes your other sessions; this browser stays signed in).
- **My schools.** See your role in each school, and leave a school. The owner
  cannot leave their own school.
- **Join as a teacher.** Teacher accounts type a school's **staff code** (the
  same 10-character format as exam and class codes) and join as a teacher.
  Members keep their role. Student accounts are refused (`teachers_only`). The
  code box in Online Tests says what a staff code is but does not join with it.

For owners and admins it also has **Manage a school**:

- **Rename** (owner only).
- **Staff code.** Make, replace (the old code stops working) or turn off.
  `schools.staff_code` is a guard `secret`, so anyone can find a school by its
  whole code, but never by part of it.
- **Members.** Change roles and remove people. Nobody changes the owner, and
  only the owner makes, changes or removes admins. To remove yourself, you
  leave the school.
- **AI use this month.** The school's limit, what has been spent and held, and
  each teacher's questions and cost (`audit.read`).

Every change is written to `audit_log`.

**Admin** (`/app/admin`) is now only for KiwiTeach **operators** (platform
role); before, it was shown to school admins. School management moved into
Settings.

- **Schools.** Search, member count, AI limit and spend this month. Set the
  monthly AI limit (at most US$1,000). Replace the set of question banks
  granted to the school. Catalog banks reach every school and need no grant.
- **Staff roles.** Find people by email or name and set reviewer/operator.
  Operators cannot remove their own operator role, so the last operator cannot
  lock everyone out by mistake.
- Review approvals and reviewer pay stay in Question Bank, linked from here.

**Guard rules.** Operators may now read memberships and AI spend, write
`ai_budgets`, `question_bank_grants` and `platform_roles`, and add
`audit_log` rows, so a school can see when KiwiTeach changed its allowance or
banks. Schools still cannot grant themselves banks or raise their own budget.

## Not yet

Branding, institutes, email invitations, suspending members, school deletion,
MCP/memory/skills, and the rest of the old admin console.
