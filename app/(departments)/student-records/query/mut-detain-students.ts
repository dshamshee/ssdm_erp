import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { detainStudents } from "@/app/(departments)/student-records/lib/action";
import type { DetainStudentsSchema } from "@/app/(departments)/student-records/lib/zod-type/detain-student-type";

export function useMutDetainStudents() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: DetainStudentsSchema) => {
      const res = await detainStudents(payload);
      if (!res.success || !res.data) {
        throw new Error(res.message || "Failed to detain students");
      }
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admitted-students"] });
      queryClient.invalidateQueries({ queryKey: ["admitted-students-search"] });
      queryClient.invalidateQueries({ queryKey: ["semester-admission-opens"] });
      toast.success(
        `Successfully detained ${data.detainedCount} student${data.detainedCount !== 1 ? "s" : ""}.`,
      );
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });
}
