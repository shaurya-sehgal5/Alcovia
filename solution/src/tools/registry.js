
const stringField = {
  type: "string"
};

const studentId = {
  type: "string",
  description: "The student's ID."
};

const toolRegistry = {
  list_students: {
    description:
      "List students the caller is authorized to view. Optionally filter by student name.",
    parameters: {
      type: "object",
      properties: {
        name: {
          ...stringField,
          description: "Optional student name to search for."
        }
      },
      additionalProperties: false
    }
  },

  get_roadmap: {
    description:
      "Retrieve the roadmap, goals, milestones, and statuses for an authorized student.",
    parameters: {
      type: "object",
      properties: {
        student_id: studentId
      },
      required: ["student_id"],
      additionalProperties: false
    }
  },

  list_sessions: {
    description:
      "List an authorized student's sessions. Optionally filter by upcoming or past status.",
    parameters: {
      type: "object",
      properties: {
        student_id: studentId,
        status: {
          type: "string",
          enum: ["upcoming", "past"],
          description: "Optional session filter."
        }
      },
      required: ["student_id"],
      additionalProperties: false
    }
  },

  get_progress: {
    description:
      "Retrieve an authorized student's progress logs. Date filters are optional and inclusive.",
    parameters: {
      type: "object",
      properties: {
        student_id: studentId,
        from: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Optional start date (YYYY-MM-DD)."
        },
        to: {
          type: "string",
          pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          description: "Optional end date (YYYY-MM-DD)."
        }
      },
      required: ["student_id"],
      additionalProperties: false
    }
  },

  search_faqs: {
    description:
      "Search FAQs and return relevant answers. Internal-only FAQs are restricted to coaches.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          minLength: 1,
          description: "The question or topic to search for."
        }
      },
      required: ["query"],
      additionalProperties: false
    }
  },

  reschedule_session: {
    description:
      "Reschedule an eligible session after checking caller permissions, notice period, scheduling limits, and mentor availability.",
    parameters: {
      type: "object",
      properties: {
        session_id: {
          type: "string",
          description: "The session ID to reschedule."
        },
        new_datetime: {
          type: "string",
          format: "date-time",
          description: "New session start time in ISO 8601 format with an explicit timezone."
        }
      },
      required: ["session_id", "new_datetime"],
      additionalProperties: false
    }
  },

  escalate_to_coach: {
    description:
      "Create an escalation task for the student's assigned coach.",
    parameters: {
      type: "object",
      properties: {
        student_id: studentId,
        reason: {
          type: "string",
          description: "The escalation reason."
        },
        summary: {
          type: "string",
          description: "A concise summary of the issue."
        }
      },
      required: ["student_id", "reason", "summary"],
      additionalProperties: false
    }
  },

  log_feedback: {
    description:
      "Record feedback submitted by an authorized student.",
    parameters: {
      type: "object",
      properties: {
        student_id: studentId,
        text: {
          type: "string",
          minLength: 1,
          description: "The feedback text."
        }
      },
      required: ["student_id", "text"],
      additionalProperties: false
    }
  }
};

export { toolRegistry };

export function getToolDefinitions() {
  return Object.entries(toolRegistry).map(([name, definition]) => ({
    name,
    description: definition.description,
    parameters: definition.parameters
  }));
}
