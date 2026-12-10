import { createBrowserRouter } from "react-router-dom";
import type { Router } from "@remix-run/router";
import BlankLayout from "../components/Layouts/BlankLayout";
import DefaultLayout from "../components/Layouts/DefaultLayout";
import AppShell from "../components/Layouts/AppShell";
import { routes } from "./routes";
import RouteError from "./RouteError";

const withLayout = (layout: string, element: JSX.Element) => {
    if (layout === "blank") return <BlankLayout>{element}</BlankLayout>;
    if (layout === "shell") return <AppShell>{element}</AppShell>;
    return <DefaultLayout>{element}</DefaultLayout>;
};

const finalRoutes = routes.map((route) => ({
    ...route,
    element: withLayout(route.layout, route.element),
    errorElement: <BlankLayout><RouteError /></BlankLayout>,
}));

const router: Router = createBrowserRouter(finalRoutes);

export default router;
