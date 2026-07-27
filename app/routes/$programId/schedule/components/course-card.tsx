import { useState } from "react";
import { useFetcher } from "react-router";
import { detectConflicts } from "~/domain/engine/schedule-optimizer";
import type { CourseGroup, CourseWithStatus } from "~/domain/types";
import { formatSlots, getCourseStatusBadge } from "../schedule.utils";

export default function CourseCard({
  courseWithStatus,
  groups,
  selectedGroupId,
  pickedGroups,
}: {
  courseWithStatus: CourseWithStatus;
  groups: CourseGroup[];
  selectedGroupId: string | undefined;
  pickedGroups: CourseGroup[];
}) {
  const { course, status } = courseWithStatus;
  const fetcher = useFetcher();
  const isInSchedule = selectedGroupId !== undefined;
  const [draftGroupId, setDraftGroupId] = useState("");

  const draftGroup = groups.find((candidate) => candidate.id === draftGroupId);
  const pickedWithoutThis = pickedGroups.filter(
    (group) => group.courseId !== course.id,
  );
  const hasConflict = draftGroup
    ? detectConflicts([...pickedWithoutThis, draftGroup]).length > 0
    : false;
  const canAdd = draftGroupId !== "" && !hasConflict;

  const badge = getCourseStatusBadge(status);

  return (
    <div
      className={`card bg-base-100 border ${
        isInSchedule
          ? "border-primary bg-primary/10 shadow-sm"
          : hasConflict && draftGroupId
            ? "border-error/60"
            : status === "pending-retry"
              ? "border-error/40"
              : "border-base-content/25"
      }`}
    >
      <div className="card-body p-4 gap-2">
        <div className="flex justify-between items-start gap-2">
          <span className="font-mono text-xs text-base-content/60">
            {course.id}
          </span>
          <span className={`badge badge-sm shrink-0 ${badge.className}`}>
            {badge.label}
          </span>
        </div>
        <h3 className="font-semibold text-sm leading-snug">{course.name}</h3>
        <p className="text-xs text-base-content/70">
          {course.credits}cr · Sem. {course.semester}
        </p>

        {isInSchedule ? (
          <div className="btn btn-sm btn-primary btn-outline w-full mt-1 pointer-events-none">
            En horario
          </div>
        ) : (
          <>
            <select
              value={draftGroupId}
              onChange={(event) => setDraftGroupId(event.target.value)}
              className="select select-sm w-full border border-base-content/30 bg-base-100"
              disabled={groups.length === 0}
            >
              <option value="" disabled>
                {groups.length === 0
                  ? "Sin grupos disponibles"
                  : "— Seleccionar grupo —"}
              </option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.id.replace(`GRP-${course.id}-`, "Grupo ")} ·{" "}
                  {formatSlots(group.slots)}
                </option>
              ))}
            </select>
            {hasConflict && draftGroupId && (
              <p className="text-xs text-error">⚡ Conflicto de horario</p>
            )}
            <fetcher.Form method="post">
              <input type="hidden" name="intent" value="pick-group" />
              <input type="hidden" name="courseId" value={course.id} />
              <input type="hidden" name="groupId" value={draftGroupId} />
              <button
                type="submit"
                disabled={!canAdd || fetcher.state !== "idle"}
                className={`btn btn-sm w-full ${canAdd ? "btn-success" : ""}`}
              >
                + Agregar
              </button>
            </fetcher.Form>
          </>
        )}
      </div>
    </div>
  );
}
