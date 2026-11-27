const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/apiResponse");
const { AWS_BG_JOB_API_URL } = require("../constants");

/**
 * Controller & dispatcher for AWS Background Jobs
 */
class NotifyAwsBgJobController {
  /**
   * Dispatches the AWS background job with the uploaded file downloadUrl.
   * Calls the configured background job API (default: http://localhost:3000/api/v1/uploaded/file)
   *
   * @param {Object} params
   * @param {string} params.downloadUrl - Download URL of the uploaded file
   * @param {string} [params.fileId] - Database ID of the file record
   * @param {string} [params.userId] - User ID who uploaded the file
   * @param {string} [params.fileName] - Original file name
   * @param {string} [params.fileType] - File MIME/extension type
   * @param {string} [params.apiUrl] - Optional override for API URL
   * @returns {Promise<Object>} Job response payload
   */
  static async triggerAwsBgJob({ downloadUrl, fileId, userId, fileName, fileType, apiUrl } = {}) {
    const targetUrl = apiUrl || AWS_BG_JOB_API_URL;
    console.log(`[AWS-BG-JOB] Triggering AWS background job at ${targetUrl} for: ${downloadUrl || "unknown"}`);

    const payload = {
      downloadUrl,
      fileId,
      userId,
      fileName,
      fileType,
    };

    let awsApiResponse = null;
    let error = null;
    let notified = false;

    try {
      const response = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        awsApiResponse = await response.json();
      } else {
        const text = await response.text();
        awsApiResponse = text ? { raw: text } : null;
      }

      notified = response.ok;
    } catch (err) {
      error = err.message;
      console.error(`[AWS-BG-JOB] Error calling background job API at ${targetUrl}:`, err.message);
    }

    return {
      success: !error && notified,
      notified,
      targetUrl,
      downloadUrl,
      fileId,
      userId,
      fileName,
      fileType,
      awsApiResponse,
      error,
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
