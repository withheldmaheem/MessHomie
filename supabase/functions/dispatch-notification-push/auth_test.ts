import { assertEquals } from "jsr:@std/assert@1";
import { extractBearerToken } from "./auth.ts";

Deno.test("extracts a standard Bearer token", () => {
  assertEquals(extractBearerToken("Bearer eyJhbGciOi.test.signature"), "eyJhbGciOi.test.signature");
});

Deno.test("accepts case-insensitive scheme and surrounding whitespace", () => {
  assertEquals(extractBearerToken("bearer   token-value  "), "token-value");
});

Deno.test("rejects missing or malformed authorization headers", () => {
  assertEquals(extractBearerToken(null), "");
  assertEquals(extractBearerToken("Basic token-value"), "");
  assertEquals(extractBearerToken("Bearer"), "");
});
