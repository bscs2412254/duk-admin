import { apiRoute } from "@/lib/api";
import { csvResponse } from "@/lib/csv";
import { IMPORT_TEMPLATE } from "@/lib/services/import";

/** GET /api/import/template: CSV template for importing the paper register. */
export const GET = apiRoute("admin", async () => csvResponse("patient-import-template.csv", "﻿" + IMPORT_TEMPLATE));
