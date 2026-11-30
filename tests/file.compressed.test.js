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

test("FileController.extractNormalizedUrls dynamically parses arbitrary shapes & counts", () => {
  // Test 1: Arbitrary count (7 URLs)
  const result1 = FileController.extractNormalizedUrls({
    urls: [
      "https://cdn.example.com/v1.jpg",
      "https://cdn.example.com/v2.jpg",
      "https://cdn.example.com/v3.jpg",
      "https://cdn.example.com/v4.jpg",
      "https://cdn.example.com/v5.jpg",
      "https://cdn.example.com/v6.jpg",
      "https://cdn.example.com/v7.jpg",
    ],
  });
  assert.strictEqual(result1.length, 7);

  // Test 2: Array of objects with .url or .downloadUrl
  const result2 = FileController.extractNormalizedUrls({
    compressedImages: [
      { url: "https://cdn.example.com/1080p.jpg", resolution: "1080p" },
      { downloadUrl: "https://cdn.example.com/720p.jpg", resolution: "720p" },
      { link: "https://cdn.example.com/thumb.jpg", resolution: "thumb" },
    ],
  });
  assert.strictEqual(result2.length, 3);
  assert.strictEqual(result2[0], "https://cdn.example.com/1080p.jpg");
  assert.strictEqual(result2[1], "https://cdn.example.com/720p.jpg");
  assert.strictEqual(result2[2], "https://cdn.example.com/thumb.jpg");

  // Test 3: Key-value dictionary / map
  const result3 = FileController.extractNormalizedUrls({
    variants: {
      fhd: "https://cdn.example.com/fhd.webp",
      hd: "https://cdn.example.com/hd.webp",
      sd: "https://cdn.example.com/sd.webp",
      thumbnail: "https://cdn.example.com/thumbnail.webp",
    },
  });
  assert.strictEqual(result3.length, 4);

  // Test 4: Comma-separated string with deduplication
  const result4 = FileController.extractNormalizedUrls({
    urls: "https://cdn.example.com/a.jpg, https://cdn.example.com/b.jpg, https://cdn.example.com/a.jpg",
  });
  assert.strictEqual(result4.length, 2);
});
