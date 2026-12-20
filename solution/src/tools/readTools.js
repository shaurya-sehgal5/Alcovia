
import { getData } from "../services/dataStore.js";
import { getAccessibleStudents, canAccessStudent } from "../services/accessControl.js";

function success(data) {
  return { ok: true, data };
}

function failure(code, message) {
  return { ok: false, error: { code, message } };
}
function normalizeProgressDate(date) {
  if (typeof date !== "string") return null;

  // Format: YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [year, month, day] = date.split("-").map(Number);

    const parsed = new Date(Date.UTC(year, month - 1, day));

    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 ||
      parsed.getUTCDate() !== day
    ) {
      return null;
    }

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  // Format: DD/MM/YYYY
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(date)) {
    const [day, month, year] = date.split("/").map(Number);

    const parsed = new Date(Date.UTC(year, month - 1, day));

    if (
      parsed.getUTCFullYear() !== year ||
      parsed.getUTCMonth() !== month - 1 ||
      parsed.getUTCDate() !== day
    ) {
      return null;
    }

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return null;
}
function hasOnlyKeys(args, allowed) {
  return Object.keys(args).every(key => allowed.includes(key));
}

export async function listStudents(callerId, role, args) {
  if (!hasOnlyKeys(args, ["name"])) {
    return failure("invalid_request", "Unsupported argument.");
  }

  let students = await getAccessibleStudents(callerId, role);

  if (args.name !== undefined) {
    if (typeof args.name !== "string" || !args.name.trim()) {
      return failure("invalid_request", "Name must be a non-empty string.");
    }

    const query = args.name.toLowerCase().trim();

    students = students.filter(s =>
      s.name.toLowerCase().includes(query)
    );
  }

  return success({
    students: students.map(s => ({
      student_id: s.student_id,
      name: s.name,
      grade: s.grade,
      coach_id: s.coach_id,
      status: s.status
    }))
  });
}

export async function getRoadmap(callerId, role, args) {
  if (
    !hasOnlyKeys(args, ["student_id"]) ||
    typeof args.student_id !== "string" ||
    !args.student_id.trim()
  ) {
    return failure("invalid_request", "A valid student_id is required.");
  }

  const allowed = await canAccessStudent(callerId, role, args.student_id);

  if (!allowed) {
    return failure("forbidden", "You are not allowed to access this student's roadmap.");
  }

  const roadmaps = await getData("roadmaps.json");
  const roadmap = roadmaps.find(r => r.student_id === args.student_id);

  if (!roadmap) {
    return failure("not_found", "No roadmap was found for this student.");
  }

  return success(roadmap);
}

export async function listSessions(callerId, role, args) {
  if (
    !hasOnlyKeys(args, ["student_id", "status"]) ||
    typeof args.student_id !== "string" ||
    !args.student_id.trim()
  ) {
    return failure("invalid_request", "A valid student_id is required.");
  }

  if (
    args.status !== undefined &&
    !["upcoming", "past"].includes(args.status)
  ) {
    return failure("invalid_request", "Status must be upcoming or past.");
  }

  const allowed = await canAccessStudent(callerId, role, args.student_id);

  if (!allowed) {
    return failure("forbidden", "You are not allowed to access this student's sessions.");
  }

  const [sessions, meta] = await Promise.all([
    getData("sessions.json"),
    getData("meta.json")
  ]);

  const now = new Date(meta.now);

  let result = sessions.filter(s => s.student_id === args.student_id);

  result = result.filter(s => {
    const isUpcoming =
      s.status === "scheduled" && new Date(s.start) >= now;

    if (args.status === "upcoming") return isUpcoming;
    if (args.status === "past") return !isUpcoming;

    return true;
  });

  result.sort((a, b) => new Date(a.start) - new Date(b.start));

  return success({
    sessions: result.map(s => ({
      session_id: s.session_id,
      student_id: s.student_id,
      type: s.type,
      mentor_name: s.mentor_name,
      start: s.start,
      duration_min: s.duration_min,
      status: s.status,
      summary: s.status === "completed"
        ? (s.summary_for_family || null)
        : null
    }))
  });
}

export async function getProgress(callerId, role, args) {
  if (
    !hasOnlyKeys(args, ["student_id", "from", "to"]) ||
    typeof args.student_id !== "string" ||
    !args.student_id.trim()
  ) {
    return failure("invalid_request", "A valid student_id is required.");
  }

  for (const key of ["from", "to"]) {
    if (
      args[key] !== undefined &&
      (typeof args[key] !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(args[key]) ||
        Number.isNaN(Date.parse(args[key])))
    ) {
      return failure("invalid_request", `${key} must be a valid YYYY-MM-DD date.`);
    }
  }

  if (args.from && args.to && args.from > args.to) {
    return failure("invalid_request", "The from date cannot be after the to date.");
  }

  const allowed = await canAccessStudent(callerId, role, args.student_id);

  if (!allowed) {
    return failure("forbidden", "You are not allowed to access this student's progress.");
  }

  const entries = await getData("progress_logs.json");

  const filtered = entries
    .filter(entry => entry.student_id.toUpperCase() === args.student_id.toUpperCase())
    .filter(entry => !args.from || entry.date >= args.from)
    .filter(entry => !args.to || entry.date <= args.to)
    .map(({ log_id, student_id, date, text }) => ({
      log_id,
      student_id,
      date,
      text
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return success({ entries: filtered });
}

export async function searchFaqs(callerId, role, args) {
  if (
    !hasOnlyKeys(args, ["query"]) ||
    typeof args.query !== "string" ||
    !args.query.trim()
  ) {
    return failure("invalid_request", "A non-empty query is required.");
  }

  const faqs = await getData("faqs.json");
  const query = args.query.toLowerCase().trim();

  const words = query.split(/\s+/);

  const results = faqs
    .filter(faq => faq.audience !== "internal" || role === "coach")
    .map(faq => {
      const text = `${faq.question} ${faq.answer}`.toLowerCase();
      const score = words.reduce(
        (total, word) => total + (text.includes(word) ? 1 : 0),
        0
      );

      return { faq, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) =>
      b.score - a.score ||
      b.faq.updated_at.localeCompare(a.faq.updated_at)
    )
    .slice(0, 10)
    .map(({ faq }) => ({
      faq_id: faq.faq_id,
      question: faq.question,
      answer: faq.answer,
      updated_at: faq.updated_at
    }));

  return success({ results });
}
