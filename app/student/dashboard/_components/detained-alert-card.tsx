import { IconAlertTriangle, IconBan } from "@tabler/icons-react";
import type { DashboardStudent } from "../lib/types";

interface DetainedAlertCardProps {
  student: DashboardStudent;
}

export function DetainedAlertCard({ student }: DetainedAlertCardProps) {
  if (!student.isDetained) {
    return null;
  }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-rose-50 via-red-50 to-rose-100 border border-rose-200/80 p-6 sm:p-8 shadow-sm">
      <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <div className="h-14 w-14 bg-rose-600 text-white rounded-2xl flex items-center justify-center shrink-0 shadow-lg shadow-rose-600/20">
          <IconBan className="h-7 w-7" />
        </div>
        <div className="flex flex-col gap-2 flex-grow">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-600/10 border border-rose-600/20 text-rose-700 text-xs font-extrabold uppercase tracking-widest rounded-full w-fit">
            <IconAlertTriangle className="h-3.5 w-3.5" />
            Academic Detention Notice
          </div>
          <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
            Next Semester Admission Is Currently On Hold
          </h2>
          <p className="text-slate-700 text-xs sm:text-sm font-medium leading-relaxed max-w-3xl">
            Your profile is marked as <strong>Detained</strong> for{" "}
            <strong>Semester {student.currentSemesterCount}</strong>. You will
            not be able to take admission to Semester{" "}
            {student.currentSemesterCount + 1} until you clear your semester
            examination and the college administration removes the detain flag.
          </p>
          {student.detainRemark && (
            <div className="mt-1 bg-white/80 border border-rose-200 rounded-xl px-4 py-2.5 text-xs">
              <span className="font-bold text-rose-700 uppercase tracking-wider text-[10px] block">
                Administration Remark
              </span>
              <span className="font-semibold text-slate-800">
                {student.detainRemark}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
