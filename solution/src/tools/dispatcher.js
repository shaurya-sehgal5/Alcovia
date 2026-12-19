
import { toolRegistry } from "./registry.js";

import {
  listStudents,
  getRoadmap,
  listSessions,
  getProgress,
  searchFaqs
} from "./readTools.js";

import {
  rescheduleSession,
  escalateToCoach,
  logFeedback
} from "./actionTools.js";

const handlers = {
  list_students: listStudents,
  get_roadmap: getRoadmap,
  list_sessions: listSessions,
  get_progress: getProgress,
  search_faqs: searchFaqs,
  reschedule_session: rescheduleSession,
  escalate_to_coach: escalateToCoach,
  log_feedback: logFeedback
};

export async function dispatchTool({ toolName, callerId, role, args }) {
  if (!toolRegistry[toolName]) {
    return {
      ok: false,
      error: {
        code: "not_found",
        message: `Unknown tool: ${toolName}`
      }
    };
  }

  if (
    typeof callerId !== "string" ||
    !callerId.trim() ||
    !["teen", "parent", "coach"].includes(role) ||
    !args ||
    typeof args !== "object" ||
    Array.isArray(args)
  ) {
    return {
      ok: false,
      error: {
        code: "invalid_request",
        message: "Provide a valid caller_id, role, and args object."
      }
    };
  }

  return handlers[toolName](callerId, role, args);
}
