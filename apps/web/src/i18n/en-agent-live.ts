/** The AI chat's live steps and follow-ups (steps with counts, MCP results). Spread into en.ts. */
export const enAgentLive = {
  'agentStep.create_class_test': 'Picking {count} questions',
  'agentStep.edit_class_test': 'Adding {count} questions',
  'agentStep.add_students': 'Adding {count} students',
  'agent.mcp.continue': 'Summarise what {tool} sent back.',
} as const;
