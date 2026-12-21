"use client";

import { format } from "date-fns";
import { AlertTriangleIcon, ShieldAlertIcon, ShieldCheckIcon } from "lucide-react";
import { useGetActiveSubjects } from "@/app/(departments)/enrolled-student/query/get-active-subjects";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetainStudentDialog } from "./detain-student-dialog";
import { EditStudentDialog } from "./edit-student-dialog";
import { RemoveDetainDialog } from "./remove-detain-dialog";

interface StudentExpandedDetailsProps {
  student: any;
}

export function StudentExpandedDetails({
  student,
}: StudentExpandedDetailsProps) {
  const { data: subjects = [] } = useGetActiveSubjects();

  const formattedDOB = student.DOB
    ? format(new Date(student.DOB), "PPP")
    : "N/A";

  const getSubLabel = (idOrArr: any) => {
    const id = Array.isArray(idOrArr) ? idOrArr[0] : idOrArr;
    if (!id) {
      return "N/A";
    }
    const sub = subjects.find((s) => s.id === id);
    return sub ? `${sub.name} (${sub.code})` : "N/A";
  };

  const remarks: Array<{
    id: string;
    remarkType: string;
    importance: string;
    remark: string;
    createdAt: string | Date;
  }> = Array.isArray(student.remarks) ? student.remarks : [];

  const detainCount = remarks.filter((r) =>
    r.remark.startsWith("[DETAINED"),
  ).length;
  const clearedCount = remarks.filter((r) =>
    r.remark.startsWith("[DETENTION CLEARED"),
  ).length;

  return (
    <div className="p-4 bg-muted/30 border rounded-lg gap-6 flex flex-col animate-in fade-in slide-in-from-top-1 duration-200">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Detailed Profile
          </h3>
          <p className="text-xs text-muted-foreground">
            Detailed personal, academic, subject, and contact records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!student.isPassed && !student.isDetained && (
            <DetainStudentDialog
              students={[
                {
                  id: student.id,
                  name: student.name,
                  collegeRoll: student.collegeRoll,
                  currentSemesterCount: student.currentSemesterCount,
                },
              ]}
              trigger={
                <Button size="sm" variant="destructive">
                  <ShieldAlertIcon data-icon="inline-start" />
                  Detain Student
                </Button>
              }
            />
          )}
          {student.isDetained && (
            <RemoveDetainDialog
              students={[
                {
                  id: student.id,
                  name: student.name,
                  collegeRoll: student.collegeRoll,
                  detainRemark: student.detainRemark,
                },
              ]}
              trigger={
                <Button size="sm" variant="outline">
                  <ShieldCheckIcon data-icon="inline-start" />
                  Remove Detain
                </Button>
              }
            />
          )}
          <EditStudentDialog student={student} />
        </div>
      </div>

      {student.isDetained && (
        <Alert variant="destructive">
          <AlertTriangleIcon />
          <AlertTitle>Student is Currently Detained</AlertTitle>
          <AlertDescription>
            {student.detainRemark || "No detain remark provided."}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Personal Details Card */}
        <div className="space-y-3 bg-card p-3 rounded-md border shadow-sm">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b pb-1.5">
            Personal Details
          </h4>
          <div className="grid grid-cols-2 gap-y-2 text-xs">
            <span className="text-muted-foreground">Father's Name:</span>
            <span className="font-medium text-foreground">
              {student.fathersName || "N/A"}
            </span>

            <span className="text-muted-foreground">Mother's Name:</span>
            <span className="font-medium text-foreground">
              {student.mothersName || "N/A"}
            </span>

            <span className="text-muted-foreground">Date of Birth:</span>
            <span className="font-medium text-foreground">{formattedDOB}</span>

            <span className="text-muted-foreground">Gender:</span>
            <span className="font-medium text-foreground">
              {student.gender || "N/A"}
            </span>

            <span className="text-muted-foreground">Aadhar Number:</span>
            <span className="font-medium font-mono text-foreground">
              {student.AadharNumber || "N/A"}
            </span>

            <span className="text-muted-foreground">Religion:</span>
            <span className="font-medium text-foreground">
              {student.religion || "N/A"}
            </span>

            <span className="text-muted-foreground">Caste / Category:</span>
            <span className="font-medium text-foreground">
              {student.caste || "N/A"}
            </span>

            <span className="text-muted-foreground">Minority:</span>
            <span className="font-medium text-foreground">
              {student.isMinority ? "Yes" : "No"}
            </span>
          </div>
        </div>

        {/* Contact Details Card */}
        <div className="space-y-3 bg-card p-3 rounded-md border shadow-sm">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b pb-1.5">
            Contact Details
          </h4>
          <div className="grid grid-cols-2 gap-y-2 text-xs">
            <span className="text-muted-foreground">Phone:</span>
            <span className="font-medium text-foreground">
              {student.phone || "N/A"}
            </span>

            <span className="text-muted-foreground">Email:</span>
            <span
              className="font-medium text-foreground truncate block max-w-[150px]"
              title={student.email}
            >
              {student.email || "N/A"}
            </span>

            <span className="text-muted-foreground">City:</span>
            <span className="font-medium text-foreground">
              {student.city || "N/A"}
            </span>

            <span className="text-muted-foreground">District:</span>
            <span className="font-medium text-foreground">
              {student.district || "N/A"}
            </span>

            <span className="text-muted-foreground">State:</span>
            <span className="font-medium text-foreground">
              {student.state || "N/A"}
            </span>

            <span className="text-muted-foreground">Pin Code:</span>
            <span className="font-medium text-foreground">
              {student.pinCode || "N/A"}
            </span>
          </div>
        </div>

        {/* Academic Details Card */}
        <div className="space-y-3 bg-card p-3 rounded-md border shadow-sm">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b pb-1.5">
            Academic & Identity Records
          </h4>
          <div className="grid grid-cols-2 gap-y-2 text-xs">
            <span className="text-muted-foreground">UAN:</span>
            <span className="font-medium font-mono text-foreground">
              {student.UAN || "N/A"}
            </span>

            <span className="text-muted-foreground">Admission Type:</span>
            <span className="font-medium text-foreground">
              {student.admissionType || "N/A"}
            </span>

            <span className="text-muted-foreground">ABC ID:</span>
            <span className="font-medium font-mono text-foreground">
              {student.ABCID || "N/A"}
            </span>

            <span className="text-muted-foreground">Reg Number:</span>
            <span className="font-medium font-mono text-foreground">
              {student.registrationNumber || "N/A"}
            </span>

            <span className="text-muted-foreground">Univ Roll:</span>
            <span className="font-medium font-mono text-foreground">
              {student.universityRoll || "N/A"}
            </span>

            <span className="text-muted-foreground">College Roll:</span>
            <span className="font-medium font-mono text-foreground">
              {student.collegeRoll || "N/A"}
            </span>
          </div>
        </div>

        {/* Assigned Subjects Card */}
        <div className="space-y-3 bg-card p-3 rounded-md border shadow-sm">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground border-b pb-1.5">
            Assigned Subjects
          </h4>
          <div className="grid grid-cols-2 gap-y-2 text-xs">
            <span className="text-muted-foreground font-semibold">MJC (Major):</span>
            <span className="font-medium text-foreground truncate" title={getSubLabel(student.subMJC)}>
              {getSubLabel(student.subMJC)}
            </span>

            <span className="text-muted-foreground">MIC (Minor):</span>
            <span className="font-medium text-foreground truncate" title={getSubLabel(student.subMIC)}>
              {getSubLabel(student.subMIC)}
            </span>

            <span className="text-muted-foreground">MDC:</span>
            <span className="font-medium text-foreground truncate" title={getSubLabel(student.subMDC)}>
              {getSubLabel(student.subMDC)}
            </span>

            <span className="text-muted-foreground">AEC:</span>
            <span className="font-medium text-foreground truncate" title={getSubLabel(student.subAEC)}>
              {getSubLabel(student.subAEC)}
            </span>

            <span className="text-muted-foreground">SEC:</span>
            <span className="font-medium text-foreground truncate" title={getSubLabel(student.subSEC)}>
              {getSubLabel(student.subSEC)}
            </span>

            <span className="text-muted-foreground">VAC:</span>
            <span className="font-medium text-foreground truncate" title={getSubLabel(student.subVAC)}>
              {getSubLabel(student.subVAC)}
            </span>
          </div>
        </div>
      </div>

      {/* Detention & Remark Audit History */}
      {remarks.length > 0 && (
        <div className="flex flex-col gap-3 bg-card p-3 rounded-md border shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Detention &amp; Remark History
            </h4>
            <div className="flex items-center gap-2">
              <Badge variant="destructive">
                Detained: {detainCount} {detainCount === 1 ? "time" : "times"}
              </Badge>
              <Badge variant="secondary">
                Cleared: {clearedCount} {clearedCount === 1 ? "time" : "times"}
              </Badge>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {remarks.map((entry) => {
              const isDetainEntry = entry.remark.startsWith("[DETAINED");
              const isClearEntry = entry.remark.startsWith("[DETENTION CLEARED");
              return (
                <div
                  key={entry.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-md border bg-muted/20 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge
                      variant={
                        isDetainEntry
                          ? "destructive"
                          : isClearEntry
                            ? "secondary"
                            : "outline"
                      }
                    >
                      {isDetainEntry
                        ? "Detained"
                        : isClearEntry
                          ? "Cleared"
                          : entry.remarkType}
                    </Badge>
                    <span className="text-foreground break-words">
                      {entry.remark}
                    </span>
                  </div>
                  <span className="text-muted-foreground shrink-0 font-mono">
                    {format(new Date(entry.createdAt), "dd MMM yyyy, p")}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
