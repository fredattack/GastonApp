import { fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { storage } from "@/auth/storage";
import { sheetStore } from "@/sheet/store";
import { user } from "./fixtures";
import { loadApp } from "./loadApp";

loadApp();

/** Repart d'un téléphone vide, avec un compte connecté. */
export const signIn = async () => {
    sheetStore.clear();
    await storage.set("auth_token", "jeton");
    await storage.set("auth_user", JSON.stringify(user));
};

export const open = async (url: string, screenId: string) => {
    const app = await renderRouter("./app", { initialUrl: url });
    await screen.findByTestId(screenId);
    return app;
};

export const press = async (role: "button" | "checkbox" | "radio", name: string | RegExp) => fireEvent.press(await screen.findByRole(role, { name }));

export const type = async (label: string | RegExp, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);
