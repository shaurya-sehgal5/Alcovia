
import { getData } from "./dataStore.js";

export async function getAccessibleStudents(callerId, role) {
  const students = await getData("students.json");

  if (role === "teen") {
    return students.filter(s => s.student_id === callerId);
  }

  if (role === "parent") {
    const parents = await getData("parents.json");
    const parent = parents.find(p => p.parent_id === callerId);

    if (!parent) return [];

    return students.filter(s =>
      parent.student_ids.includes(s.student_id)
    );
  }

  if (role === "coach") {
    const coaches = await getData("coaches.json");
    const coach = coaches.find(c => c.coach_id === callerId);

    if (!coach) return [];

    return students.filter(s =>
      coach.student_ids.includes(s.student_id)
    );
  }

  return [];
}

export async function canAccessStudent(callerId, role, studentId) {
  const accessible = await getAccessibleStudents(callerId, role);

  return accessible.some(s => s.student_id === studentId);
}
