# 0012 School extras: invitations, suspension, branding, deleting a school, mock tests in the app

## Context

Decision 0011 shipped the settings and admin pages that blocked daily use. What
was still missing: inviting people by email, suspending a member without
removing them, a school logo and colour, deleting a school, an activity log, an
overview for operators, and publishing mock tests without SQL. Students also had
no way to take the public mock tests inside `/app`.

## Decision

**Invitations** (`school_invites`, migration 0012)

- An owner or admin invites someone by email as a teacher or student. Only the
  owner can invite an admin.
- An invitation lasts 14 days. Inviting the same address again replaces the old
  one. A school can have at most 500 open invitations, enforced by a trigger.
- The email carries no token, only a link to `/app/settings`. The invited person
  signs in with that address and accepts there. Invitations are matched on the
  verified session email: `email` is a guard `secret`, and routes always use
  `c.var.user.email`, never an email from the request.
- If sending the email fails, the invitation is still saved, and the API answers
  `emailed: false`.
- The inviter's name is saved with the invitation, because the invited person
  cannot read profiles in a school they have not joined yet.

**Suspension.** Owners and admins can suspend or restore a member, but not
themselves. A suspended member keeps their row, but `inSchool` needs an active
membership, so the school disappears for them until they are restored.

**Branding**

- `schools.brand_color` must be `#rrggbb`.
- The logo goes in R2 at `school-logos/<school>/<random>`. It must be PNG, JPEG
  or WebP, under 512 KB. It is uploaded with `PUT` as raw bytes.
- `GET` serves the logo to members only, with a private cache. The last part of
  the key is the version in `logoVersion`, so a new logo has a new URL.
- The sidebar shows the logo, or the school colour.

**Deleting a school.** Only the owner can delete a school, and they must type its
web address. Every table that refers to `schools` uses `on delete cascade`,
which a test checks. The R2 logo is deleted after the response is sent.

**Activity log.** The existing `audit_log` rows are shown to owners and admins,
50 at a time, with display names only (no emails).

**Operator admin.** Two new tabs:

- Overview: total people, teachers, students, schools, sign-ups in the last 7
  days, mock tests taken in the last 7 days, and AI spend this month.
- Mock tests: publish or unpublish a test, and set it free or premium. For this,
  `b2c_mock_tests` gets `platformWrite: ['operator']`. _(Removed in December
  2026, decision 0026; the guard rule is unchanged.)_

**Mock tests in the app** (`/app/mock-tests`)

- Only tests that are both published and free are listed.
- The paper is sent without answers or explanations.
- Answers are saved in the browser while the student works, then submitted once.
- The server marks the paper and stores it in `b2c_mock_test_reports`, the same
  table the public pages use.
- The review page shows each question with the student's choice, the correct
  answer and the explanation.

## Not ported

The rest of the old admin console (about 30 pages) is not ported. Most of those
pages managed Supabase, Vercel or one-off data fixes. Further pages will be
added when there is a concrete need.
