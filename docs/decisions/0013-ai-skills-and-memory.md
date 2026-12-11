# 0013 Skills and memory for the AI chat

## Context

In the old app, Settings had pages for skills, MCP servers and memory for the
AI chat. In the new build the Skills page still said "Coming soon". Teachers
asked the same things over and over, such as "use our lesson plan format" or
"I teach Class 9 CBSE".

## Decision

**Skills** (`ai_skills`, migration 0013)

- A skill is a name plus up to 4,000 characters of instructions.
- A teacher can keep up to 30 skills, enforced by a trigger.
- The Skills page offers four example skills the teacher can edit: lesson plan,
  worksheet, explain simply, CBSE question paper.
- The chat box has a skill picker. The chosen skill is saved on the chat
  (`ai_chats.skill_id`), and the chat keeps using it until the teacher changes
  it. Deleting a skill sets that column to null in its chats.
- If the skill named in a request is not the teacher's own, the API answers 404
  `skill_not_found`.

**Memory** (`ai_memories`)

- Memory notes are short facts, up to 300 characters each.
- A teacher can keep up to 30 notes, and all of them go into every chat's system
  prompt.
- Notes are added by hand on the Skills page. The assistant does not write
  memories itself: it cannot quietly store something wrong, and teachers can see
  exactly what it remembers.

**Who can see them.** Skills and notes belong to the teacher, not to a school
(guard rule `user: ['user_id']`), and follow them into every school. Nobody
else can read them, not even a school owner. Student accounts are refused with
403.

**Prompt.** The prompt version is now `chat-2`. Notes go in a `<memory>` block
and the skill in a `<skill>` block, each after the base rules. The skill's
instructions are followed unless they conflict with accuracy or the base rules.

## Not ported

MCP servers (connecting outside tools to the chat) are not ported. On Workers
they would mean calling servers that teachers configure from inside a school's
budget, which needs its own security review. They will be considered later if
teachers ask for them.
