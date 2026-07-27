import { Form, useActionData } from "react-router";

import type { action } from "./login.action";

export { action } from "./login.action";

export function meta() {
  return [
    { title: "Schedully | Ingreso" },
    {
      name: "description",
      content: "Ingresa para acceder a tu panel de inscripcion.",
    },
  ];
}

export default function Login() {
  const actionData = useActionData<typeof action>();

  return (
    <main className="bg-base-100 flex min-h-screen items-center justify-center p-4">
      <div className="card bg-base-200 w-full max-w-md shadow-sm border border-base-content/20">
        <div className="card-body gap-4">
          <div>
            <h1 className="card-title text-2xl">Ingresar a Schedully</h1>
            <p className="text-base-content/85">
              Usa tu codigo de estudiante y el identificador del programa.
            </p>
          </div>

          {actionData?.error ? (
            <div role="alert" className="alert alert-error alert-soft">
              <span>{actionData.error}</span>
            </div>
          ) : null}

          <Form method="post" className="space-y-3">
            <fieldset className="fieldset">
              <legend className="fieldset-legend">Codigo de estudiante</legend>
              <input
                className="input w-full border-base-content/25 bg-base-100"
                type="text"
                name="studentId"
                placeholder="20201234"
                defaultValue={actionData?.studentId ?? ""}
                required
              />
            </fieldset>

            <fieldset className="fieldset">
              <legend className="fieldset-legend">ID del programa</legend>
              <input
                className="input w-full border-base-content/25 bg-base-100"
                type="text"
                name="programId"
                placeholder="cs-ai"
                defaultValue={actionData?.programId ?? ""}
                required
              />
              <p className="label">Ejemplos: cs-ai, matematicas</p>
            </fieldset>

            <label className="label cursor-pointer justify-start gap-3 py-2">
              <input
                type="checkbox"
                className="checkbox checkbox-primary"
                name="isAdmin"
                defaultChecked={actionData?.isAdmin ?? false}
              />
              <span>Ingresar como administrador</span>
            </label>

            <button type="submit" className="btn btn-primary w-full">
              Continuar
            </button>
          </Form>
        </div>
      </div>
    </main>
  );
}
