import * as z from "zod";

export const detainStudentsSchema = z.object({
  studentIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one student to detain"),
  detainRemark: z
    .string()
    .trim()
    .min(5, "Detain remark must be at least 5 characters")
    .max(500, "Detain remark must not exceed 500 characters"),
});

export const removeDetentionSchema = z.object({
  studentIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one student to remove detention"),
  clearanceRemark: z
    .string()
    .trim()
    .max(500, "Clearance remark must not exceed 500 characters")
    .optional(),
});

export type DetainStudentsSchema = z.infer<typeof detainStudentsSchema>;
export type RemoveDetentionSchema = z.infer<typeof removeDetentionSchema>;
