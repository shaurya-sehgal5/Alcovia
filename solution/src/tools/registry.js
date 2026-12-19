
const objectSchema = {
  type: "object",
  properties: {},
  additionalProperties: true
};

export const toolRegistry = {
  list_students: {
    description: "List students the caller is authorized to view. Apply role-based access restrictions.",
    parameters: objectSchema
  },
  get_roadmap: {
    description: "Retrieve a student's learning roadmap, goals, milestones, and their statuses.",
    parameters: objectSchema
  },
  list_sessions: {
    description: "List sessions the caller is authorized to view, with relevant scheduling details.",
    parameters: objectSchema
  },
  get_progress: {
    description: "Retrieve a student's progress history and learning progress information.",
    parameters: objectSchema
  },
  search_faqs: {
    description: "Search the FAQ knowledge base and return relevant answers. Do not expose internal-only FAQs to unauthorized callers.",
    parameters: objectSchema
  },
  reschedule_session: {
    description: "Reschedule an eligible session after checking permissions, availability, and scheduling rules. Ask for clarification when required.",
    parameters: objectSchema
  },
  escalate_to_coach: {
    description: "Escalate a student's concern to their assigned coach, subject to caller permissions.",
    parameters: objectSchema
  },
  log_feedback: {
    description: "Record feedback from an authorized caller and preserve it in the application state or action log.",
    parameters: objectSchema
  }
};

export function getToolDefinitions() {
  return Object.entries(toolRegistry).map(([name, definition]) => ({
    name,
    description: definition.description,
    parameters: definition.parameters
  }));
}
