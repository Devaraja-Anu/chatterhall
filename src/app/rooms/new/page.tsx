"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { LoadingSwap } from "@/components/ui/loading-swap";
import { createRoom } from "@/services/supabase/actions/rooms";
import { createRoomSchema } from "@/services/supabase/schemas/rooms";
import { zodResolver } from "@hookform/resolvers/zod";
import { HardDrive } from "lucide-react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

type formVals = z.infer<typeof createRoomSchema>;

export default function NewRoomPage() {
  const form = useForm<formVals>({
    resolver: zodResolver(createRoomSchema),
    defaultValues: { is_public: false, name: "" },
  });

  const handleSubmit = async (data: formVals) => {
    const { message, error } = await createRoom(data);

    if (error) {
      toast.error(message);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <Card className="w-full max-w-lg mx-auto">
        <CardHeader>
          <CardTitle>New Room</CardTitle>
          <CardDescription>Create a new Chat room</CardDescription>
        </CardHeader>

        <CardTitle>
          <form
          className="p-5"
          onSubmit={form.handleSubmit(handleSubmit)}
          >
            <FieldGroup>
              <Controller
                name="name"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor={field.name}>Room Name</FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      aria-invalid={fieldState.invalid}
                    />
                    {fieldState.error && (
                      <FieldError errors={[fieldState.error]} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name="is_public"
                control={form.control}
                render={({
                  field: { value, onChange, ...field },
                  fieldState,
                }) => (
                  <Field orientation={"horizontal"} data-invalid={fieldState.invalid}>
                    <Checkbox
                      className="max-w-4"
                      {...field}
                      id={field.name}
                      checked={value}
                      onCheckedChange={onChange}
                      aria-invalid={fieldState.invalid}
                    />
                    <FieldLabel htmlFor={field.name}>Public Room </FieldLabel>
                    <FieldContent>
                      {fieldState.error && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </FieldContent>
                  </Field>
                )}
              />
              <Field className="w-full" orientation={"horizontal"}>
                <Button
                  className="grow"
                  disabled={form.formState.isSubmitting}
                  type="submit"
                >
                  <LoadingSwap isLoading={form.formState.isSubmitting}>
                    Create Room
                  </LoadingSwap>
                </Button>
                <Button variant="outline" asChild>
                  Cancel
                </Button>
              </Field>
            </FieldGroup>
          </form>
        </CardTitle>
      </Card>
    </div>
  );
  return null;
}
