"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { AdmittedStudentTable, StudentRemarkTable } from "@/lib/db/schema";
import {
  type DetainStudentsSchema,
  detainStudentsSchema,
  type RemoveDetentionSchema,
  removeDetentionSchema,
} from "./zod-type/detain-student-type";

async function getAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return { success: false as const, message: "Unauthorized" };
  }

  if (session.user.role !== "admin" && session.user.role !== "superAdmin") {
    return { success: false as const, message: "Forbidden" };
  }

  return { success: true as const, data: session };
}

function revalidateDetentionPaths() {
  revalidatePath("/student-records");
  revalidatePath("/promote-students");
  revalidatePath("/semester-admission-open");
  revalidatePath("/student/dashboard");
  revalidatePath("/student/fee-history");
  revalidatePath("/student/profile");
}

/**
 * Mark one or more non-passed, non-detained students as Detained with a remark,
 * and append an audit entry to StudentRemarkTable for historical tracking.
 */
export async function detainStudents(payload: DetainStudentsSchema) {
  try {
    const session = await getAdminSession();
    if (!session.success) {
      return session;
    }

    const parsed = detainStudentsSchema.safeParse(payload);
    if (!parsed.success) {
      const errorMsg = parsed.error.issues.map((i) => i.message).join(", ");
      return { success: false as const, message: errorMsg };
    }

    const uniqueIds = Array.from(new Set(parsed.data.studentIds));
    const remarkText = parsed.data.detainRemark;

    const eligibleStudents = await db.query.AdmittedStudentTable.findMany({
      where: and(
        inArray(AdmittedStudentTable.id, uniqueIds),
        eq(AdmittedStudentTable.isPassed, false),
        eq(AdmittedStudentTable.isDetained, false),
      ),
      columns: { id: true, currentSemesterCount: true },
    });

    if (eligibleStudents.length === 0) {
      return {
        success: false as const,
        message:
          "None of the selected students can be detained (already detained or passed).",
      };
    }

    const eligibleIds = eligibleStudents.map((s) => s.id);
    const now = new Date();

    await db.transaction(async (tx) => {
      await tx
        .update(AdmittedStudentTable)
        .set({ isDetained: true, detainRemark: remarkText, updatedAt: now })
        .where(inArray(AdmittedStudentTable.id, eligibleIds));

      await tx
        .insert(StudentRemarkTable)
        .values(
          eligibleStudents.map((student) => ({
            studentId: student.id,
            remarkBy: session.data.user.id,
            remarkType: "Academic",
            importance: "High",
            remark: `[DETAINED | Sem ${student.currentSemesterCount}] ${remarkText}`,
          })),
        );
    });

    revalidateDetentionPaths();

    return {
      success: true as const,
      data: { detainedCount: eligibleIds.length },
      message: `Marked ${eligibleIds.length} student${eligibleIds.length !== 1 ? "s" : ""} as Detained.`,
    };
  } catch (error) {
    console.error("[detainStudents] Error:", error);
    return {
      success: false as const,
      message: "Something went wrong while detaining students.",
    };
  }
}

/**
 * Remove the detained flag from one or more detained students, clear detainRemark,
 * and append a clearance audit entry to StudentRemarkTable.
 */
export async function removeStudentsDetention(payload: RemoveDetentionSchema) {
  try {
    const session = await getAdminSession();
    if (!session.success) {
      return session;
    }

    const parsed = removeDetentionSchema.safeParse(payload);
    if (!parsed.success) {
      const errorMsg = parsed.error.issues.map((i) => i.message).join(", ");
      return { success: false as const, message: errorMsg };
    }

    const uniqueIds = Array.from(new Set(parsed.data.studentIds));
    const clearanceNote =
      parsed.data.clearanceRemark?.trim() ||
      "Cleared after passing semester examination";

    const detainedStudents = await db.query.AdmittedStudentTable.findMany({
      where: and(
        inArray(AdmittedStudentTable.id, uniqueIds),
        eq(AdmittedStudentTable.isDetained, true),
      ),
      columns: { id: true, currentSemesterCount: true },
    });

    if (detainedStudents.length === 0) {
      return {
        success: false as const,
        message: "None of the selected students are currently detained.",
      };
    }

    const detainedIds = detainedStudents.map((s) => s.id);
    const now = new Date();

    await db.transaction(async (tx) => {
      await tx
        .update(AdmittedStudentTable)
        .set({ isDetained: false, detainRemark: "", updatedAt: now })
        .where(inArray(AdmittedStudentTable.id, detainedIds));

      await tx
        .insert(StudentRemarkTable)
        .values(
          detainedStudents.map((student) => ({
            studentId: student.id,
            remarkBy: session.data.user.id,
            remarkType: "Academic",
            importance: "Low",
            remark: `[DETENTION CLEARED | Sem ${student.currentSemesterCount}] ${clearanceNote}`,
          })),
        );
    });

    revalidateDetentionPaths();

    return {
      success: true as const,
      data: { clearedCount: detainedIds.length },
      message: `Removed detention for ${detainedIds.length} student${detainedIds.length !== 1 ? "s" : ""}.`,
    };
  } catch (error) {
    console.error("[removeStudentsDetention] Error:", error);
    return {
      success: false as const,
      message: "Something went wrong while removing detention.",
    };
  }
}
