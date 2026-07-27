import { useFetcher } from "react-router";
import type { Course, CourseGroup } from "~/domain/types";
import { formatSlots } from "../schedule.utils";

export default function SuggestionRow({
  course,
  group,
  groups,
  isConflicting,
  isExpanded,
  conflictingGroupIds,
  onToggle,
}: {
  course: Course;
  group: CourseGroup | undefined;
  groups: CourseGroup[];
  isConflicting: boolean;
  isExpanded: boolean;
  conflictingGroupIds: Set<string>;
  onToggle: () => void;
}) {
  const swapFetcher = useFetcher();
  const removeFetcher = useFetcher();

  return (
    <div
      className={`rounded-lg border ${
        isExpanded
          ? "border-primary bg-primary/5"
          : isConflicting
            ? "border-error/50"
            : "border-base-content/20"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between gap-2 p-2.5 text-left"
      >
        <div className="min-w-0">
          <p
            className={`text-xs font-semibold truncate ${isConflicting ? "text-error" : ""}`}
          >
            {isConflicting && "⚡ "}
            {course.name}
          </p>
          <p className="text-xs text-base-content/50">
            {group ? formatSlots(group.slots) : "Sin grupo asignado"}
          </p>
        </div>
        <span className="text-base-content/30 shrink-0">⇄</span>
      </button>

      {isExpanded && (
        <div className="px-2.5 pb-2.5 space-y-2 border-t border-base-content/10 pt-2">
          <div>
            <p className="text-xs text-base-content/40 uppercase mb-1.5">
              Cambiar grupo
            </p>
            <div className="flex flex-wrap gap-1.5">
              {groups.map((candidate) => {
                const hasConflict = conflictingGroupIds.has(candidate.id);
                const isActive = candidate.id === group?.id;
                return (
                  <swapFetcher.Form key={candidate.id} method="post">
                    <input type="hidden" name="intent" value="pick-group" />
                    <input type="hidden" name="courseId" value={course.id} />
                    <input type="hidden" name="groupId" value={candidate.id} />
                    <button
                      type="submit"
                      className={`btn btn-xs ${
                        isActive
                          ? "btn-primary"
                          : hasConflict
                            ? "btn-error btn-outline"
                            : "btn-ghost"
                      }`}
                    >
                      {candidate.id.replace(`GRP-${course.id}-`, "Grupo ")} ·{" "}
                      {formatSlots(candidate.slots)}
                    </button>
                  </swapFetcher.Form>
                );
              })}
            </div>
          </div>
          <removeFetcher.Form method="post">
            <input type="hidden" name="intent" value="remove-course" />
            <input type="hidden" name="courseId" value={course.id} />
            <button
              type="submit"
              className="btn btn-xs btn-error btn-outline w-full"
            >
              Quitar del horario
            </button>
          </removeFetcher.Form>
        </div>
      )}
    </div>
  );
}
