/**
 * API & Service URL Constants
 */

const AWS_BG_JOB_API_URL =
  process.env.AWS_BG_JOB_API_URL ||
  process.env.AWS_BG_JOB_URL ||
  "http://localhost:3000/api/v1/uploaded/file";

module.exports = {
  AWS_BG_JOB_API_URL,
};
