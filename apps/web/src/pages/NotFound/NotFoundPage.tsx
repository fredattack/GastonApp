import React from "react";
import { Link } from "react-router-dom";
import { MagnifyingGlass } from "@phosphor-icons/react";

interface NotFoundPageProps {
    title?: string;
    message?: string;
}

const NotFoundPage: React.FC<NotFoundPageProps> = ({
    title = "Page introuvable",
    message = "Cette adresse ne mène à aucune page de Gaston.",
}) => (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-3 p-6 text-center" data-testid="not-found-page">
        <MagnifyingGlass size={48} weight="bold" className="text-feuille-sauge" aria-hidden="true" />
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-lg text-feuille-muted">{message}</p>
        <Link
            to="/"
            data-testid="not-found-home"
            className="mt-2 flex min-h-[52px] items-center justify-center rounded-full bg-feuille-sauge px-6 text-lg font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-feuille-sauge focus-visible:ring-offset-2"
        >
            Revenir à Aujourd&apos;hui
        </Link>
    </div>
);

export default NotFoundPage;
