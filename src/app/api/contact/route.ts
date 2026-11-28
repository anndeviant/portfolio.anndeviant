import { NextResponse } from "next/server";

import { getSupabaseClient } from "../../../lib/supabase";

export const runtime = "edge";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type ContactPayload = {
  name?: unknown;
  email?: unknown;
  subject?: unknown;
  message?: unknown;
  /** Honeypot: hidden from people, bots tend to fill it. */
  website?: unknown;
};

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  let body: ContactPayload;
  try {
    body = (await request.json()) as ContactPayload;
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request." }, { status: 400 });
  }

  // Pretend success for bots so they don't retry.
  if (text(body.website)) {
    return NextResponse.json({ success: true });
  }

  const name = text(body.name);
  const email = text(body.email);
  const subject = text(body.subject);
  const message = text(body.message);

  const error =
    !name || name.length > 100
      ? "Please enter your name (max 100 characters)."
      : email && (!EMAIL_PATTERN.test(email) || email.length > 200)
        ? "Please enter a valid email address, or leave it empty."
        : subject.length > 150
          ? "Subject is too long (max 150 characters)."
          : !message || message.length > 5000
            ? "Please write a message (max 5000 characters)."
            : null;

  if (error) {
    return NextResponse.json({ success: false, error }, { status: 400 });
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { success: false, error: "Messaging is temporarily unavailable." },
      { status: 503 },
    );
  }

  const { error: insertError } = await supabase.from("contact_messages").insert({
    name,
    email: email || null,
    subject: subject || null,
    message,
  });

  if (insertError) {
    console.error("Contact message insert failed:", insertError.message);
    return NextResponse.json(
      { success: false, error: "Could not send your message. Please try again later." },
      { status: 500 },
    );
  }

  return NextResponse.json({ success: true });
}
