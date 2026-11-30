const FileService = require("../services/file.service");
const { storageManager } = require("../storage");
const ApiResponse = require("../utils/apiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { validateFileInput } = require("../utils/validator");
const NotifyAwsBgJobController = require("./notifyAwsBgJob");

class FileController {
  /**
   * POST /file/presigned-url
   * Generate a presigned Cloudflare R2 upload URL via StorageManager
   */
  static getPresignedUrl = asyncHandler(async (req, res) => {
    const { fileName, fileType, provider } = req.body;
    const result = await storageManager.getPresignedUploadUrl(
      {
        fileName,
        fileType,
        userId: req.user._id,
      },
      provider
    );

    return ApiResponse.success(res, "Presigned upload URL generated successfully", result, 200);
  });

  /**
   * POST /file/create
   */
  static createFile = asyncHandler(async (req, res) => {
    const validatedData = validateFileInput(req.body);
    const file = await FileService.createFile(req.user._id, validatedData);

    console.log(`\n[FILE-CREATE] ✔ File metadata created successfully:`);
    console.log(`  • ID:          ${file._id}`);
    console.log(`  • Name:        ${file.name}`);
    console.log(`  • Type:        ${file.type}`);
    console.log(`  • Size:        ${file.size}`);
    console.log(`  • DownloadUrl: ${file.downloadUrl}`);

    // Trigger AWS background job with the download URL
    try {
      await NotifyAwsBgJobController.triggerAwsBgJob({
        downloadUrl: file.downloadUrl,
        fileId: file._id,
        userId: req.user._id,
        fileName: file.name,
        fileType: file.type,
      });
    } catch (bgError) {
      console.error("[AWS-BG-JOB] Failed to notify background job:", bgError.message);
    }

    return ApiResponse.success(
      res,
      "File metadata saved successfully",
      file,
      201,
      // Backward compatibility field for legacy clients expecting response.file
      { file }
    );
  });

  /**
   * GET /file/get
   */
  static getFiles = asyncHandler(async (req, res) => {
    const files = await FileService.getUserFiles(req.user._id);

    return ApiResponse.success(
      res,
      "Files retrieved successfully",
      files,
      200,
      // Backward compatibility field for legacy clients expecting response.message
      { message: files }
    );
  });

  /**
   * POST /file/delete
   */
  static deleteFile = asyncHandler(async (req, res) => {
    const { fileId } = req.body;
    const result = await FileService.deleteFile(req.user._id, fileId);

    return ApiResponse.success(res, "File deleted successfully", result, 200);
  });

  /**
   * POST /file/share
   */
  static shareFile = asyncHandler(async (req, res) => {
    const { recipient, fileId, fileName, fileType, fileSize, link, customMessage } = req.body;
    const result = await FileService.shareFileViaEmail(req.user, {
      recipient,
      fileId,
      fileName,
      fileType,
      fileSize,
      link,
      customMessage,
    });

    return ApiResponse.success(res, "File shared successfully via email", result, 200);
  });

  /**
   * POST /file/compressed
   * POST /file/compressed-urls
   * Endpoint for external clients and background workers to save compressed URLs
   */
  /**
   * Dynamically extracts and normalizes URLs from any structure:
   * arrays, objects with .url, key-value maps, comma-separated strings, etc.
   * @param {object} body
   * @returns {string[]}
   */
  static extractNormalizedUrls(body = {}) {
    const candidate =
      body.urls ||
      body.compressedUrls ||
      body.compressedFiles ||
      body.compresendFile ||
      body.files ||
      body.images ||
      body.variants ||
      body.outputUrls ||
      body.output ||
      body.compressed ||
      body.compressedImages ||
      body.data?.urls ||
      body.data?.compressedFiles ||
      body.data?.compresendFile ||
      body.data?.files ||
      body.data?.images ||
      body.data?.variants ||
      body.data?.output;

    let collected = [];

    if (Array.isArray(candidate)) {
      for (const item of candidate) {
        if (typeof item === "string" && item.trim()) {
          collected.push(item.trim());
        } else if (item && typeof item === "object") {
          const u =
            item.url ||
            item.downloadUrl ||
            item.link ||
            item.src ||
            item.uri ||
            item.path;
          if (typeof u === "string" && u.trim()) {
            collected.push(u.trim());
          }
        }
      }
    } else if (candidate && typeof candidate === "object") {
      // Key-value map, e.g. { "1080p": "https://...", "thumb": "https://..." }
      for (const val of Object.values(candidate)) {
        if (typeof val === "string" && val.trim()) {
          collected.push(val.trim());
        } else if (val && typeof val === "object") {
          const u = val.url || val.downloadUrl || val.link || val.src;
          if (typeof u === "string" && u.trim()) {
            collected.push(u.trim());
          }
        }
      }
    } else if (typeof candidate === "string" && candidate.trim()) {
      if (candidate.includes(",")) {
        collected = candidate
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      } else {
        collected = [candidate.trim()];
      }
    }

    // Deduplicate while preserving order
    return Array.from(
      new Set(
        collected.filter((u) => Boolean(u && typeof u === "string" && u.length > 0))
      )
    );
  }

  /**
   * POST /file/compressed
   * POST /file/compressed-urls
   * Endpoint for external clients and background workers to save compressed URLs
   */
  static saveCompressedFiles = asyncHandler(async (req, res) => {
    const userId = req.body.userId || req.user?._id;
    const fileId = req.body.fileId || req.body._id;
    const fileType = req.body.fileType || req.body.type;
    const urls = FileController.extractNormalizedUrls(req.body);

    console.log(`\n================ [COMPRESSION-CALLBACK: INBOUND] ================`);
    console.log(`[COMPRESSION-CALLBACK] <<< Received compressed files callback:`);
    console.log(`  • File ID:       ${fileId}`);
    console.log(`  • User ID:       ${userId || "N/A"}`);
    console.log(`  • File Type:     ${fileType || "unchanged"}`);
    console.log(`  • Dynamic URLs:  ${urls.length} received`);
    urls.forEach((u, i) => console.log(`     [${i + 1}] ${u}`));
    console.log(`-----------------------------------------------------------------`);

    const updatedFile = await FileService.saveCompressedFiles({
      userId,
      fileId,
      urls,
      fileType,
    });

    console.log(`[COMPRESSION-CALLBACK] ✔ Successfully updated MongoDB for file "${updatedFile.name || "N/A"}" (_id: ${updatedFile._id})`);
    console.log(`=================================================================\n`);

    return ApiResponse.success(
      res,
      "Compressed file URLs saved successfully",
      updatedFile,
      200
    );
  });

  /**
   * GET /file/single/:fileId
   * GET /file/detail/:fileId
   */
  static getFileById = asyncHandler(async (req, res) => {
    const { fileId } = req.params;
    const userId = req.user?._id;
    const file = await FileService.getFileById(fileId, userId);

    return ApiResponse.success(
      res,
      "File retrieved successfully",
      file,
      200,
      { file }
    );
  });
}

module.exports = FileController;
