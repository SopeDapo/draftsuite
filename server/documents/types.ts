import type { z } from "zod";
import type { businessProfileInputSchema } from "./validation";
export type BusinessProfileData = z.infer<typeof businessProfileInputSchema>;
