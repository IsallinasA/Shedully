import type { CourseGroup } from "~/domain/types";
import { isActionableCourse } from "../schedule.utils";
import type { ScheduleLineGroup } from "../schedule.utils";
import CourseCard from "./course-card";
import BlockedCourseCard from "./block-course-card";

export default function CurriculumLineBlock({
  lineGroup,
  groupsByCourseId,
  selectedGroupIds,
  pickedGroups,
  hideHeader = false,
}: {
  lineGroup: ScheduleLineGroup;
  groupsByCourseId: Record<string, CourseGroup[]>;
  selectedGroupIds: Record<string, string>;
  pickedGroups: CourseGroup[];
  hideHeader?: boolean;
}) {
  const actionableCourses = lineGroup.courses.filter(isActionableCourse);
  const blockedCourses = lineGroup.courses.filter(
    (course) => !isActionableCourse(course),
  );

  return (
    <article className="space-y-3 rounded-2xl border border-base-content/10 bg-base-100 p-4 shadow-sm">
      {!hideHeader && (
        <header className="space-y-1">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <div className="min-w-0">
              <h3 className="font-semibold text-sm md:text-base">
                {lineGroup.line.title}
              </h3>
              <p className="text-xs text-base-content/60">
                {lineGroup.line.description}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="badge badge-sm badge-success badge-soft">
                {lineGroup.availableCount} disponibles
              </span>
              {lineGroup.blockedCount > 0 && (
                <span className="badge badge-sm badge-warning badge-soft">
                  {lineGroup.blockedCount} bloqueadas
                </span>
              )}
            </div>
          </div>
        </header>
      )}

      {actionableCourses.length > 0 ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {actionableCourses.map((courseWithStatus) => (
            <CourseCard
              key={courseWithStatus.course.id}
              courseWithStatus={courseWithStatus}
              groups={groupsByCourseId[courseWithStatus.course.id] ?? []}
              selectedGroupId={selectedGroupIds[courseWithStatus.course.id]}
              pickedGroups={pickedGroups}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-base-content/60">
          No hay cursos disponibles en esta línea para tu semestre actual.
        </p>
      )}

      {blockedCourses.length > 0 && (
        <details className="collapse collapse-arrow border border-base-content/10 bg-base-200/40">
          <summary className="collapse-title flex items-center justify-between gap-3 text-sm font-semibold">
            <span>Ver cursos bloqueados por requisitos</span>
            <span className="badge badge-sm badge-warning badge-soft">
              {blockedCourses.length}
            </span>
          </summary>
          <div className="collapse-content space-y-3">
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 pt-1">
              {blockedCourses.map((courseWithStatus) => (
                <BlockedCourseCard
                  key={courseWithStatus.course.id}
                  courseWithStatus={courseWithStatus}
                />
              ))}
            </div>
          </div>
        </details>
      )}
    </article>
  );
}
