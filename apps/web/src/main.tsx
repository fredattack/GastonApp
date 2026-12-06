import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";

// Perfect Scrollbar
// eslint-disable-next-line import/no-extraneous-dependencies
import "react-perfect-scrollbar/dist/css/styles.css";

// Tailwind css
import "./tailwind.css";

// Design Tokens from UI package
import "./styles/design-tokens.css";

// i18n (needs to be bundled)
import "./i18n";

// Router
import { RouterProvider } from "react-router-dom";
import { Provider } from "react-redux";
import router from "./router/index";

// Redux
import store from "./store/index";

// Auth
import { AuthProvider } from "./contexts/AuthContext";

import AppUpdateBanner from "./components/AppUpdateBanner";
import { registerAppUpdates } from "./services/appUpdate";

registerAppUpdates();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
        <Suspense>
            <Provider store={store}>
                <AuthProvider>
                    <RouterProvider router={router} />
                    <AppUpdateBanner />
                </AuthProvider>
            </Provider>
        </Suspense>
    </React.StrictMode>,
);
