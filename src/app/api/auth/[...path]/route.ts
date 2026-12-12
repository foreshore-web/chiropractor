import { getAuth } from "@/auth/server";

type Handlers = ReturnType<ReturnType<typeof getAuth>["handler"]>;
type Method = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

let handlers: Handlers | undefined;
// Created on first request, because `next build` imports this module without runtime secrets.
const forward =
  (method: Method): Handlers[Method] =>
  (...args) =>
    (handlers ??= getAuth().handler())[method](...args);

export const GET = forward("GET");
export const POST = forward("POST");
export const PUT = forward("PUT");
export const DELETE = forward("DELETE");
export const PATCH = forward("PATCH");
