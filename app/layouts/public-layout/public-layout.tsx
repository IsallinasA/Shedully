import { Link, Outlet } from "react-router";
import { AppHeader } from "~/layouts/components/app-header";

export { loader } from "./public-layout.loader";

export default function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader>
        <Link to="/login" className="btn btn-soft btn-primary">
          Ingresar
        </Link>
      </AppHeader>

      <div className="flex flex-1 justify-center">
        <Outlet />
      </div>
    </div>
  );
}
