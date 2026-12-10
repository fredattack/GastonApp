import React from "react";
import { isRouteErrorResponse, useRouteError } from "react-router-dom";
import NotFoundPage from "../pages/NotFound/NotFoundPage";

const RouteError: React.FC = () => {
    const error = useRouteError();
    if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />;
    return (
        <NotFoundPage
            title="Un problème est survenu"
            message="Cette page n'a pas pu s'afficher. Rechargez-la, ou revenez à l'accueil."
        />
    );
};

export default RouteError;
