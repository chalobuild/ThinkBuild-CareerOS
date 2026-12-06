import { Response, NextFunction } from "express";
import multer from "multer";
import type { TenantAuthRequest } from "./tenantAuth.middleware";
import {
  bulkImportStudentsFromFile,
  preCreateStudent,
} from "./studentProvisioning.service";

const ALLOWED_EXTENSIONS = [".xlsx", ".csv"];

export const studentUploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (_req, file, cb) => {
    const lower = file.originalname.toLowerCase();
    const isAllowed = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!isAllowed) {
      cb(new Error("Only .xlsx and .csv files are supported"));
      return;
    }
    cb(null, true);
  },
});

export async function createSingleStudentController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const collegeId =
      req.auth?.collegeId ||
      (req.params.collegeId as string | undefined) ||
      (req.body?.collegeId as string | undefined);

    if (!collegeId) {
      return res.status(400).json({
        success: false,
        error: "collegeId is required",
      });
    }

    const result = await preCreateStudent({
      ...req.body,
      collegeId,
    });

    return res.status(201).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

export async function bulkUploadStudentsController(
  req: TenantAuthRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const collegeId =
      req.auth?.collegeId ||
      (req.params.collegeId as string | undefined) ||
      (req.body?.collegeId as string | undefined);

    if (!collegeId) {
      return res.status(400).json({
        success: false,
        error: "collegeId is required",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: "Please upload an .xlsx or .csv file under field name 'file'",
      });
    }

    const summary = await bulkImportStudentsFromFile({
      collegeId,
      fileBuffer: req.file.buffer,
      originalName: req.file.originalname,
    });

    return res.status(200).json({
      success: true,
      ...summary,
    });
  } catch (err) {
    next(err);
  }
}
