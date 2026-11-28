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
router.get("/single/:fileId", userAuth, FileController.getFileById);
router.get("/detail/:fileId", userAuth, FileController.getFileById);
router.get("/public/:fileId", FileController.getFileById);
router.post("/delete", userAuth, FileController.deleteFile);
router.post("/share", userAuth, FileController.shareFile);

// ======================= External Worker / Compression Endpoints =======================
// Callable by external clients with { userId, fileId, urls (5 URLs), fileType }
router.post("/compressed", FileController.saveCompressedFiles);
router.post("/compressed-urls", FileController.saveCompressedFiles);
router.post("/update-compressed", FileController.saveCompressedFiles);

module.exports = router;
