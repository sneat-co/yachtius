import assert from "node:assert/strict";
import { test } from "node:test";

import worker from "../worker.js";

test("the app aliases redirect to the canonical HTTPS origin", async () => {
  for (const hostname of ["yachtius.app", "www.yachtius.app"]) {
    const response = await worker.fetch(
      new Request(`http://${hostname}:8080/boats/halcyon?tab=safety#expiry`),
      {},
    );

    assert.equal(response.status, 301);
    assert.equal(
      response.headers.get("location"),
      "https://yachtius.com/boats/halcyon?tab=safety#expiry",
    );
  }
});

test("the canonical origin delegates the original request to static assets", async () => {
  const request = new Request("https://yachtius.com/privacy/?source=footer");
  let receivedRequest;
  const expected = new Response("landing", { status: 203 });
  const env = {
    ASSETS: {
      fetch(candidate) {
        receivedRequest = candidate;
        return expected;
      },
    },
  };

  const response = await worker.fetch(request, env);

  assert.equal(receivedRequest, request);
  assert.equal(response, expected);
});

test("static asset failures propagate to the Cloudflare error boundary", async () => {
  const failure = new Error("asset binding unavailable");
  const env = {
    ASSETS: {
      fetch() {
        throw failure;
      },
    },
  };

  await assert.rejects(
    worker.fetch(new Request("https://yachtius.com/"), env),
    (error) => error === failure,
  );
});
