import { Form } from "react-router";

import type { Route } from "./+types/students";

export { loader } from "./students.loader";
export { action } from "./students.action";

export default function AdminEstudiantes({ loaderData }: Route.ComponentProps) {
  const { sessionUser, enrollments, roster, query } = loaderData;

  return (
    <main className="min-h-screen bg-base-100 p-6 md:p-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">Panel administrativo</h1>
          <p className="text-sm text-base-content/70">
            Programa: {sessionUser.programId}. Registra notas finales y revisa
            estudiantes del programa.
          </p>
        </div>
        <div className="card border border-base-content/20 bg-base-100">
          <div className="card-body gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="card-title">Estudiantes del programa</h2>
              <form method="get" className="join">
                <input
                  name="q"
                  defaultValue={query}
                  className="input input-sm join-item w-56"
                  placeholder="Buscar por código o nombre"
                />
                <button type="submit" className="btn btn-sm join-item">
                  Buscar
                </button>
              </form>
            </div>
            <div className="overflow-x-auto">
              <table className="table table-zebra table-sm">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Nombre</th>
                    <th>Créditos aprobados</th>
                    <th>Liquidaciones</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.map((student) => (
                    <tr key={student.id}>
                      <td>{student.id}</td>
                      <td>{student.fullName}</td>
                      <td>{student.approvedCredits}</td>
                      <td>{student.liquidations}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {enrollments.length === 0 ? (
          <div className="alert alert-info alert-soft">
            <span>No hay liquidaciones pendientes para calificar.</span>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-box border border-base-content/20 bg-base-100">
            <table className="table table-zebra">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  <th>Curso</th>
                  <th>Grupo</th>
                  <th>Nota final (0.0-5.0)</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {enrollments.flatMap((enrollment) =>
                  enrollment.selections.map((selection) => {
                    const grade = selection.finalGrade;
                    const statusLabel =
                      grade === undefined
                        ? "Pendiente"
                        : grade >= 3
                          ? "Aprobado"
                          : "No aprobado";

                    return (
                      <tr
                        key={`${enrollment.studentId}-${selection.courseId}-${selection.groupId}`}
                      >
                        <td>{enrollment.studentName}</td>
                        <td>{selection.courseName}</td>
                        <td>{selection.groupId}</td>
                        <td>
                          <Form method="post" className="join">
                            <input
                              type="hidden"
                              name="intent"
                              value="set-final-grade"
                            />
                            <input
                              type="hidden"
                              name="redirectTo"
                              value="/admin/students"
                            />
                            <input
                              type="hidden"
                              name="studentId"
                              value={enrollment.studentId}
                            />
                            <input
                              type="hidden"
                              name="courseId"
                              value={selection.courseId}
                            />
                            <input
                              name="grade"
                              type="number"
                              min={0}
                              max={5}
                              step={0.1}
                              defaultValue={grade ?? ""}
                              className="input input-sm join-item w-28"
                              required
                            />
                            <button
                              type="submit"
                              className="btn btn-sm join-item"
                            >
                              Guardar
                            </button>
                          </Form>
                        </td>
                        <td>
                          <span className="badge badge-soft">
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
