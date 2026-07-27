import { Form } from "react-router";
import { useMemo, useState } from "react";

import type { Route } from "./+types/program";
import type { PensumEditablePayload } from "./program.utils";
import {
  SECTION_OPTIONS,
  parseCommaList,
  parsePensumForUi,
} from "./program.utils";

export { loader } from "./program.loader";
export { action } from "./program.action";

export default function AdminPrograma({ loaderData }: Route.ComponentProps) {
  const { sessionUser, pensumJson } = loaderData;
  const [payload, setPayload] = useState<PensumEditablePayload>(() =>
    parsePensumForUi(pensumJson, sessionUser.programId),
  );
  const serializedPensum = useMemo(
    () => JSON.stringify(payload, null, 2),
    [payload],
  );
  const creditsBySemester = payload.program.creditsBySemester.join(", ");

  const updateProgram = (
    key: keyof PensumEditablePayload["program"],
    value: string,
  ) => {
    setPayload((current) => {
      if (key === "creditsBySemester") {
        const parsedCredits = parseCommaList(value)
          .map((item) => Number(item))
          .filter((item) => Number.isFinite(item) && item > 0);
        return {
          ...current,
          program: {
            ...current.program,
            creditsBySemester:
              parsedCredits.length > 0
                ? parsedCredits
                : current.program.creditsBySemester,
          },
        };
      }

      return {
        ...current,
        program: {
          ...current.program,
          [key]: value,
        },
      };
    });
  };

  const addLine = () => {
    setPayload((current) => ({
      ...current,
      curriculumLines: [
        ...current.curriculumLines,
        {
          id: `line-${current.curriculumLines.length + 1}`,
          title: "Nueva línea",
          description: "Descripción de la línea curricular",
          section: "obligatorias",
          isSequential: false,
          courses: [],
        },
      ],
    }));
  };

  const removeLine = (lineIndex: number) => {
    setPayload((current) => ({
      ...current,
      curriculumLines: current.curriculumLines.filter(
        (_, index) => index !== lineIndex,
      ),
    }));
  };

  const updateLine = (
    lineIndex: number,
    key: keyof PensumEditablePayload["curriculumLines"][number],
    value: string | boolean,
  ) => {
    setPayload((current) => ({
      ...current,
      curriculumLines: current.curriculumLines.map((line, index) =>
        index === lineIndex ? { ...line, [key]: value } : line,
      ),
    }));
  };

  const addCourse = (lineIndex: number) => {
    setPayload((current) => ({
      ...current,
      curriculumLines: current.curriculumLines.map((line, index) => {
        if (index !== lineIndex) return line;
        return {
          ...line,
          courses: [
            ...line.courses,
            {
              id: `C-${line.courses.length + 1}`,
              name: "Nuevo curso",
              credits: 3,
              semester: 1,
              prerequisites: [],
            },
          ],
        };
      }),
    }));
  };

  const removeCourse = (lineIndex: number, courseIndex: number) => {
    setPayload((current) => ({
      ...current,
      curriculumLines: current.curriculumLines.map((line, index) => {
        if (index !== lineIndex) return line;
        return {
          ...line,
          courses: line.courses.filter((_, idx) => idx !== courseIndex),
        };
      }),
    }));
  };

  const updateCourse = (
    lineIndex: number,
    courseIndex: number,
    key: keyof PensumEditablePayload["curriculumLines"][number]["courses"][number],
    value: string,
  ) => {
    setPayload((current) => ({
      ...current,
      curriculumLines: current.curriculumLines.map((line, lineIdx) => {
        if (lineIdx !== lineIndex) return line;
        return {
          ...line,
          courses: line.courses.map((course, courseIdx) => {
            if (courseIdx !== courseIndex) return course;
            if (key === "credits" || key === "semester" || key === "sequenceOrder") {
              const nextValue = Number(value);
              if (!Number.isFinite(nextValue)) return course;
              return { ...course, [key]: nextValue };
            }
            if (key === "prerequisites") {
              return { ...course, prerequisites: parseCommaList(value) };
            }
            return { ...course, [key]: value };
          }),
        };
      }),
    }));
  };

  return (
    <main className="min-h-screen bg-base-100 p-6 md:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Panel administrativo</h1>
          <p className="text-sm text-base-content/70">
            Programa: {sessionUser.programId}.
          </p>
        </div>
        <div className="card border border-base-content/20 bg-base-100">
          <div className="card-body gap-3">
            <h2 className="card-title">Datos base del programa</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="fieldset">
                <span className="fieldset-legend">ID programa</span>
                <input
                  className="input input-sm"
                  value={payload.program.id}
                  readOnly
                />
              </label>
              <label className="fieldset">
                <span className="fieldset-legend">Nombre</span>
                <input
                  className="input input-sm"
                  value={payload.program.name}
                  onChange={(event) =>
                    updateProgram("name", event.currentTarget.value)
                  }
                />
              </label>
            </div>
            <label className="fieldset">
              <span className="fieldset-legend">
                Créditos por semestre (separados por coma)
              </span>
              <input
                className="input input-sm"
                value={creditsBySemester}
                onChange={(event) =>
                  updateProgram("creditsBySemester", event.currentTarget.value)
                }
              />
            </label>
          </div>
        </div>
        <div className="card border border-base-content/20 bg-base-100">
          <div className="card-body gap-3">
            <h2 className="card-title">PENSUM (CRUD visual)</h2>
            <p className="text-sm text-base-content/70">
              Administra líneas curriculares, cursos y prerrequisitos sin editar
              JSON manualmente.
            </p>
            <div className="space-y-4">
              {payload.curriculumLines.length === 0 ? (
                <div className="alert alert-soft">
                  <span>
                    Aún no hay líneas curriculares. Usa <b>Agregar línea</b> para
                    comenzar desde cero.
                  </span>
                </div>
              ) : (
                payload.curriculumLines.map((line, lineIndex) => (
                  <div
                    key={`${line.id}-${lineIndex}`}
                    className="rounded-box border border-base-content/20 p-4"
                  >
                    <div className="grid gap-3 md:grid-cols-2">
                      <label className="fieldset">
                        <span className="fieldset-legend">ID línea</span>
                        <input
                          className="input input-sm"
                          value={line.id}
                          onChange={(event) =>
                            updateLine(lineIndex, "id", event.currentTarget.value)
                          }
                        />
                      </label>
                      <label className="fieldset">
                        <span className="fieldset-legend">Título</span>
                        <input
                          className="input input-sm"
                          value={line.title}
                          onChange={(event) =>
                            updateLine(
                              lineIndex,
                              "title",
                              event.currentTarget.value,
                            )
                          }
                        />
                      </label>
                    </div>
                    <div className="grid gap-3 md:grid-cols-3">
                      <label className="fieldset">
                        <span className="fieldset-legend">Sección</span>
                        <select
                          className="select select-sm"
                          value={line.section}
                          onChange={(event) =>
                            updateLine(
                              lineIndex,
                              "section",
                              event.currentTarget.value,
                            )
                          }
                        >
                          {SECTION_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="fieldset">
                        <span className="fieldset-legend">Secuencial</span>
                        <input
                          type="checkbox"
                          className="toggle toggle-primary"
                          checked={line.isSequential}
                          onChange={(event) =>
                            updateLine(
                              lineIndex,
                              "isSequential",
                              event.currentTarget.checked,
                            )
                          }
                        />
                      </label>
                      <div className="self-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-error btn-soft"
                          onClick={() => removeLine(lineIndex)}
                        >
                          Eliminar línea
                        </button>
                      </div>
                    </div>
                    <label className="fieldset">
                      <span className="fieldset-legend">Descripción</span>
                      <textarea
                        className="textarea textarea-sm w-full"
                        value={line.description}
                        onChange={(event) =>
                          updateLine(
                            lineIndex,
                            "description",
                            event.currentTarget.value,
                          )
                        }
                      />
                    </label>
                    <h3 className="my-3 font-semibold">Cursos</h3>
                    <div className="overflow-x-auto">
                      <table className="table table-sm">
                        <thead>
                          <tr>
                            <th>ID</th>
                            <th>Nombre</th>
                            <th>Créditos</th>
                            <th>Semestre</th>
                            <th>Prerequisitos (coma)</th>
                            <th>Orden</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {line.courses.map((course, courseIndex) => (
                            <tr key={`${course.id}-${courseIndex}`}>
                              <td>
                                <input
                                  className="input input-xs w-28"
                                  value={course.id}
                                  onChange={(event) =>
                                    updateCourse(
                                      lineIndex,
                                      courseIndex,
                                      "id",
                                      event.currentTarget.value,
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  className="input input-xs w-56"
                                  value={course.name}
                                  onChange={(event) =>
                                    updateCourse(
                                      lineIndex,
                                      courseIndex,
                                      "name",
                                      event.currentTarget.value,
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  className="input input-xs w-20"
                                  value={course.credits}
                                  min={1}
                                  onChange={(event) =>
                                    updateCourse(
                                      lineIndex,
                                      courseIndex,
                                      "credits",
                                      event.currentTarget.value,
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  className="input input-xs w-20"
                                  value={course.semester}
                                  min={1}
                                  onChange={(event) =>
                                    updateCourse(
                                      lineIndex,
                                      courseIndex,
                                      "semester",
                                      event.currentTarget.value,
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  className="input input-xs w-60"
                                  value={course.prerequisites.join(", ")}
                                  onChange={(event) =>
                                    updateCourse(
                                      lineIndex,
                                      courseIndex,
                                      "prerequisites",
                                      event.currentTarget.value,
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  type="number"
                                  className="input input-xs w-20"
                                  value={course.sequenceOrder ?? ""}
                                  onChange={(event) =>
                                    updateCourse(
                                      lineIndex,
                                      courseIndex,
                                      "sequenceOrder",
                                      event.currentTarget.value,
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-error btn-soft"
                                  onClick={() => removeCourse(lineIndex, courseIndex)}
                                >
                                  Quitar
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => addCourse(lineIndex)}
                      >
                        Agregar curso
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-end">
              <button type="button" className="btn btn-sm" onClick={addLine}>
                Agregar línea
              </button>
            </div>
            <Form method="post" className="space-y-3">
              <input type="hidden" name="intent" value="save-pensum-json" />
              <input type="hidden" name="redirectTo" value="/admin/program" />
              <input type="hidden" name="pensumJson" value={serializedPensum} />
              <button type="submit" className="btn btn-sm btn-secondary">
                Guardar cambios del PENSUM
              </button>
            </Form>
          </div>
        </div>
      </div>
    </main>
  );
}
