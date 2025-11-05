"use server";

import z from "zod";
import { createRoomSchema } from "../schemas/rooms";
import { getCurrentUser } from "../lib/getCurrentUser";
import { createAdminClient } from "../server";
import { redirect } from "next/navigation";

export async function createRoom(unsafeData: z.infer<typeof createRoomSchema>) {
  const { success, data } = createRoomSchema.safeParse(unsafeData);

  if (!success) {
    return { error: true, message: "Invalid room data" };
  }

  const user = await getCurrentUser();
  if (user == null) {
    return { error: true, message: "User not authenticated" };
  }

  if (!user.id) {
    return { error: true, message: "Authenticated user has no id" };
  }

  //   allow for room creation without changing supabase security using adminClient
  const supabase = await createAdminClient();
  const { data: room, error: roomError } = await supabase
    .from("chat_room")
    .insert({ name: data.name, is_public: data.is_public })
    .select("id")
    .single();
  if (roomError || room == null) {
    // surface room creation details for easier debugging
    const msg = roomError?.message ?? "Failed to create room";
    return { error: true, message: msg, detail: roomError };
  }

  if (!room.id) {
    return { error: true, message: "created room has no id", room };
  }

  // ensure a matching user_profile exists for the member to satisfy the
  // foreign key constraint on chat_room_member. some auth signups (eg oauth)
  // may not have had the profile row created yet (trigger not applied or
  // migration not run). create it here as a safety-net using the admin client.
  const { data: existingProfile, error: profileSelectError } = await supabase
    .from("user_profile")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileSelectError) {
    return {
      error: true,
      message: "failed to verify user_profile before membership insert",
      detail: profileSelectError,
      userId: user.id,
    };
  }

  if (!existingProfile) {
    const profileName =
      user.user_metadata?.name ||
      user.user_metadata?.preferred_username ||
      user.email ||
      null;
    const profileImage =
      user.user_metadata?.avatar_url || user.user_metadata?.avatar || null;

    const { error: profileInsertError } = await supabase
      .from("user_profile")
      .insert({ id: user.id, name: profileName, image_url: profileImage })
      .select("id");

    if (profileInsertError) {
      return {
        error: true,
        message:
          "failed to create missing user_profile before membership insert",
        detail: profileInsertError,
        userId: user.id,
      };
    }
  }

  const { error: membershipError } = await supabase
    .from("chat_room_member")
    .insert({ chat_room_id: room.id, member_id: user.id })
    .select("*");

  if (membershipError) {
    // return detailed error information to help debug RLS/constraint issues
    return {
      error: true,
      message: "Failed to add user to room",
      detail: membershipError,
      room: room,
      userId: user.id,
    };
  }

  // success: redirect to the new room
  redirect(`/rooms/${room.id}`);
}
