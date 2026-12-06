import { Router } from "express";
import {
  bulkUploadStudentsController,
  createSingleStudentController,
  studentUploadMiddleware,
} from "./studentProvisioning.controller";
import { requireTenantAuth } from "./tenantAuth.middleware";

const router = Router();

router.post("/", requireTenantAuth, createSingleStudentController);
router.post(
  "/bulk-upload",
  requireTenantAuth,
  studentUploadMiddleware.single("file"),
  bulkUploadStudentsController
);

// College-scoped routes (e.g. if called with explicit :collegeId)
router.post(
  "/colleges/:collegeId/bulk-upload",
  requireTenantAuth,
  studentUploadMiddleware.single("file"),
  bulkUploadStudentsController
);

export default router;
