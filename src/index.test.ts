import { it } from "node:test";
import { runtime } from "@pulumi/pulumi";

it("renders resources", async () => {
  await runtime.setMocks(
    {
      call: ({ inputs }) => inputs,
      newResource: ({ inputs, name }) => ({ id: name, state: inputs }),
    },
    "infrastructure",
    "main",
    true,
  );
  await import("./index.ts");
  await runtime.disconnect();
});
