import { configure } from "@testing-library/react-native";

/** Une seconde ne suffit pas toujours sur un ordinateur occupé. Un essai qui réussit n'attend pas plus longtemps. */
configure({ asyncUtilTimeout: 5_000 });
jest.setTimeout(20_000);
