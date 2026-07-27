import type { Route } from "./+types/history";

import SemesterBlock from "./components/semester-block";

export { loader } from "./history.loader";

export default function History({ loaderData }: Route.ComponentProps) {
  const { historyView, programName, realSemester, totalSemesters } = loaderData;
  const { summary, semesters } = historyView;
  const pct =
    summary.totalCredits > 0
      ? Math.min(
          100,
          Math.round((summary.approvedCredits / summary.totalCredits) * 100),
        )
      : 0;

  return (
    <main className="w-full p-4 md:p-5">
      <section className="space-y-6 max-w-4xl mx-auto w-full">
        <h1 className="text-2xl font-bold">Historial Académico</h1>
        <p className="text-sm text-base-content/70">
          {programName} · Semestre {realSemester} de {totalSemesters}
        </p>

        {/* Summary cards */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="card bg-base-100 border border-base-content/20">
            <div className="card-body p-4 gap-3">
              <p className="text-xs uppercase tracking-wide text-base-content/60 font-semibold">
                Créditos aprobados
              </p>
              <p className="text-2xl font-bold">
                {summary.approvedCredits}{" "}
                <span className="text-base font-normal text-base-content/60">
                  / {summary.totalCredits} cr
                </span>
              </p>
              <div className="w-full h-2 rounded-full bg-base-300 overflow-hidden">
                <div
                  className="h-full bg-success rounded-full transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-xs text-base-content/60">{pct}% completado</p>
            </div>
          </div>

          <div className="card bg-base-100 border border-base-content/20">
            <div className="card-body p-4 gap-3">
              <p className="text-xs uppercase tracking-wide text-base-content/60 font-semibold">
                Semestres completados
              </p>
              <p className="text-2xl font-bold">
                {summary.completedSemesters}{" "}
                <span className="text-base font-normal text-base-content/60">
                  de {summary.totalSemesters}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Semester list */}
        {semesters.length === 0 ? (
          <p className="text-sm text-base-content/60">
            Aún no tienes cursos cursados.
          </p>
        ) : (
          <div className="space-y-4">
            {semesters.map((sem) => (
              <SemesterBlock key={sem.semesterNumber} sem={sem} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
