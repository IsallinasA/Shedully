import type { Route } from "./+types/schedule";
import {
  buildConflictingGroupIds,
  DAY_LABEL,
  GRID_DAY_COLUMN,
  GRID_DAY_LABELS,
  HOURS,
  SLOT_COLORS,
} from "./schedule.utils";
import SuggestionPanel from "./components/suggestion-panel";
import CurriculumSectionBlock from "./components/curriculum-section-block";

export { loader } from "./schedule.loader";
export { action } from "./schedule.action";

export default function Schedule({ loaderData }: Route.ComponentProps) {
  const {
    curriculumSections,
    availableCourses,
    groupsByCourseId,
    selectedGroupIds,
    pickedGroups,
    conflicts,
    semesterCredits,
    isLiquidated,
  } = loaderData;

  const conflictingGroupIds = buildConflictingGroupIds(conflicts);
  const colorByCourseId = new Map(
    pickedGroups.map((group, index) => [
      group.courseId,
      SLOT_COLORS[index % SLOT_COLORS.length],
    ]),
  );
  const courseById = new Map(
    availableCourses.map((entry) => [entry.course.id, entry]),
  );
  // Key: `${groupId}:${day}:${startHour}` → names of courses that overlap at that exact slot
  const conflictingSlotTooltip = new Map<string, string>();
  for (const conflict of conflicts) {
    const nameA =
      courseById.get(conflict.groupA.courseId)?.course.name ??
      conflict.groupA.courseId;
    const nameB =
      courseById.get(conflict.groupB.courseId)?.course.name ??
      conflict.groupB.courseId;
    const keyA = `${conflict.groupA.id}:${conflict.day}:${conflict.startHour}`;
    const keyB = `${conflict.groupB.id}:${conflict.day}:${conflict.startHour}`;
    conflictingSlotTooltip.set(
      keyA,
      conflictingSlotTooltip.has(keyA)
        ? `${conflictingSlotTooltip.get(keyA)}, ${nameB}`
        : nameB,
    );
    conflictingSlotTooltip.set(
      keyB,
      conflictingSlotTooltip.has(keyB)
        ? `${conflictingSlotTooltip.get(keyB)}, ${nameA}`
        : nameA,
    );
  }
  const assignedCourses = availableCourses.filter(
    (courseWithStatus) =>
      selectedGroupIds[courseWithStatus.course.id] !== undefined,
  );
  const totalActionableCourses = availableCourses.filter(
    (c) => (groupsByCourseId[c.course.id]?.length ?? 0) > 0,
  ).length;

  return (
    <main className="w-full p-4 md:p-5">
      <section className="space-y-6 max-w-7xl mx-auto w-full">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold">Horario — 2026-1</h1>
          <p className="text-sm text-base-content/60">
            El horario queda arriba y los cursos disponibles quedan ordenados
            por línea curricular.
          </p>
        </div>

        {conflicts.length > 0 && (
          <div
            role="alert"
            className="alert alert-error alert-soft flex flex-wrap items-start gap-1"
          >
            <p className="font-semibold">
              ⚡ {conflicts.length}{" "}
              {conflicts.length === 1
                ? "conflicto detectado"
                : "conflictos detectados"}
            </p>
            <br /> <hr className="w-full border-base-content/20" /> <br />
            <ul className="list-disc list-inside text-sm">
              {conflicts.map((conflict, index) => (
                <li key={index} className="text-sm">
                  {courseById.get(conflict.groupA.courseId)?.course.name ??
                    conflict.groupA.courseId}{" "}
                  y{" "}
                  {courseById.get(conflict.groupB.courseId)?.course.name ??
                    conflict.groupB.courseId}{" "}
                  se superponen el {conflict.day} {conflict.startHour}–
                  {conflict.endHour}h
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid xl:grid-cols-[1fr_240px] gap-6 xl:gap-0 xl:divide-x xl:divide-base-content/20">
          <div className="xl:pr-6 overflow-x-auto">
            <div
              className="grid bg-base-300 rounded-lg overflow-hidden border border-base-content/20 min-w-[400px]"
              style={{
                gridTemplateColumns: "48px repeat(5, 1fr)",
                gridTemplateRows: "32px repeat(14, minmax(40px, 1fr))",
                gap: "1px",
              }}
            >
              <div className="bg-base-200" />
              {GRID_DAY_LABELS.map((day) => (
                <div
                  key={day}
                  className="bg-base-200 text-center text-xs font-bold text-base-content/60 flex items-center justify-center"
                >
                  {DAY_LABEL[day]}
                </div>
              ))}
              {HOURS.flatMap((hour) => [
                <div
                  key={`time-${hour}`}
                  style={{ gridColumn: 1, gridRow: hour - 5 }}
                  className="bg-base-100 text-right text-xs text-base-content/40 pr-2 flex items-start justify-end pt-1"
                >
                  {hour}:00
                </div>,
                ...GRID_DAY_LABELS.map((day) => (
                  <div
                    key={`cell-${hour}-${day}`}
                    style={{
                      gridColumn: GRID_DAY_COLUMN[day],
                      gridRow: hour - 5,
                    }}
                    className="bg-base-100"
                  />
                )),
              ])}
              {pickedGroups.flatMap((group) => {
                const color =
                  colorByCourseId.get(group.courseId) ?? SLOT_COLORS[0];
                const courseName =
                  courseById.get(group.courseId)?.course.name ?? group.courseId;

                return group.slots
                  .filter(
                    (slot) =>
                      GRID_DAY_COLUMN[slot.day] >= 2 &&
                      GRID_DAY_COLUMN[slot.day] <= 6,
                  )
                  .map((slot, slotIndex) => {
                    const slotKey = `${group.id}:${slot.day}:${slot.startHour}`;
                    const conflictNames = conflictingSlotTooltip.get(slotKey);
                    const isSlotConflicting = conflictNames !== undefined;
                    const gridStyle = {
                      gridColumn: GRID_DAY_COLUMN[slot.day],
                      gridRow: `${slot.startHour - 5} / ${slot.endHour - 5}`,
                      zIndex: 10,
                    };

                    if (isSlotConflicting) {
                      const conflictTooltipId = `conflict-tooltip-${group.id}-${slot.day}-${slot.startHour}`;

                      return (
                        <div
                          key={`${group.id}-${slotIndex}`}
                          className="tooltip tooltip-bottom cursor-help"
                          style={{ display: "block", ...gridStyle }}
                          tabIndex={0}
                          aria-label={`Conflicto de horario para ${courseName}`}
                          aria-describedby={conflictTooltipId}
                        >
                          <div
                            id={conflictTooltipId}
                            role="tooltip"
                            className="tooltip-content text-left p-1"
                          >
                            <p className="font-semibold text-xs mb-1">
                              Conflicto entre:
                            </p>
                            <ul className="text-xs space-y-0.5">
                              <li>• {courseName}</li>
                              {conflictNames.split(", ").map((name, i) => (
                                <li key={i}>• {name}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="w-full h-full rounded-sm p-1 text-xs font-semibold overflow-hidden leading-tight shadow-sm bg-error/20 text-error border border-error">
                            ⚡ CONFLICTO
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`${group.id}-${slotIndex}`}
                        className={`rounded-sm p-1 text-xs font-semibold overflow-hidden leading-tight shadow-sm ${color.bg} ${color.text} border ${color.border}`}
                        style={gridStyle}
                      >
                        {courseName}
                        {slot.room && (
                          <span className="block font-medium opacity-90 dark:opacity-100">
                            {slot.room}
                          </span>
                        )}
                      </div>
                    );
                  });
              })}
            </div>
          </div>

          <div className="xl:pl-6">
            <SuggestionPanel
              assignedCourses={assignedCourses}
              groupsByCourseId={groupsByCourseId}
              selectedGroupIds={selectedGroupIds}
              conflictingGroupIds={conflictingGroupIds}
              totalActionableCourses={totalActionableCourses}
              semesterCredits={semesterCredits}
              isLiquidated={isLiquidated}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wide text-base-content/60">
              Cursos disponibles
            </h2>
            <p className="text-xs text-base-content/50">
              Primero los cursos accionables, luego los bloqueados por
              prerrequisitos o secuencia.
            </p>
          </div>

          {curriculumSections.length === 0 ? (
            <p className="text-sm text-base-content/60">
              No hay cursos disponibles para mostrar en este semestre.
            </p>
          ) : (
            <div className="space-y-6">
              {curriculumSections.map((section) => (
                <CurriculumSectionBlock
                  key={section.section}
                  section={section}
                  groupsByCourseId={groupsByCourseId}
                  selectedGroupIds={selectedGroupIds}
                  pickedGroups={pickedGroups}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
