import type { HistorySemester } from "~/domain/types";

export default function SemesterBlock({ sem }: { sem: HistorySemester }) {
  const gradedCourses = sem.courses.filter(
    (entry) => typeof entry.finalGrade === "number",
  );
  const semesterMeanGrade =
    gradedCourses.length > 0
      ? (
          gradedCourses.reduce(
            (sum, entry) => sum + (entry.finalGrade ?? 0),
            0,
          ) / gradedCourses.length
        ).toFixed(1)
      : "-";

  return (
    <details className="collapse collapse-arrow border border-base-content/10 bg-base-100">
      <summary className="collapse-title flex items-center gap-3 flex-wrap pr-12 py-3">
        <span className="font-semibold text-sm">
          Semestre {sem.semesterNumber}
        </span>
        <span className="badge badge-sm badge-neutral">
          Promedio: {semesterMeanGrade}
        </span>
        <span className="text-xs text-base-content/60">
          {sem.approvedCredits}/{sem.targetCredits} cr aprobados
        </span>
        {sem.failedCourses > 0 && (
          <span className="badge badge-sm badge-error">
            {sem.failedCourses} no aprobado{sem.failedCourses > 1 ? "s" : ""}
          </span>
        )}
      </summary>
      <div className="collapse-content space-y-1 pt-0 pb-3">
        {sem.courses.map(({ course, status, finalGrade }) => (
          <div
            key={course.id}
            className="bg-base-100 border border-base-content/10 rounded-lg px-3 py-2"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <span className="text-sm font-medium leading-tight">
                  {course.name}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-sm badge-neutral">
                  {course.credits} cr
                </span>
                <span className="badge badge-sm badge-info badge-soft">
                  Nota{" "}
                  {typeof finalGrade === "number" ? finalGrade.toFixed(1) : "—"}
                </span>
                {status === "approved" ? (
                  <span className="badge badge-sm badge-success badge-soft">
                    Aprobado
                  </span>
                ) : (
                  <span className="badge badge-sm badge-error badge-soft">
                    No aprobado
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
