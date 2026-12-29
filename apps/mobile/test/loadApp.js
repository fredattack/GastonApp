/* global __dirname, beforeAll */
import { readdirSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "../app");

/**
 * Charge tous les écrans avant le premier test. Sans cela, le premier test d'un fichier paie seul leur chargement
 * quand le cache est froid, et peut dépasser son délai.
 */
export const loadApp = () =>
    beforeAll(() => {
        readdirSync(APP, { recursive: true, encoding: "utf8" })
            .filter((file) => file.endsWith(".tsx"))
            .forEach((file) => require(join(APP, file)));
    }, 120_000);
