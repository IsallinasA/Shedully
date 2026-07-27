import type { CourseGroup } from "~/domain/types";
import { SECTION_LABEL } from "../schedule.utils";
import type { ScheduleSectionGroup } from "../schedule.utils";
import CurriculumLineBlock from "./curriculum-line-block";

export default function CurriculumSectionBlock({
  section,
  groupsByCourseId,
  selectedGroupIds,
  pickedGroups,
}: {
  section: ScheduleSectionGroup;
  groupsByCourseId: Record<string, CourseGroup[]>;
  selectedGroupIds: Record<string, string>;
  pickedGroups: CourseGroup[];
}) {
  return (
    <div className="space-y-4">
      {section.lines.map((lineGroup) => (
        <details
          key={lineGroup.line.id}
          className="collapse collapse-arrow border border-base-content/10 bg-base-200/30"
        >
          <summary className="collapse-title py-3 pr-12">
            <div className="flex flex-wrap items-center gap-3">
              <div className="h-5 w-1 rounded-full bg-primary" />
              <h2 className="font-bold text-sm uppercase tracking-wide">
                {lineGroup.line.title}
              </h2>
              <span className="badge badge-sm badge-soft badge-success">
                {lineGroup.availableCount} disponibles
              </span>
              {lineGroup.blockedCount > 0 && (
                <span className="badge badge-sm badge-soft badge-warning">
                  {lineGroup.blockedCount} bloqueadas
                </span>
              )}
              <span className="badge badge-sm badge-outline text-base-content/70">
                {SECTION_LABEL[section.section]}
              </span>
            </div>
            <p className="pt-1 pl-4 text-xs text-base-content/60">
              {lineGroup.line.description}
            </p>
          </summary>

          <div className="collapse-content pt-1">
            <CurriculumLineBlock
              lineGroup={lineGroup}
              groupsByCourseId={groupsByCourseId}
              selectedGroupIds={selectedGroupIds}
              pickedGroups={pickedGroups}
              hideHeader
            />
          </div>
        </details>
      ))}
    </div>
  );
}
