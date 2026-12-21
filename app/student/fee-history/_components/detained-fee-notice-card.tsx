import { IconAlertTriangle, IconLock } from "@tabler/icons-react";

interface DetainedFeeNoticeCardProps {
  currentSemesterCount: number;
  nextSemesterCount: number;
  hasPaidCurrentSemester: boolean;
  detainRemark: string;
  isNextSemesterOpen: boolean;
}

export function DetainedFeeNoticeCard({
  currentSemesterCount,
  nextSemesterCount,
  hasPaidCurrentSemester,
  detainRemark,
  isNextSemesterOpen,
}: DetainedFeeNoticeCardProps) {
  return (
    <div className="bg-white border border-rose-200 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-rose-100 pb-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
            <IconLock className="h-5 w-5 text-rose-600" />
            {isNextSemesterOpen
              ? `Semester ${nextSemesterCount} Admission Blocked`
              : "Next Semester Admission On Hold"}
          </h3>
          <p className="text-slate-500 text-xs font-medium">
            {isNextSemesterOpen
              ? `Semester ${nextSemesterCount} admission is currently open, but your profile is marked as Detained.`
              : "Your profile is currently marked as Detained by the college administration."}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-3 py-1 bg-rose-50 text-rose-700 border border-rose-200 rounded-full text-xs font-bold uppercase tracking-wider self-start sm:self-auto">
          <IconAlertTriangle className="h-3.5 w-3.5" />
          Detained
        </span>
      </div>

      {detainRemark && (
        <div className="bg-rose-50/70 border border-rose-200/80 rounded-xl p-4 flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
            Detention Remark from Administration
          </span>
          <p className="text-xs font-semibold text-rose-900 leading-relaxed">
            {detainRemark}
          </p>
        </div>
      )}

      <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-4 text-xs text-slate-600 leading-relaxed flex flex-col gap-1.5">
        <p>
          You cannot take admission or pay fees for{" "}
          <strong className="text-slate-800">
            Semester {nextSemesterCount}
          </strong>{" "}
          until you pass your failed semester examination and an administrator
          removes the detain flag from your record.
        </p>
        {!hasPaidCurrentSemester && (
          <p className="text-slate-700 font-medium">
            Note: Any pending fee for your current{" "}
            <strong>Semester {currentSemesterCount}</strong> can still be paid
            using the card above/alongside.
          </p>
        )}
      </div>
    </div>
  );
}
