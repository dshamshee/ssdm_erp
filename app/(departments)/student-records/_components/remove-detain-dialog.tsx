"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ShieldCheckIcon } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
  type RemoveDetentionSchema,
  removeDetentionSchema,
} from "../lib/zod-type/detain-student-type";
import { useMutRemoveDetention } from "../query/mut-remove-detention";

export interface ClearDetainTargetStudent {
  id: string;
  name: string;
  collegeRoll: string;
  detainRemark?: string | null;
}

interface RemoveDetainDialogProps {
  students: ClearDetainTargetStudent[];
  trigger: React.ReactNode;
  onSuccess?: () => void;
}

export function RemoveDetainDialog({
  students,
  trigger,
  onSuccess,
}: RemoveDetainDialogProps) {
  const [open, setOpen] = useState(false);
  const removeMutation = useMutRemoveDetention();

  const form = useForm<RemoveDetentionSchema>({
    resolver: zodResolver(removeDetentionSchema),
    defaultValues: {
      studentIds: students.map((s) => s.id),
      clearanceRemark: "",
    },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      form.reset({
        studentIds: students.map((s) => s.id),
        clearanceRemark: "",
      });
    }
    setOpen(nextOpen);
  };

  async function onSubmit(values: RemoveDetentionSchema) {
    await removeMutation.mutateAsync({
      studentIds: students.map((s) => s.id),
      clearanceRemark: values.clearanceRemark,
    });
    setOpen(false);
    onSuccess?.();
  }

  const count = students.length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-5"
        >
          <DialogHeader>
            <DialogTitle>
              {count === 1
                ? "Remove Student Detention"
                : `Remove Detention for ${count} Students`}
            </DialogTitle>
            <DialogDescription>
              {count === 1
                ? `Clear detention for ${students[0].name} (Roll: ${students[0].collegeRoll}) so she can take next semester admission.`
                : `Clear detention flag for ${count} selected students.`}
            </DialogDescription>
          </DialogHeader>

          <Alert>
            <ShieldCheckIcon />
            <AlertTitle>Next Semester Admission Will Be Unlocked</AlertTitle>
            <AlertDescription>
              Removing the detain flag allows{" "}
              {count === 1 ? "this student" : "these students"} to proceed with
              next semester admission immediately if the admission window is
              open. Previous detention history remains saved in remarks.
            </AlertDescription>
          </Alert>

          {count === 1 && students[0].detainRemark && (
            <div className="flex flex-col gap-1 rounded-md border bg-muted/40 p-3 text-xs">
              <span className="font-semibold text-muted-foreground">
                Current Detain Remark
              </span>
              <p className="text-foreground">{students[0].detainRemark}</p>
            </div>
          )}

          {count > 1 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Selected Detained Students ({count})
              </span>
              <ScrollArea className="max-h-32 rounded-md border p-2">
                <div className="flex flex-col gap-2">
                  {students.map((student) => (
                    <div
                      key={student.id}
                      className="flex flex-col gap-0.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {student.name}
                        </span>
                        <span className="font-mono text-muted-foreground shrink-0">
                          {student.collegeRoll}
                        </span>
                      </div>
                      {student.detainRemark && (
                        <span className="text-muted-foreground truncate">
                          Remark: {student.detainRemark}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          <FieldGroup>
            <Controller
              control={form.control}
              name="clearanceRemark"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="clearance-remark">
                    Clearance Remark (Optional)
                  </FieldLabel>
                  <FieldContent>
                    <Textarea
                      {...field}
                      id="clearance-remark"
                      aria-invalid={fieldState.invalid}
                      placeholder="e.g. Passed supplementary semester examination"
                      rows={2}
                    />
                    <FieldDescription>
                      Leave blank to record: &ldquo;Cleared after passing
                      semester examination&rdquo;.
                    </FieldDescription>
                    <FieldError errors={[fieldState.error]} />
                  </FieldContent>
                </Field>
              )}
            />
          </FieldGroup>

          <DialogFooter>
            <DialogClose asChild>
              <Button
                type="button"
                variant="outline"
                disabled={removeMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              disabled={removeMutation.isPending || count === 0}
            >
              {removeMutation.isPending && <Spinner data-icon="inline-start" />}
              {removeMutation.isPending
                ? "Clearing..."
                : count === 1
                  ? "Remove Detain"
                  : `Remove Detain (${count})`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
