import { AlertTriangle } from "lucide-react";
import { SiteFooter } from "@/components/informative/site-footer";
import { SiteHeader } from "@/components/informative/site-header";
import { getCollegeConfig } from "@/lib/college-config";
import { PaymentContainer } from "./_components/payment-container";
import { getStudentPaymentDetails } from "./lib/action";

interface PageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function PaymentPage({ searchParams }: PageProps) {
  const resolvedParams = await searchParams;
  const uan = resolvedParams.uan as string | undefined;
  const studentId = resolvedParams.studentId as string | undefined;
  const errorParam = resolvedParams.error as string | undefined;
  const semesterCountParam = resolvedParams.semesterCount as string | undefined;
  const semesterCount = semesterCountParam
    ? Number(semesterCountParam)
    : undefined;

  const config = getCollegeConfig();

  // Fetch student and fee details
  const res = await getStudentPaymentDetails({ uan, studentId, semesterCount });
  const isDetainedBlock = !res.success && "isDetained" in res && res.isDetained;

  let initialError: string | null = null;
  if (errorParam === "payment_failed") {
    initialError =
      "The transaction request was rejected or failed at the secure payment gateway. Please retry or try another payment method.";
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans selection:bg-blue-900 selection:text-white">
      <SiteHeader collegeName={config.name} />
      <main className="flex-grow py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-slate-50 to-slate-100/50">
        <div className="max-w-3xl mx-auto">
          {res.success && res.student ? (
            <PaymentContainer
              student={res.student}
              isAlreadyPaid={res.isAlreadyPaid || false}
              payment={res.payment || null}
              fees={res.fees || null}
              pendingPayment={res.pendingPayment || null}
              initialError={initialError}
              semesterCount={semesterCount}
            />
          ) : isDetainedBlock ? (
            <div className="bg-white rounded-3xl shadow-xl border border-rose-200 p-8 text-center space-y-4 max-w-md mx-auto">
              <div className="h-16 w-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <div className="inline-flex items-center px-3 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold uppercase tracking-wider">
                Admission Blocked — Detained
              </div>
              <h2 className="text-xl font-bold text-slate-800">
                Next Semester Admission Not Allowed
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {res.message}
              </p>
              {"detainRemark" in res && res.detainRemark && (
                <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 text-left text-xs space-y-1">
                  <span className="font-bold text-rose-800 uppercase tracking-wider text-[10px]">
                    Admin Detain Remark
                  </span>
                  <p className="text-rose-700 font-medium">
                    {res.detainRemark}
                  </p>
                </div>
              )}
              <a
                href="/student/fee-history"
                className="inline-block mt-4 px-6 py-2.5 bg-slate-900 text-white rounded-full text-sm font-semibold hover:bg-slate-800 transition"
              >
                Back to Fee History
              </a>
            </div>
          ) : (
            <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8 text-center space-y-4 max-w-md mx-auto">
              <div className="h-16 w-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-slate-800">
                Invalid Payment Session
              </h2>
              <p className="text-sm text-slate-500">
                {res.message ||
                  "We could not retrieve your admission profile details. Please verify your UAN and major course again to access the payment screen."}
              </p>
              <a
                href="/admission"
                className="inline-block mt-4 px-6 py-2 bg-blue-900 text-white rounded-full text-sm font-semibold hover:bg-blue-800 transition"
              >
                Go to Verification
              </a>
            </div>
          )}
        </div>
      </main>
      <SiteFooter config={config} />
    </div>
  );
}
