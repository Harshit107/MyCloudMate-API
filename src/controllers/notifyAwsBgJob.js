const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/apiResponse");

/**
 * Controller & dispatcher for AWS Background Jobs
 */
class NotifyAwsBgJobController {
  /**
   * Dispatches the AWS background job with the uploaded file downloadUrl.
   * For now, the AWS API call is left blank as requested.
   *
   * @param {Object} params
   * @param {string} params.downloadUrl - Download URL of the uploaded file
   * @param {string} [params.fileId] - Database ID of the file record
   * @param {string} [params.userId] - User ID who uploaded the file
   * @param {string} [params.fileName] - Original file name
   * @param {string} [params.fileType] - File MIME/extension type
   * @returns {Promise<Object>} Job response payload
   */
  static async triggerAwsBgJob({ downloadUrl, fileId, userId, fileName, fileType } = {}) {
    console.log(`[AWS-BG-JOB] Triggering AWS background job for: ${downloadUrl || "unknown"}`);

    // =========================================================================
    // TODO: AWS API Call (e.g. AWS Lambda invoke, SQS sendMessage, ECS task)
    // Left blank for now as requested.
    // =========================================================================
    const awsApiResponse = null;

    return {
      success: true,
      notified: true,
      downloadUrl,
      fileId,
      userId,
      fileName,
      fileType,
      awsApiResponse,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Route Handler: POST /file/notify-aws-job
   * Allows manual or decoupled triggering of the AWS background job with a download URL.
   */
  static notifyAwsBgJob = asyncHandler(async (req, res) => {
    const { downloadUrl, fileId, fileName, fileType } = req.body;

    if (!downloadUrl) {
      return ApiResponse.error(
        res,
        "downloadUrl is required to trigger AWS background job",
        "VALIDATION_ERROR",
        400
      );
    }

    const jobResult = await NotifyAwsBgJobController.triggerAwsBgJob({
      downloadUrl,
      fileId,
      userId: req.user?._id,
      fileName,
      fileType,
    });

    return ApiResponse.success(
      res,
      "AWS background job notification dispatched successfully",
      jobResult,
      200
    );
  });
}

module.exports = NotifyAwsBgJobController;
