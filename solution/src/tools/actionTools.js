
import {
  getData,
  updateData,
  appendAction,
  readActions
} from "../services/dataStore.js";

import { canAccessStudent } from "../services/accessControl.js";

function success(data) {
  return { ok: true, data };
}

function failure(code, message) {
  return { ok: false, error: { code, message } };
}

function validText(value, maxLength = 2000) {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= maxLength
  );
}

function hasOnlyKeys(args, allowed) {
  return Object.keys(args).every(key => allowed.includes(key));
}

function hasExplicitTimezone(value) {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value);
}

function nextId(prefix, actions, field) {
  const highest = actions.reduce((max, action) => {
    const match = String(action[field] ?? "").match(
      new RegExp(`^${prefix}-(\\d+)$`)
    );

    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return `${prefix}-${String(highest + 1).padStart(4, "0")}`;
}

// RESCHEDULE SESSION
export async function rescheduleSession(callerId, role, args) {
  if (
    !hasOnlyKeys(args, ["session_id", "new_datetime"]) ||
    !validText(args.session_id, 50) ||
    !hasExplicitTimezone(args.new_datetime) ||
    Number.isNaN(Date.parse(args.new_datetime))
  ) {
    return failure(
      "invalid_request",
      "Provide session_id and new_datetime with an explicit timezone."
    );
  }

  const [sessions, meta, actions] = await Promise.all([
    getData("sessions.json"),
    getData("meta.json"),
    readActions()
  ]);

  const matches = sessions.filter(
    s => s.session_id === args.session_id
  );

  if (matches.length === 0) {
    return failure("not_found", "Session was not found.");
  }

  // Never guess when duplicate IDs exist.
  if (matches.length > 1) {
    return failure(
      "needs_clarification",
      "Multiple sessions have this ID. The session cannot be safely identified."
    );
  }

  const session = matches[0];

  const allowed = await canAccessStudent(
    callerId,
    role,
    session.student_id
  );

  if (!allowed) {
    return failure(
      "forbidden",
      "You are not allowed to reschedule this session."
    );
  }

  const now = new Date(meta.now);
  const originalStart = new Date(session.start);
  const newStart = new Date(args.new_datetime);

  if (session.status !== "scheduled") {
    return failure(
      "invalid_request",
      "Only scheduled sessions can be rescheduled."
    );
  }

  if (originalStart <= now) {
    return failure(
      "invalid_request",
      "A session that has already started or passed cannot be rescheduled."
    );
  }

  if (originalStart.getTime() - now.getTime() < 12 * 60 * 60 * 1000) {
    return failure(
      "invalid_request",
      "Rescheduling requires at least 12 hours' notice."
    );
  }

  if (newStart <= now) {
    return failure(
      "invalid_request",
      "The new session time must be in the future."
    );
  }

  // The program's winter break is December 30 through January 3.
  const istDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: meta.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(newStart);

  const [, month, day] = istDate.split("-").map(Number);

  if ((month === 12 && day >= 30) || (month === 1 && day <= 3)) {
    return failure(
      "invalid_request",
      "Sessions cannot be scheduled during the winter break."
    );
  }

  // Enforce the latest published rescheduling limit:
  // maximum three reschedules per student per calendar month.
  const currentMonth = meta.now.slice(0, 7);

  const monthlyReschedules = actions.filter(action =>
    action.action_type === "reschedule_session" &&
    action.student_id === session.student_id &&
    String(action.logged_at ?? "").slice(0, 7) === currentMonth
  );

  if (monthlyReschedules.length >= 3) {
    return failure(
      "invalid_request",
      "This student has already used the monthly rescheduling limit."
    );
  }

  // Avoid double-booking the same mentor.
  const conflict = sessions.some(other =>
    other.session_id !== session.session_id &&
    other.mentor_id === session.mentor_id &&
    other.status === "scheduled" &&
    new Date(other.start).getTime() === newStart.getTime()
  );

  if (conflict) {
    return failure(
      "invalid_request",
      "The mentor already has a scheduled session at that time."
    );
  }

  const updatedSessions = sessions.map(s =>
    s.session_id === session.session_id
      ? { ...s, start: args.new_datetime }
      : s
  );

  await updateData("sessions.json", updatedSessions);

  await appendAction({
    action_type: "reschedule_session",
    session_id: session.session_id,
    student_id: session.student_id,
    caller_id: callerId,
    role,
    old_datetime: session.start,
    new_datetime: args.new_datetime,
    logged_at: meta.now
  });

  return success({
    session: {
      session_id: session.session_id,
      student_id: session.student_id,
      type: session.type,
      mentor_name: session.mentor_name,
      start: args.new_datetime,
      duration_min: session.duration_min,
      status: session.status,
      summary: null
    }
  });
}

// ESCALATE TO COACH
export async function escalateToCoach(callerId, role, args) {
  if (
    !hasOnlyKeys(args, ["student_id", "reason", "summary"]) ||
    !validText(args.student_id, 50) ||
    !validText(args.reason, 100) ||
    !validText(args.summary, 2000)
  ) {
    return failure(
      "invalid_request",
      "Provide student_id, reason, and summary."
    );
  }

  const allowed = await canAccessStudent(
    callerId,
    role,
    args.student_id
  );

  if (!allowed) {
    return failure(
      "forbidden",
      "You are not allowed to escalate concerns for this student."
    );
  }

  const students = await getData("students.json");
  const student = students.find(
    s => s.student_id === args.student_id
  );

  if (!student) {
    return failure("not_found", "Student was not found.");
  }

  const actions = await readActions();
  const taskId = nextId("T", actions, "task_id");
  const meta = await getData("meta.json");

  const task = {
    task_id: taskId,
    student_id: student.student_id,
    coach_id: student.coach_id,
    reason: args.reason.trim()
  };

  await appendAction({
    action_type: "escalate_to_coach",
    ...task,
    summary: args.summary.trim(),
    caller_id: callerId,
    role,
    logged_at: meta.now
  });

  return success({ task });
}

// LOG FEEDBACK
export async function logFeedback(callerId, role, args) {
  if (
    !hasOnlyKeys(args, ["student_id", "text"]) ||
    !validText(args.student_id, 50) ||
    !validText(args.text, 2000)
  ) {
    return failure(
      "invalid_request",
      "Provide student_id and non-empty feedback text."
    );
  }

  const allowed = await canAccessStudent(
    callerId,
    role,
    args.student_id
  );

  if (!allowed) {
    return failure(
      "forbidden",
      "You are not allowed to submit feedback for this student."
    );
  }

  const students = await getData("students.json");
  const student = students.find(
    s => s.student_id === args.student_id
  );

  if (!student) {
    return failure("not_found", "Student was not found.");
  }

  const actions = await readActions();
  const feedbackId = nextId("FB", actions, "feedback_id");
  const meta = await getData("meta.json");

  const feedback = {
    feedback_id: feedbackId,
    student_id: student.student_id
  };

  await appendAction({
    action_type: "log_feedback",
    ...feedback,
    text: args.text.trim(),
    caller_id: callerId,
    role,
    logged_at: meta.now
  });

  return success({ feedback });
}
