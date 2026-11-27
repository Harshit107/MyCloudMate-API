const test = require("node:test");
const assert = require("node:assert");
const NotifyAwsBgJobController = require("../src/controllers/notifyAwsBgJob");
const { AWS_BG_JOB_API_URL } = require("../src/constants");

test("AWS_BG_JOB_API_URL constant has expected default", () => {
  assert.strictEqual(
    AWS_BG_JOB_API_URL,
    process.env.AWS_BG_JOB_API_URL || "http://localhost:3000/api/v1/uploaded/file"
  );
});

test("NotifyAwsBgJobController.triggerAwsBgJob calls API and returns payload on success", async () => {
  const originalFetch = global.fetch;
  let interceptedUrl = null;
  let interceptedOptions = null;

  global.fetch = async (url, options) => {
    interceptedUrl = url;
    interceptedOptions = options;
    return {
      ok: true,
      status: 200,
      headers: {
        get: (h) => (h.toLowerCase() === "content-type" ? "application/json" : null),
      },
      json: async () => ({ jobId: "job-abc-123", status: "queued" }),
    };
  };

  try {
    const payload = {
      downloadUrl: "https://r2.example.com/test-file.pdf",
      fileId: "64f1a2b3c4d5e6f7a8b9c0d1",
      userId: "64f1a2b3c4d5e6f7a8b9c0d2",
      fileName: "test-file.pdf",
      fileType: "application/pdf",
    };

    const result = await NotifyAwsBgJobController.triggerAwsBgJob(payload);

    assert.strictEqual(interceptedUrl, AWS_BG_JOB_API_URL);
    assert.strictEqual(interceptedOptions.method, "POST");
    assert.strictEqual(interceptedOptions.headers["Content-Type"], "application/json");

    const sentBody = JSON.parse(interceptedOptions.body);
    assert.strictEqual(sentBody.downloadUrl, payload.downloadUrl);
    assert.strictEqual(sentBody.fileName, payload.fileName);

    assert.strictEqual(result.success, true);
    assert.strictEqual(result.notified, true);
    assert.strictEqual(result.downloadUrl, payload.downloadUrl);
    assert.deepStrictEqual(result.awsApiResponse, { jobId: "job-abc-123", status: "queued" });
  } finally {
    global.fetch = originalFetch;
  }
});

test("NotifyAwsBgJobController.triggerAwsBgJob handles fetch failure gracefully", async () => {
  const originalFetch = global.fetch;

  global.fetch = async () => {
    throw new Error("connect ECONNREFUSED 127.0.0.1:3000");
  };

  try {
    const result = await NotifyAwsBgJobController.triggerAwsBgJob({
      downloadUrl: "https://r2.example.com/test.pdf",
    });

    assert.strictEqual(result.success, false);
    assert.strictEqual(result.notified, false);
    assert.strictEqual(result.error, "connect ECONNREFUSED 127.0.0.1:3000");
  } finally {
    global.fetch = originalFetch;
  }
});

test("NotifyAwsBgJobController.notifyAwsBgJob route validates downloadUrl presence", async () => {
  let statusCode = null;
  let responseData = null;

  const mockReq = {
    body: {},
    user: { _id: "user-123" },
  };

  const mockRes = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
  };

  await NotifyAwsBgJobController.notifyAwsBgJob(mockReq, mockRes);

  assert.strictEqual(statusCode, 400);
  assert.strictEqual(responseData.success, false);
  assert.match(responseData.message, /downloadUrl is required/);
});

test("NotifyAwsBgJobController.notifyAwsBgJob succeeds with valid downloadUrl", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => "application/json" },
    json: async () => ({ queued: true }),
  });

  try {
    let statusCode = null;
    let responseData = null;

    const mockReq = {
      body: {
        downloadUrl: "https://r2.example.com/doc.png",
        fileName: "doc.png",
      },
      user: { _id: "user-123" },
    };

    const mockRes = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        responseData = data;
        return this;
      },
    };

    await NotifyAwsBgJobController.notifyAwsBgJob(mockReq, mockRes, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(statusCode, 200);
    assert.strictEqual(responseData.success, true);
    assert.strictEqual(responseData.data.downloadUrl, "https://r2.example.com/doc.png");
  } finally {
    global.fetch = originalFetch;
  }
});
