import { useState } from "react";
import { Form } from "react-router";
import type { CourseGroup, CourseWithStatus } from "~/domain/types";
import SuggestionRow from "./suggestion-row";

export default function SuggestionPanel({
  assignedCourses,
  groupsByCourseId,
  selectedGroupIds,
  conflictingGroupIds,
  totalActionableCourses,
  semesterCredits,
  isLiquidated,
}: {
  assignedCourses: CourseWithStatus[];
  groupsByCourseId: Record<string, CourseGroup[]>;
  selectedGroupIds: Record<string, string>;
  conflictingGroupIds: Set<string>;
  totalActionableCourses: number;
  semesterCredits: number;
  isLiquidated: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const totalCredits = assignedCourses.reduce(
    (sum, entry) => sum + entry.course.credits,
    0,
  );
  const creditsColor =
    totalCredits === semesterCredits
      ? "text-success"
      : totalCredits > semesterCredits
        ? "text-error"
        : "text-warning";

  const isEmpty = assignedCourses.length === 0;
  const isPartial = !isEmpty && assignedCourses.length < totalActionableCourses;
  const isFull = !isEmpty && assignedCourses.length >= totalActionableCourses;

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-bold text-success">
          ★ Sugerencia automática
        </p>
        {isEmpty ? (
          <p className="text-xs text-base-content/60">
            Sin cursos en el horario.
          </p>
        ) : (
          <p className="text-xs text-base-content/60">
            {assignedCourses.length} cursos ·{" "}
            <span className={creditsColor}>
              {totalCredits}/{semesterCredits}cr
            </span>
            {conflictingGroupIds.size > 0 && (
              <span className="text-error"> · ⚡ Conflictos</span>
            )}
          </p>
        )}
      </div>
      {isLiquidated && (
        <div role="alert" className="alert alert-success alert-soft text-xs">
          Horario liquidado. Ya no se pueden editar los grupos seleccionados.
        </div>
      )}

      {!isLiquidated && isEmpty && (
        <Form method="post">
          <input type="hidden" name="intent" value="suggest-schedule" />
          <input type="hidden" name="mode" value="full" />
          <button type="submit" className="btn btn-sm btn-success w-full">
            Generar sugerencia
          </button>
        </Form>
      )}

      {!isLiquidated && isPartial && (
        <>
          <Form method="post">
            <input type="hidden" name="intent" value="suggest-schedule" />
            <input type="hidden" name="mode" value="fill" />
            <button type="submit" className="btn btn-sm btn-success w-full">
              Completar horario
            </button>
          </Form>
          <div className="flex flex-col gap-1">
            <Form method="post">
              <input type="hidden" name="intent" value="clear-schedule" />
              <button
                type="submit"
                className="btn btn-ghost btn-xs w-full text-base-content/50"
              >
                Limpiar horario
              </button>
            </Form>
            <Form method="post">
              <input type="hidden" name="intent" value="suggest-schedule" />
              <input type="hidden" name="mode" value="full" />
              <button
                type="submit"
                className="btn btn-ghost btn-xs w-full text-base-content/50"
              >
                Regenerar desde cero
              </button>
            </Form>
          </div>
        </>
      )}

      {!isLiquidated && isFull && (
        <div className="flex flex-col gap-1">
          <Form method="post">
            <input type="hidden" name="intent" value="liquidate-schedule" />
            <button type="submit" className="btn btn-sm btn-primary w-full">
              Liquidar
            </button>
          </Form>
          <Form method="post">
            <input type="hidden" name="intent" value="clear-schedule" />
            <button
              type="submit"
              className="btn btn-ghost btn-xs w-full text-base-content/50"
            >
              Limpiar horario
            </button>
          </Form>
          <Form method="post">
            <input type="hidden" name="intent" value="suggest-schedule" />
            <input type="hidden" name="mode" value="full" />
            <button
              type="submit"
              className="btn btn-ghost btn-xs w-full text-base-content/50"
            >
              Regenerar desde cero
            </button>
          </Form>
        </div>
      )}

      {!isEmpty && (
        <div className="space-y-1.5">
          {assignedCourses.map(({ course }) => {
            const groupId = selectedGroupIds[course.id];
            const groups = groupsByCourseId[course.id] ?? [];
            const group = groups.find((candidate) => candidate.id === groupId);
            const isConflicting = Boolean(
              groupId && conflictingGroupIds.has(groupId),
            );
            const isExpanded = expandedId === course.id;

            return (
              <SuggestionRow
                key={course.id}
                course={course}
                group={group}
                groups={groups}
                isConflicting={isConflicting}
                isExpanded={isExpanded}
                conflictingGroupIds={conflictingGroupIds}
                onToggle={() => setExpandedId(isExpanded ? null : course.id)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
