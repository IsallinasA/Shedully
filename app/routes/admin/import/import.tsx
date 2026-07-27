import { Form } from "react-router";

import type { Route } from "./+types/import";

export { loader } from "./import.loader";
export { action } from "./import.action";

export default function AdminImportar({ loaderData }: Route.ComponentProps) {
  const { sessionUser, pensumJson } = loaderData;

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
            <h2 className="card-title">Cargar PENSUM (.json)</h2>
            <p className="text-sm text-base-content/70">
              Importa líneas curriculares, cursos y prerrequisitos para
              bootstrap rápido del programa.
            </p>
            <Form method="post" encType="multipart/form-data" className="join">
              <input type="hidden" name="intent" value="import-pensum" />
              <input type="hidden" name="redirectTo" value="/admin/import" />
              <input
                type="file"
                name="pensumFile"
                accept=".json,application/json"
                className="file-input file-input-sm join-item"
                required
              />
              <button type="submit" className="btn btn-sm join-item">
                Importar
              </button>
            </Form>
          </div>
        </div>
        <div className="card border border-base-content/20 bg-base-100">
          <div className="card-body gap-3">
            <h2 className="card-title">Editor JSON del PENSUM (avanzado)</h2>
            <p className="text-sm text-base-content/70">
              Modo para edición directa del payload en formato JSON.
            </p>
            <Form method="post" className="space-y-3">
              <input type="hidden" name="intent" value="save-pensum-json" />
              <input type="hidden" name="redirectTo" value="/admin/import" />
              <textarea
                name="pensumJson"
                className="textarea h-72 w-full font-mono text-xs"
                defaultValue={pensumJson}
                required
              />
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
