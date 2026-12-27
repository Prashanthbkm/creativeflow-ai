import "server-only";
import { createFalClient } from "@fal-ai/client";
export const agent = createFalClient({credentials: () => process.env.FAL_KEY ?? ""}).agent;
