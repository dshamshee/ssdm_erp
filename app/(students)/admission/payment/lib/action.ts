"use server";

import { createId } from "@paralleldrive/cuid2";
import { and, eq, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  AdmittedStudentTable,
  admissionOpenTable,
  batchTable,
  EnrolledStudentTable,
  StudentFeePaymentTable,
  semesterAdmissionOpenTable,
  subjectTable,
} from "@/lib/db/schema";
import { GcmPgEncryption } from "@/lib/getepay-encrypt";
import {
  sanitizeForGateway,
  safeJsonParse,
} from "@/lib/sanitize-for-gateway";

type StudentRecord = typeof AdmittedStudentTable.$inferSelect;

/**
 * Validate whether a student is eligible to pay for targetSemesterCount.
 * Detained students can pay pending current-semester fees, but cannot pay
 * for next-semester admission until the detain flag is removed.
 */
async function validateSemesterPaymentTarget(
  student: StudentRecord,
  targetSemesterCount: number,
) {
  if (student.isPassed) {
    return {
      ok: false as const,
      error: {
        success: false as const,
        message: "You have already completed and passed this course.",
      },
    };
  }

  if (!student.isActive) {
    return {
      ok: false as const,
      error: {
        success: false as const,
        message:
          "Your student profile is currently inactive. Please contact the college administration.",
      },
    };
  }

  if (
    targetSemesterCount < 1 ||
    targetSemesterCount > student.currentSemesterCount + 1
  ) {
    return {
      ok: false as const,
      error: {
        success: false as const,
        message: "Invalid semester selected for fee payment.",
      },
    };
  }

  if (
    student.isDetained &&
    targetSemesterCount > student.currentSemesterCount
  ) {
    return {
      ok: false as const,
      error: {
        success: false as const,
        isDetained: true,
        detainRemark: student.detainRemark || "",
        studentName: student.name,
        targetSemesterCount,
        message: `You are currently marked as Detained and cannot take admission to Semester ${targetSemesterCount}.`,
      },
    };
  }

  const batch = await db.query.batchTable.findFirst({
    where: eq(batchTable.id, student.batchId),
    with: { course: true },
  });

  if (!batch) {
    return {
      ok: false as const,
      error: {
        success: false as const,
        message: "Batch fee information not found.",
      },
    };
  }

  const maxSemester = (batch.course?.duration ?? 4) * 2;
  if (targetSemesterCount > maxSemester) {
    return {
      ok: false as const,
      error: {
        success: false as const,
        message: "Target semester exceeds the maximum course duration.",
      },
    };
  }

  return { ok: true as const, batch };
}

export async function getStudentPaymentDetails(params: {
  uan?: string;
  studentId?: string;
  semesterCount?: number;
}) {
  try {
    const { uan, studentId, semesterCount } = params;
    const targetSemesterCount = semesterCount ?? 1;
    if (!uan && !studentId) {
      return { success: false, message: "Missing student identifier." };
    }

    // Find student
    const student = await db.query.AdmittedStudentTable.findFirst({
      where: studentId
        ? eq(AdmittedStudentTable.id, studentId)
        : eq(AdmittedStudentTable.UAN, uan!),
    });

    if (!student) {
      return { success: false, message: "Student record not found." };
    }

    // Check if successful payment exists for semesterCount = targetSemesterCount
    const existingSuccessfulPayment =
      await db.query.StudentFeePaymentTable.findFirst({
        where: and(
          eq(StudentFeePaymentTable.studentId, student.id),
          eq(StudentFeePaymentTable.semesterCount, targetSemesterCount),
          eq(StudentFeePaymentTable.status, "Success"),
        ),
      });

    if (existingSuccessfulPayment) {
      return {
        success: true,
        isAlreadyPaid: true,
        student,
        payment: existingSuccessfulPayment,
      };
    }

    const validation = await validateSemesterPaymentTarget(
      student,
      targetSemesterCount,
    );
    if (!validation.ok) {
      return validation.error;
    }

    const { batch } = validation;

    const tuitionFee = batch.perSemesterFee;

    // Check if student has practical subjects
    const allSubjectIds = [
      student.subMJC,
      ...(student.subMIC || []),
      ...(student.subMDC || []),
      ...(student.subAEC || []),
      ...(student.subSEC || []),
      ...(student.subVAC || []),
    ].filter(Boolean) as string[];

    let hasPractical = false;
    if (allSubjectIds.length > 0) {
      const subjects = await db
        .select({ hasPractical: subjectTable.hasPractical })
        .from(subjectTable)
        .where(inArray(subjectTable.id, allSubjectIds));

      hasPractical = subjects.some((s) => s.hasPractical === true);
    }

    // Fetch admission window details for practical fee check (semester 1)
    const admissionOpen = await db.query.admissionOpenTable.findFirst({
      where: eq(admissionOpenTable.batchId, student.batchId),
    });

    let practicalFee = 0;
    let lateFee = 0;

    if (targetSemesterCount > 1) {
      // Fetch semester admission open details
      const semesterAdmission =
        await db.query.semesterAdmissionOpenTable.findFirst({
          where: and(
            eq(
              semesterAdmissionOpenTable.academicSessionId,
              batch.academicSessionId,
            ),
            eq(semesterAdmissionOpenTable.semesterCount, targetSemesterCount),
          ),
        });

      if (!semesterAdmission) {
        return {
          success: false,
          message: `Semester ${targetSemesterCount} admission is not open yet.`,
        };
      }

      // Practical fee from semester admission record
      practicalFee = hasPractical
        ? (semesterAdmission.practicalFee ?? admissionOpen?.practicalFee ?? 600)
        : 0;

      // Late fee check
      const currentDate = new Date();
      currentDate.setHours(0, 0, 0, 0);
      const [endYear, endMonth, endDay] = semesterAdmission.endDate
        .split("-")
        .map(Number);
      const standardEndDate = new Date(endYear, endMonth - 1, endDay);
      if (currentDate > standardEndDate) {
        lateFee = semesterAdmission.lateFee ?? 0;
      }
    } else {
      // Semester 1: practical fee from admission open table
      practicalFee = hasPractical ? (admissionOpen?.practicalFee ?? 600) : 0;

      if (admissionOpen) {
        const currentDate = new Date();
        currentDate.setHours(0, 0, 0, 0);
        const [endYear, endMonth, endDay] = admissionOpen.endDate
          .split("-")
          .map(Number);
        const standardEndDate = new Date(endYear, endMonth - 1, endDay);
        // If current date is past standard end date, charge late fee
        if (currentDate > standardEndDate && admissionOpen.lateFee) {
          lateFee = admissionOpen.lateFee;
        }
      }
    }

    const totalAmount = tuitionFee + practicalFee + lateFee;

    // Check for any pending payments to show
    const existingPendingPayment =
      await db.query.StudentFeePaymentTable.findFirst({
        where: and(
          eq(StudentFeePaymentTable.studentId, student.id),
          eq(StudentFeePaymentTable.semesterCount, targetSemesterCount),
          eq(StudentFeePaymentTable.status, "Pending"),
        ),
        orderBy: (table, { desc }) => [desc(table.createdAt)],
      });

    return {
      success: true,
      isAlreadyPaid: false,
      student,
      fees: { tuitionFee, practicalFee, lateFee, totalAmount },
      pendingPayment: existingPendingPayment || null,
    };
  } catch (error) {
    console.error("[getStudentPaymentDetails] Error:", error);
    return {
      success: false,
      message: "Something went wrong while fetching payment details.",
    };
  }
}

export async function initiatePayment(params: {
  studentId: string;
  tuitionFee: number;
  practicalFee: number;
  lateFee: number;
  semesterCount?: number;
}) {
  try {
    const { studentId, tuitionFee, practicalFee, lateFee, semesterCount } =
      params;
    const targetSemesterCount = semesterCount ?? 1;

    const student = await db.query.AdmittedStudentTable.findFirst({
      where: eq(AdmittedStudentTable.id, studentId),
    });

    if (!student) {
      return { success: false, message: "Student record not found." };
    }

    const existingSuccessfulPayment =
      await db.query.StudentFeePaymentTable.findFirst({
        where: and(
          eq(StudentFeePaymentTable.studentId, student.id),
          eq(StudentFeePaymentTable.semesterCount, targetSemesterCount),
          eq(StudentFeePaymentTable.status, "Success"),
        ),
      });

    if (existingSuccessfulPayment) {
      return {
        success: false,
        message: `Fee for Semester ${targetSemesterCount} has already been paid.`,
      };
    }

    const validation = await validateSemesterPaymentTarget(
      student,
      targetSemesterCount,
    );
    if (!validation.ok) {
      return validation.error;
    }

    const { batch } = validation;

    if (targetSemesterCount > 1) {
      const semesterAdmission =
        await db.query.semesterAdmissionOpenTable.findFirst({
          where: and(
            eq(
              semesterAdmissionOpenTable.academicSessionId,
              batch.academicSessionId,
            ),
            eq(semesterAdmissionOpenTable.semesterCount, targetSemesterCount),
          ),
        });

      if (!semesterAdmission) {
        return {
          success: false,
          message: `Semester ${targetSemesterCount} admission is not open yet.`,
        };
      }
    }

    const totalAmount = tuitionFee + practicalFee + lateFee;

    // Setup GetEpay configurations
    const mid = process.env.GETEPAY_MID;
    const terminalId = process.env.GETEPAY_TERMINAL_ID;
    const getepayKey = process.env.GETEPAY_KEY;
    const getepayIv = process.env.GETEPAY_IV;
    const getepayUrl = process.env.GETEPAY_URL;
    const returnUrl =
      process.env.GETEPAY_RETURN_URL ||
      "http://localhost:3000/api/payments/redirect";
    const callbackUrl =
      process.env.GETEPAY_CALLBACK_URL ||
      "http://localhost:3000/api/payments/callback";

    if (!mid || !terminalId || !getepayKey || !getepayIv || !getepayUrl) {
      return {
        success: false,
        message:
          "GetEpay credentials are not properly configured in the system environment.",
      };
    }

    // 1. Create a unique Transaction ID and CUID payment ID
    const paymentId = createId();
    const txnId = `TXN-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

    // 2. Insert record in student_fee_payment
    await db
      .insert(StudentFeePaymentTable)
      .values({
        id: paymentId,
        studentId: student.id,
        semesterCount: targetSemesterCount,
        amount: totalAmount,
        paymentMode: "Online",
        transactionId: txnId,
        status: "Pending",
      });

    // Build return and callback URLs appending paymentId query parameter
    const buildUrlWithPaymentId = (baseUrl: string, id: string) => {
      try {
        const u = new URL(baseUrl);
        u.searchParams.set("paymentId", id);
        return u.toString();
      } catch {
        return `${baseUrl}?paymentId=${id}`;
      }
    };

    const finalReturnUrl = buildUrlWithPaymentId(returnUrl, paymentId);
    const finalCallbackUrl = buildUrlWithPaymentId(callbackUrl, paymentId);

    // Sanitize student details for gateway compatibility (strip non-ASCII)
    const safeName = sanitizeForGateway(student.name || "Student");
    const safePhone = sanitizeForGateway(student.phone || "");
    const safeEmail = sanitizeForGateway(student.email || "");

    // 3. Prepare payload for GetEpay
    const payloadJson = {
      mid: String(mid).trim(),
      terminalId: String(terminalId).trim(),
      amount: String(totalAmount.toFixed(2)),
      merchantTransactionId: txnId,
      merchantOrderNo: paymentId,
      transactionDate: new Date().toISOString(),
      ru: finalReturnUrl,
      callbackUrl: finalCallbackUrl,
      currency: "INR",
      paymentMode: "ALL",
      bankId: "455",
      txnType: "single",
      productType: "IPG",
      txnNote: `Payment for ${safeName} - ${paymentId}`,
      udf1: safePhone,
      udf2: safeEmail,
      udf3: safeName,
      udf4: "",
      udf5: "",
      udf6: "",
      udf7: "",
      udf8: "",
      udf9: "",
      udf10: "",
    };

    console.log("[initiatePayment] GetEpay Payload:", payloadJson);

    // 4. Encrypt payload
    const isProduction = process.env.NODE_ENV === "production";
    const encryptor = new GcmPgEncryption(getepayIv, getepayKey, isProduction);
    const ciphertext = await encryptor.encrypt(JSON.stringify(payloadJson));

    // 5. POST to GetEpay generateInvoice
    const response = await fetch(getepayUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mid: String(mid).trim(),
        terminalId: String(terminalId).trim(),
        req: ciphertext,
      }),
    });

    if (!response.ok) {
      throw new Error(
        `GetEpay invoice request failed with HTTP ${response.status}`,
      );
    }

    const resJson = await response.json();
    console.log("[initiatePayment] GetEpay API Raw Response:", resJson);

    const isSuccessStatus = (status: any) =>
      String(status || "")
        .trim()
        .toLowerCase() === "success";

    if (resJson && isSuccessStatus(resJson.status) && resJson.response) {
      // Decrypt response
      const decryptedText = await encryptor.decrypt(resJson.response);
      const decrypted = safeJsonParse(decryptedText);
      console.log("[initiatePayment] Decrypted GetEpay Response:", decrypted);
      // console.log(decrypted)

      if (decrypted && decrypted.paymentUrl) {
        return { success: true, paymentUrl: decrypted.paymentUrl, paymentId };
      } else {
        if (!isProduction) {
          console.warn(
            "[initiatePayment] GetEpay Sandbox returned validation error. Redirecting to Sandbox Bypass Checkout.",
          );
          return {
            success: true,
            paymentUrl: `/admission/payment/mock-checkout?paymentId=${paymentId}`,
            paymentId,
            isMock: true,
          };
        }
        return {
          success: false,
          message:
            decrypted.message || "GetEpay returned an error in the response.",
        };
      }
    } else {
      if (!isProduction) {
        console.warn(
          "[initiatePayment] GetEpay Sandbox API failed. Redirecting to Sandbox Bypass Checkout.",
        );
        return {
          success: true,
          paymentUrl: `/admission/payment/mock-checkout?paymentId=${paymentId}`,
          paymentId,
          isMock: true,
        };
      }
      return {
        success: false,
        message:
          resJson.message || "Failed to initiate payment invoice request.",
      };
    }
  } catch (error) {
    console.error("[initiatePayment] Error:", error);
    return {
      success: false,
      message: "Something went wrong while initiating payment.",
    };
  }
}

export async function simulateCallback(params: {
  paymentId: string;
  status: "SUCCESS" | "FAILED";
}) {
  try {
    const { paymentId, status } = params;

    const payment = await db.query.StudentFeePaymentTable.findFirst({
      where: eq(StudentFeePaymentTable.id, paymentId),
    });

    if (!payment) {
      return { success: false, message: "Payment record not found in system." };
    }

    const mid = process.env.GETEPAY_MID || "108";
    const getepayKey = process.env.GETEPAY_KEY;
    const getepayIv = process.env.GETEPAY_IV;

    if (!getepayKey || !getepayIv) {
      throw new Error(
        "Missing GetEpay encryption keys in system configuration.",
      );
    }

    const mockResponse = {
      mid,
      merchantOrderNo: paymentId,
      txnStatus: status,
      getepayTxnId: `BANK-MOCK-${Date.now()}`,
      paymentMode: "Online",
      txnAmount: String(Number(payment.amount).toFixed(2)),
    };

    const isProduction = process.env.NODE_ENV === "production";
    const encryptor = new GcmPgEncryption(getepayIv, getepayKey, isProduction);
    const encryptedText = await encryptor.encrypt(JSON.stringify(mockResponse));

    // Derive base URL from dedicated env vars, then NEXT_PUBLIC_APP_URL
    const getBaseUrl = () => {
      if (process.env.GETEPAY_RETURN_URL) {
        try {
          const u = new URL(process.env.GETEPAY_RETURN_URL);
          return u.origin;
        } catch { /* fall through */ }
      }
      return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    };
    const appUrl = getBaseUrl();
    const callbackUrl = `${appUrl}/api/payments/callback?paymentId=${paymentId}`;

    const res = await fetch(callbackUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ response: encryptedText }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `Callback handler failed with HTTP ${res.status}: ${text}`,
      );
    }

    const data = await res.json();
    return { success: true, data };
  } catch (error: any) {
    console.error("[simulateCallback] Error:", error);
    return {
      success: false,
      message: "Something went wrong during callback simulation.",
    };
  }
}

export async function processPaymentReturn(
  responseCiphertext: string,
  urlPaymentId?: string | null,
) {
  try {
    const getepayKey = process.env.GETEPAY_KEY;
    const getepayIv = process.env.GETEPAY_IV;

    if (!getepayKey || !getepayIv) {
      throw new Error(
        "Missing GetEpay encryption keys in system configuration.",
      );
    }

    const cleanCiphertext = String(responseCiphertext).trim().includes(" ")
      ? String(responseCiphertext).trim().replace(/ /g, "+")
      : String(responseCiphertext).trim();

    const isProduction = process.env.NODE_ENV === "production";
    const encryptor = new GcmPgEncryption(getepayIv, getepayKey, isProduction);
    const decryptedText = await encryptor.decrypt(cleanCiphertext);
    const decrypted = safeJsonParse(decryptedText);

    console.log("[processPaymentReturn] Decrypted return payload:", decrypted);

    // Validate gateway credentials in response
    const configuredMid = String(process.env.GETEPAY_MID || "").trim();
    const responseMid =
      decrypted?.mid || decrypted?.merchantId || decrypted?.merchantCode || "";
    if (
      configuredMid &&
      responseMid &&
      String(responseMid).trim() !== configuredMid
    ) {
      throw new Error("Merchant ID mismatch in gateway response.");
    }

    // Extract fields
    const txnStatus = String(
      decrypted.txnStatus || decrypted.paymentStatus || decrypted.status || "",
    )
      .trim()
      .toUpperCase();
    const bankTxnNo =
      decrypted.getepayTxnId ||
      decrypted.bankTxnNo ||
      decrypted.referenceNo ||
      null;
    const paymentMode = decrypted.paymentMode || "Online";
    const errorMessage = decrypted.message || decrypted.errorMessage || null;

    const lookupIds = Array.from(
      new Set(
        [
          urlPaymentId,
          decrypted.merchantOrderNo,
          decrypted.merchantTransactionId,
          decrypted.getepayTxnId,
          decrypted.bankTxnNo,
        ].filter(
          (id): id is string => typeof id === "string" && id.trim().length > 0,
        ),
      ),
    );

    if (lookupIds.length === 0) {
      throw new Error(
        "Missing merchantOrderNo (paymentId) in response payload.",
      );
    }

    const existingPayment = await db.query.StudentFeePaymentTable.findFirst({
      where: or(
        inArray(StudentFeePaymentTable.id, lookupIds),
        inArray(StudentFeePaymentTable.transactionId, lookupIds),
      ),
    });

    if (!existingPayment) {
      throw new Error("Payment record not found in system.");
    }

    // Set paymentId to the actual database CUID
    let paymentId = existingPayment.id;

    // IDEMPOTENCY: Don't overwrite a successful payment
    if (existingPayment.status === "Success") {
      return {
        success: true,
        paymentId,
        status: "Success",
        amount: existingPayment.amount,
        txnId: existingPayment.transactionId,
        errorMessage: null,
      };
    }

    const isSuccess = txnStatus === "SUCCESS";
    const status = isSuccess ? "Success" : "Failed";

    // Update payment record in database
    await db
      .update(StudentFeePaymentTable)
      .set({
        status,
        paymentMode,
        transactionId: bankTxnNo || existingPayment.transactionId,
        updatedAt: new Date(),
      })
      .where(eq(StudentFeePaymentTable.id, paymentId));

    if (isSuccess) {
      // Find the admitted student and set isFeePaid = true in EnrolledStudentTable
      const student = await db.query.AdmittedStudentTable.findFirst({
        where: eq(AdmittedStudentTable.id, existingPayment.studentId),
      });

      if (student) {
        // Promote currentSemesterCount by 1 if payment is for student's next semester
        // and the student is eligible (not detained, active, not passed)
        if (
          existingPayment.semesterCount ===
            student.currentSemesterCount + 1 &&
          !student.isDetained &&
          student.isActive &&
          !student.isPassed
        ) {
          await db
            .update(AdmittedStudentTable)
            .set({
              currentSemesterCount: existingPayment.semesterCount,
              updatedAt: new Date(),
            })
            .where(eq(AdmittedStudentTable.id, student.id));
        }

        await db
          .update(EnrolledStudentTable)
          .set({ isFeePaid: true, updatedAt: new Date() })
          .where(eq(EnrolledStudentTable.UAN, student.UAN));
      }
    }

    return {
      success: true,
      paymentId,
      status,
      amount: existingPayment.amount,
      txnId: bankTxnNo || existingPayment.transactionId,
      errorMessage: isSuccess ? null : errorMessage,
    };
  } catch (error) {
    console.error("[processPaymentReturn] Error:", error);
    return {
      success: false,
      message: "Something went wrong during payment processing.",
    };
  }
}
