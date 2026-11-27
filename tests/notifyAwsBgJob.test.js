const test = require("node:test");
const assert = require("node:assert");
const NotifyAwsBgJobController = require("../src/controllers/notifyAwsBgJob");

test("NotifyAwsBgJobController.triggerAwsBgJob triggers and returns payload", async () => {
  const payload = {
    downloadUrl: "https://r2.example.com/test-file.pdf",
    fileId: "64f1a2b3c4d5e6f7a8b9c0d1",
    userId: "64f1a2b3c4d5e6f7a8b9c0d2",
    fileName: "test-file.pdf",
    fileType: "application/pdf",
  };

  const result = await NotifyAwsBgJobController.triggerAwsBgJob(payload);

  assert.strictEqual(result.success, true);
  assert.strictEqual(result.notified, true);
  assert.strictEqual(result.downloadUrl, payload.downloadUrl);
  assert.strictEqual(result.fileName, payload.fileName);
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

  await NotifyAwsBgJobController.notifyAwsBgJob(mockReq, mockRes);

  assert.strictEqual(statusCode, 200);
  assert.strictEqual(responseData.success, true);
  assert.strictEqual(responseData.data.downloadUrl, "https://r2.example.com/doc.png");
});
