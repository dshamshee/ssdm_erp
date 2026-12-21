"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  type DetainStudentsSchema,
  detainStudentsSchema,
} from "../lib/zod-type/detain-student-type";
import { useMutDetainStudents } from "../query/mut-detain-students";

export interface DetainTargetStudent {
  id: string;
  name: string;
  collegeRoll: string;
  currentSemesterCount: number;
}

interface DetainStudentDialogProps {
  students: DetainTargetStudent[];
  trigger: React.ReactNode;
  onSuccess?: () => void;
}

export function DetainStudentDialog({
  students,
  trigger,
  onSuccess,
}: DetainStudentDialogProps) {
  const [open, setOpen] = useState(false);
  const detainMutation = useMutDetainStudents();

  const form = useForm<DetainStudentsSchema>({
    resolver: zodResolver(detainStudentsSchema),
    defaultValues: { studentIds: students.map((s) => s.id), detainRemark: "" },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      form.reset({ studentIds: students.map((s) => s.id), detainRemark: "" });
    }
    setOpen(nextOpen);
  };

  async function onSubmit(values: DetainStudentsSchema) {
    await detainMutation.mutateAsync({
      studentIds: students.map((s) => s.id),
      detainRemark: values.detainRemark,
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
                ? "Mark Student as Detained"
                : `Mark ${count} Students as Detained`}
            </DialogTitle>
            <DialogDescription>
              {count === 1
                ? `Detain ${students[0].name} (Roll: ${students[0].collegeRoll}, Sem ${students[0].currentSemesterCount}) due to failed semester examination.`
                : `Detain ${count} selected students due to failed semester examination.`}
            </DialogDescription>
          </DialogHeader>

          <Alert variant="destructive">
            <AlertTriangleIcon />
            <AlertTitle>Next Semester Admission Will Be Blocked</AlertTitle>
            <AlertDescription>
              Detained students cannot take admission or pay fees for the next
              semester, and cannot be promoted to Passed until this detain flag
              is removed. Any pending fee for their current semester can still
              be paid.
            </AlertDescription>
          </Alert>

          {count > 1 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Selected Students ({count})
              </span>
              <ScrollArea className="max-h-32 rounded-md border p-2">
                <div className="flex flex-col gap-1.5">
                  {students.map((student) => (
                    <div
                      key={student.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-medium truncate">
                        {student.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge variant="outline">
                          Sem {student.currentSemesterCount}
                        </Badge>
                        <span className="font-mono text-muted-foreground">
                          {student.collegeRoll}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}

          <FieldGroup>
            <Controller
              control={form.control}
              name="detainRemark"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="detain-remark" required>
                    Detain Remark
                  </FieldLabel>
                  <FieldContent>
                    <Textarea
                      {...field}
                      id="detain-remark"
                      aria-invalid={fieldState.invalid}
                      placeholder="e.g. Failed in Semester II examination (Backlog in MJC-201)"
                      rows={3}
                    />
                    <FieldDescription>
                      Visible to the student and recorded in detention history.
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
                disabled={detainMutation.isPending}
              >
                Cancel
              </Button>
            </DialogClose>
            <Button
              type="submit"
              variant="destructive"
              disabled={detainMutation.isPending || count === 0}
            >
              {detainMutation.isPending && <Spinner data-icon="inline-start" />}
              {detainMutation.isPending
                ? "Saving..."
                : count === 1
                  ? "Confirm Detain"
                  : `Detain ${count} Students`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
