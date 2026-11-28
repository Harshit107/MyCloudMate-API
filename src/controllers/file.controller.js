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
  static saveCompressedFiles = asyncHandler(async (req, res) => {
    const userId = req.body.userId || req.user?._id;
    const fileId = req.body.fileId || req.body._id;
    const rawUrls =
      req.body.urls ||
      req.body.compressedUrls ||
      req.body.compressedFiles ||
      req.body.compresendFile ||
      req.body.files ||
      req.body.data?.urls ||
      req.body.data?.compressedFiles ||
      req.body.data?.compresendFile;
    const fileType = req.body.fileType || req.body.type;

    let urls = [];
    if (Array.isArray(rawUrls)) {
      urls = rawUrls
        .map((item) =>
          typeof item === "string"
            ? item
            : item?.url || item?.downloadUrl || item?.link || String(item)
        )
        .filter((url) => Boolean(url && typeof url === "string"));
    } else if (typeof rawUrls === "string" && rawUrls.trim()) {
      urls = [rawUrls.trim()];
    }

    console.log(`\n================ [COMPRESSION-CALLBACK: INBOUND] ================`);
    console.log(`[COMPRESSION-CALLBACK] <<< Received compressed files callback:`);
    console.log(`  • File ID:       ${fileId}`);
    console.log(`  • User ID:       ${userId || "N/A"}`);
    console.log(`  • File Type:     ${fileType || "unchanged"}`);
    console.log(`  • URLs Count:    ${urls.length}`);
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
