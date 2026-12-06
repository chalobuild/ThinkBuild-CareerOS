import { Router } from "express";
import {
  bulkUploadStudentsController,
  createSingleStudentController,
  studentUploadMiddleware,
} from "./studentProvisioning.controller";
import { requireTenantAuth } from "./tenantAuth.middleware";
import { requireTenantRole } from "./tenantRbac.middleware";

const router = Router();
const requireTpoOrAdmin = [requireTenantAuth, requireTenantRole(["college_admin", "tpo"])];

router.post("/", ...requireTpoOrAdmin, createSingleStudentController);
router.post(
  "/bulk-upload",
  ...requireTpoOrAdmin,
  studentUploadMiddleware.single("file"),
  bulkUploadStudentsController
);
router.post(
  "/colleges/:collegeId/bulk-upload",
  ...requireTpoOrAdmin,
  studentUploadMiddleware.single("file"),
  bulkUploadStudentsController
);

export default router;