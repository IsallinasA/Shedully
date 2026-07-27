import type { CourseWithStatus } from "~/domain/types";
import { getCourseStatusBadge } from "../schedule.utils";

export default function BlockedCourseCard({
  courseWithStatus,
}: {
  courseWithStatus: CourseWithStatus;
}) {
  const { course, status, blockReason } = courseWithStatus;
  const badge = getCourseStatusBadge(status);
  const fallbackReason =
    status === "blocked-sequence"
      ? "Bloqueada por secuencia curricular"
      : "Bloqueada por requisitos";

  return (
    <div className="card bg-base-100 border border-base-content/20 shadow-sm">
      <div className="card-body p-4 gap-2">
        <div className="flex justify-between items-start gap-2">
          <span className="font-mono text-xs text-base-content/50">
            {course.id}
          </span>
          <span className={`badge badge-sm shrink-0 ${badge.className}`}>
            {badge.label}
          </span>
        </div>
        <h3 className="font-semibold text-sm leading-snug text-base-content/70">
          {course.name}
        </h3>
        <p className="text-xs text-base-content/50">
          {course.credits}cr · Sem. {course.semester}
        </p>
        <p className="text-xs text-warning">{blockReason ?? fallbackReason}</p>
      </div>
    </div>
  );
}
