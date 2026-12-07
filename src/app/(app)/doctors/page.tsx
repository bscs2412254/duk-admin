import type { Metadata } from "next";
import { Stethoscope } from "lucide-react";
import { requireUser } from "@/lib/auth/current-user";
import { listDoctors } from "@/lib/services/doctors";
import { can } from "@/lib/permissions";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { Table, TBody, THead, Td, Th } from "@/components/ui/table";
import { FilterBar, FilterSelect } from "@/components/filter-bar";
import { DoctorDialogButton } from "@/components/forms/admin-forms";
import { ConfirmAction } from "@/components/confirm-action";
import { deleteDoctorAction } from "@/actions/admin";

export const metadata: Metadata = { title: "Doctors" };

export default async function DoctorsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const doctors = await listDoctors(user, { search: sp.search, includeInactive: sp.show === "all" });
  return (
    <>
      <PageHeader title="Doctors" description="Doctors and specialists the Centre's patients visit." actions={can(user.role, "write") && <DoctorDialogButton />} />
      <Card>
        <FilterBar action="/doctors" searchValue={sp.search} searchPlaceholder="Name, specialty or hospital" clearHref="/doctors">
          <FilterSelect label="Show" name="show" value={sp.show ?? "active"} options={[{ value: "active", label: "Active only" }, { value: "all", label: "Active & inactive" }]} />
        </FilterBar>
        {doctors.length === 0 ? (
          <EmptyState icon={<Stethoscope className="size-6" />} title="No doctors found" />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Name</Th>
                <Th>Specialty</Th>
                <Th>Hospital / clinic</Th>
                <Th>Phone</Th>
                <Th>Appointments</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </THead>
            <TBody>
              {doctors.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <Td className="font-semibold text-slate-900">{d.name}</Td>
                  <Td>{d.specialty}</Td>
                  <Td>{d.hospital}</Td>
                  <Td>{d.phone ?? "—"}</Td>
                  <Td>{d._count.appointments}</Td>
                  <Td>{d.active ? <Badge tone="green">Active</Badge> : <Badge>Inactive</Badge>}</Td>
                  <Td>
                    <div className="flex justify-end gap-1">
                      {can(user.role, "write") && <DoctorDialogButton doctorId={d.id} initial={{ name: d.name, specialty: d.specialty, hospital: d.hospital, phone: d.phone ?? "", active: d.active }} />}
                      {can(user.role, "delete") && (
                        <ConfirmAction
                          action={deleteDoctorAction.bind(null, d.id)}
                          title="Delete doctor?"
                          description={d._count.appointments ? `${d.name} has ${d._count.appointments} appointment(s) on record and cannot be deleted. Edit the doctor and untick "Active" instead.` : `Delete ${d.name}?`}
                          iconOnly
                        />
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}
