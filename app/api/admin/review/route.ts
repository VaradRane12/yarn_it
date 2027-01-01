import { reviewsApi } from "lib/reviews";
import { NextResponse } from "next/server";

const guard = (request: Request) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  return (
    Boolean(adminPassword) &&
    request.headers.get("x-admin-password") === adminPassword
  );
};

const unauthorized = () =>
  NextResponse.json({ error: "Unauthorized" }, { status: 401 });

async function forward(res: Response) {
  const text = await res.text();
  if (!res.ok)
    return NextResponse.json({ error: text }, { status: res.status });
  return NextResponse.json(text ? JSON.parse(text) : { success: true });
}

export async function GET(request: Request) {
  if (!guard(request)) return unauthorized();
  return forward(
    await reviewsApi("reviews?select=*&order=approved.asc,created_at.desc"),
  );
}

export async function PATCH(request: Request) {
  if (!guard(request)) return unauthorized();
  const { id, approved } = await request.json();
  if (!id || typeof approved !== "boolean")
    return NextResponse.json(
      { error: "Missing id or approved" },
      { status: 400 },
    );
  return forward(
    await reviewsApi(`reviews?id=eq.${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ approved }),
    }),
  );
}

export async function DELETE(request: Request) {
  if (!guard(request)) return unauthorized();
  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  return forward(
    await reviewsApi(`reviews?id=eq.${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  );
}
