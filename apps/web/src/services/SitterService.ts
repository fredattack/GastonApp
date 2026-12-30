import { createSitterService } from "@gastonapp/shared/api/sitter";
import axiosClient from "../providers/apiClientProvider/axiosClient";

export type { SitterLink, SitterSheet } from "@gastonapp/shared/api/sitter";

export const sitterService = createSitterService(axiosClient);
