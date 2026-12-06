import React, { lazy } from "react";
import { Navigate } from "react-router-dom";
import { ProtectedRoute } from "../components/Router/ProtectedRoute";
import ErrorBoundary from "../components/ErrorBoundary";
import { AIAssistantProvider } from "../contexts/AIAssistantContext";
import { AIBridgeProvider } from "../contexts/AIBridgeContext";

const TodayPage = lazy(() => import("../pages/Today/TodayPage"));
const FeedingHome = lazy(() => import("../pages/Feeding/FeedingHome"));
const SheetPage = lazy(() => import("../pages/Sheet/SheetPage"));
const HouseholdPage = lazy(() => import("../pages/Household/HouseholdPage"));
const JoinPage = lazy(() => import("../pages/Household/JoinPage"));
const WallPage = lazy(() => import("../pages/Sheet/WallPage"));
const VacationPage = lazy(() => import("../pages/Comfort/VacationPage"));
const SitterPage = lazy(() => import("../pages/Comfort/SitterPage"));
const HistoryPage = lazy(() => import("../pages/Comfort/HistoryPage"));
const StockPage = lazy(() => import("../pages/Comfort/StockPage"));
const AccountPage = lazy(() => import("../pages/Account/AccountPage"));
const PlusPage = lazy(() => import("../pages/Plus/PlusPage"));
const HealthPage = lazy(() => import("../pages/Health/HealthPage"));
const ComponentsShowcase = lazy(() => import("../pages/ComponentsShowcase"));
const LoginPage = lazy(() => import("../pages/Auth/LoginPage"));
const RegisterPage = lazy(() => import("../pages/Auth/RegisterPage"));
// @ts-ignore
const Pets = lazy(() => import("../pages/content/Pet/Pets"));
const PetForm = lazy(() => import("../pages/content/Pet/ThePetFormPage"));
const AIAssistant = lazy(() => import("../pages/AIAssistant/AIAssistantPage"));
const EventCalendar = lazy(
    () => import("../components/Event/list/EventCalendar"),
);
const FeedingDashboard = lazy(
    () => import("../pages/content/Feeding/FeedingDashboardPage"),
);
const Onboarding = lazy(() => import("../pages/Onboarding"));
const Profile = lazy(() => import("../pages/Profile"));
const TermsOfService = lazy(() => import("../pages/TermsOfService"));
const PrivacyPolicy = lazy(() => import("../pages/PrivacyPolicy"));

const routes = [
    // auth
    {
        path: "/login",
        element: (
            <ErrorBoundary>
                <LoginPage />
            </ErrorBoundary>
        ),
        layout: "blank",
    },
    {
        path: "/register",
        element: (
            <ErrorBoundary>
                <RegisterPage />
            </ErrorBoundary>
        ),
        layout: "blank",
    },
    // legal (public, no auth required)
    {
        path: "/cgu",
        element: (
            <ErrorBoundary>
                <TermsOfService />
            </ErrorBoundary>
        ),
        layout: "blank",
    },
    {
        path: "/privacy",
        element: (
            <ErrorBoundary>
                <PrivacyPolicy />
            </ErrorBoundary>
        ),
        layout: "blank",
    },
    // onboarding
    {
        path: "/onboarding",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <Onboarding />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "blank",
    },
    // l'écran des repas choisi par la personne : la feuille, ou l'écran par animal
    {
        path: "/",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <FeedingHome />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    // la feuille, quel que soit le choix
    {
        path: "/feuille",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <SheetPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    // ce qui sert moins souvent
    {
        path: "/plus",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <PlusPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    // le foyer et son lien d'invitation
    {
        path: "/foyer",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <HouseholdPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    // lien reçu par message (public)
    {
        path: "/rejoindre/:token",
        element: (
            <ErrorBoundary>
                <JoinPage />
            </ErrorBoundary>
        ),
        layout: "blank",
    },
    // confort : mur, gardien, vacances, historique, réserves
    {
        path: "/mur",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <WallPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "blank",
    },
    {
        path: "/vacances",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <VacationPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    {
        path: "/gardien/:token",
        element: (
            <ErrorBoundary>
                    <SitterPage />
                </ErrorBoundary>
        ),
        layout: "blank",
    },
    {
        path: "/historique",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <HistoryPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    {
        path: "/reserves",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <StockPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    // mon compte : déconnexion, suppression
    {
        path: "/compte",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <AccountPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    {
        path: "/sante",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <HealthPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    {
        path: "/aujourdhui",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <TodayPage />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    {
        path: "/tableau-de-bord",
        element: <Navigate to="/aujourdhui" replace />,
        layout: "blank",
    },
    // Components Showcase
    {
        path: "/components-showcase",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <ComponentsShowcase />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "default",
    },
    // AI Assistant
    {
        path: "/ai-assistant",
        element: (
            <ProtectedRoute>
                <AIBridgeProvider>
                    <AIAssistantProvider>
                        <ErrorBoundary>
                            <AIAssistant />
                        </ErrorBoundary>
                    </AIAssistantProvider>
                </AIBridgeProvider>
            </ProtectedRoute>
        ),
        layout: "shell",
    },
    // les repas par animal, quel que soit le choix
    {
        path: "/feeding",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <FeedingDashboard />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "default",
    },
    // calendar
    {
        path: "/calendar",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <EventCalendar />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "default",
    },
    // profile
    {
        path: "/profile",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <Profile />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "default",
    },
    // content
    {
        path: "/content/pets",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <Pets />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "default",
    },
    {
        path: "/content/pets/create",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <PetForm pet={undefined} />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "default",
    },
    {
        path: "/content/pets/:id",
        element: (
            <ProtectedRoute>
                <ErrorBoundary>
                    <PetForm pet={undefined} />
                </ErrorBoundary>
            </ProtectedRoute>
        ),
        layout: "default",
    },
];

export { routes };
