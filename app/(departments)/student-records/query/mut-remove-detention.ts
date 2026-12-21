import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { removeStudentsDetention } from "@/app/(departments)/student-records/lib/action";
import type { RemoveDetentionSchema } from "@/app/(departments)/student-records/lib/zod-type/detain-student-type";

export function useMutRemoveDetention() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: RemoveDetentionSchema) => {
      const res = await removeStudentsDetention(payload);
      if (!res.success || !res.data) {
        throw new Error(res.message || "Failed to remove detention");
      }
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["admitted-students"] });
      queryClient.invalidateQueries({ queryKey: ["admitted-students-search"] });
      queryClient.invalidateQueries({ queryKey: ["semester-admission-opens"] });
      toast.success(
        `Detention cleared for ${data.clearedCount} student${data.clearedCount !== 1 ? "s" : ""}.`,
      );
    },
    onError: (err) => {
      toast.error(err.message);
    },
  });
}
