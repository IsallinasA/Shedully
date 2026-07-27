import { mockCareerAdmins } from "../mock/admins";
import { mockCourseGroups } from "../mock/groups";
import { mockPrograms } from "../mock/programs";
import { mockStudents } from "../mock/students";
import type { PersistentDataSnapshot } from "./store";

export function buildDefaultPersistentSeed(): PersistentDataSnapshot {
  return {
    students: structuredClone(mockStudents),
    careerAdmins: structuredClone(mockCareerAdmins),
    programs: structuredClone(mockPrograms),
    groups: structuredClone(mockCourseGroups),
    enrollments: [],
  };
}
