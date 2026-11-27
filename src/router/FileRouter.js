const express = require("express");
const router = new express.Router();
const userAuth = require("../login/auth/UserAuth");
const FileController = require("../controllers/file.controller");
const NotifyAwsBgJobController = require("../controllers/notifyAwsBgJob");

// ======================= File Endpoints =======================
router.post("/presigned-url", userAuth, FileController.getPresignedUrl);
router.post("/create", userAuth, FileController.createFile);
router.post("/notify-aws-job", userAuth, NotifyAwsBgJobController.notifyAwsBgJob);
router.get("/get", userAuth, FileController.getFiles);
router.post("/delete", userAuth, FileController.deleteFile);
router.post("/share", userAuth, FileController.shareFile);

module.exports = router;
