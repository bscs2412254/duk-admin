import type { Actor } from "@/lib/auth/current-user";
import type { getPatient } from "@/lib/services/patients";
import type { DoctorOption } from "@/components/forms/clinical-forms";

export interface TabProps {
  user: Actor;
  patient: Awaited<ReturnType<typeof getPatient>>;
  doctors: DoctorOption[];
  today: string;
  minDateTime: string;
  canWrite: boolean;
  canDelete: boolean;
  sp: Record<string, string | undefined>;
}
