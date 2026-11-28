const test = require("node:test");
const assert = require("node:assert");
const FileService = require("../src/services/file.service");
const FileController = require("../src/controllers/file.controller");
const FileData = require("../src/modal/FileData");

test("FileService.saveCompressedFiles validates missing fileId or userId", async () => {
  await assert.rejects(
    async () => {
      await FileService.saveCompressedFiles({ userId: "user-1", urls: [] });
    },
    { message: /fileId is required/ }
  );

  await assert.rejects(
    async () => {
      await FileService.saveCompressedFiles({ fileId: "file-1", urls: [] });
    },
    { message: /userId is required/ }
  );

  await assert.rejects(
    async () => {
      await FileService.saveCompressedFiles({ userId: "u-1", fileId: "f-1", urls: null });
    },
    { message: /urls must be an array/ }
  );
});

test("FileService.saveCompressedFiles updates file with 5 compressed URLs", async () => {
  const originalFindOne = FileData.findOne;
  let savedInstance = null;

  const mockFile = {
    _id: "file-123",
    userId: "user-123",
    name: "photo.jpg",
    type: "jpg",
    downloadUrl: "https://r2.example.com/photo.jpg",
    compresendFile: [],
    compressedFiles: [],
    async save() {
      savedInstance = this;
      return this;
    },
  };

  FileData.findOne = async (query) => {
    if (query._id === "file-123" && query.userId === "user-123") {
      return mockFile;
    }
    return null;
  };

  try {
    const urls = [
      "https://r2.example.com/photo-1080p.jpg",
      "https://r2.example.com/photo-720p.jpg",
      "https://r2.example.com/photo-480p.jpg",
      "https://r2.example.com/photo-360p.jpg",
      "https://r2.example.com/photo-thumb.jpg",
    ];

    const result = await FileService.saveCompressedFiles({
      userId: "user-123",
      fileId: "file-123",
      urls,
      fileType: "image/jpeg",
    });

    assert.strictEqual(result._id, "file-123");
    assert.strictEqual(result.compresendFile.length, 5);
    assert.strictEqual(result.compressedFiles.length, 5);
    assert.strictEqual(result.compresendFile[0], urls[0]);
    assert.strictEqual(result.compresendFile[4], urls[4]);
    assert.strictEqual(result.type, "image/jpeg");
    assert.strictEqual(savedInstance, mockFile);
  } finally {
    FileData.findOne = originalFindOne;
  }
});

test("FileController.saveCompressedFiles handles external client payload cleanly", async () => {
  const originalSaveCompressed = FileService.saveCompressedFiles;
  let passedParams = null;

  FileService.saveCompressedFiles = async (params) => {
    passedParams = params;
    return {
      _id: params.fileId,
      userId: params.userId,
      compresendFile: params.urls,
      compressedFiles: params.urls,
      type: params.fileType,
    };
  };

  try {
    const mockReq = {
      body: {
        userId: "external-user-888",
        fileId: "external-file-999",
        urls: [
          "https://cdn.example.com/v1.png",
          "https://cdn.example.com/v2.png",
          "https://cdn.example.com/v3.png",
          "https://cdn.example.com/v4.png",
          "https://cdn.example.com/v5.png",
        ],
        fileType: "png",
      },
    };

    let statusCode = null;
    let jsonResult = null;
    const mockRes = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(data) {
        jsonResult = data;
        return this;
      },
    };

    await FileController.saveCompressedFiles(mockReq, mockRes, (err) => {
      if (err) throw err;
    });

    assert.strictEqual(statusCode, 200);
    assert.strictEqual(jsonResult.success, true);
    assert.strictEqual(passedParams.userId, "external-user-888");
    assert.strictEqual(passedParams.fileId, "external-file-999");
    assert.strictEqual(passedParams.urls.length, 5);
    assert.strictEqual(passedParams.fileType, "png");
    assert.strictEqual(jsonResult.data.compresendFile.length, 5);
  } finally {
    FileService.saveCompressedFiles = originalSaveCompressed;
  }
});
